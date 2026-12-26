/**
 * Ultra-fast Hostinger deploy: upload ONLY files whose content hash changed.
 * Parallel targets. No remote size() round-trip for unchanged hashed assets.
 *
 * npm run deploy:fast -- --target=flowers
 * npm run deploy:fast -- --target=all
 * npm run deploy:fast -- --target=central
 */
import * as ftp from 'basic-ftp';
import * as path from 'path';
import * as fs from 'fs';
import * as crypto from 'crypto';
import { fileURLToPath } from 'url';
import http from 'http';
import https from 'https';
import dotenv from 'dotenv';
import { acquireDeployLock } from './deploy-lock.mjs';
import { freezeDistSnapshot, assertSnapReady, SNAP_DIR } from './deploy-snapshot.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
/** Live build output — may be wiped by another clean-dist; never FTP from here. */
const distDir = path.resolve(rootDir, 'dist');
/** Frozen upload root set in main() after snapshot. */
let uploadRoot = distDir;
const manifestDir = path.resolve(rootDir, '.deploy-manifests');

dotenv.config({ path: path.resolve(rootDir, '.env') });

const args = process.argv.slice(2);
const getArg = (key, fallback) => {
  const found = args.find((a) => a.startsWith(`--${key}=`));
  if (found) return found.split('=').slice(1).join('=');
  return fallback;
};
const requested = String(getArg('target', 'all')).toLowerCase();
const forceFull = args.includes('--full');

function account(name, source) {
  const host = String(source.host || '').trim();
  const user = String(source.user || '').trim();
  const password = String(source.password || '').trim();
  if (!host || !user || !password) return null;
  return {
    name,
    label: source.label,
    host,
    user,
    password,
    dir: source.dir || '/',
    url: source.url,
  };
}

const central = account('central', {
  label: 'Central Hostinger',
  host: process.env.FTP_CENTRAL_HOST,
  user: process.env.FTP_CENTRAL_USER,
  password: process.env.FTP_CENTRAL_PASSWORD,
  dir: process.env.FTP_CENTRAL_DIR || '/',
  url: process.env.FTP_CENTRAL_URL || 'https://mieraf-ksa.com/',
});

const flowers = account('flowers', {
  label: 'Flowers Hostinger',
  host: process.env.FTP_FLOWERS_HOST || process.env.FTP_HOST,
  user: process.env.FTP_FLOWERS_USER || process.env.FTP_USER,
  password: process.env.FTP_FLOWERS_PASSWORD || process.env.FTP_PASSWORD,
  dir: process.env.FTP_FLOWERS_DIR || process.env.FTP_REMOTE_DIR || '/',
  url: process.env.FTP_FLOWERS_URL || process.env.FTP_TARGET_URL || 'https://giftshop-sa.com/',
});

const catalog = { flowers, central };
const selected = requested === 'all' ? ['flowers', 'central'] : [requested];

function fileHash(fullPath) {
  const buf = fs.readFileSync(fullPath);
  return crypto.createHash('sha1').update(buf).digest('hex');
}

/** Canva home thumbs + editable layers: images / previews / templates / index.json only. */
function collectPptxStudioPackLean(packDir, root, out) {
  const allowDirs = new Set(['images', 'previews', 'templates']);
  let entries = [];
  try {
    if (!fs.existsSync(packDir)) return;
    entries = fs.readdirSync(packDir, { withFileTypes: true });
  } catch (err) {
    console.warn(`  skip pptx-studio-pack: ${err.message}`);
    return;
  }
  for (const entry of entries) {
    const full = path.join(packDir, entry.name);
    if (entry.isDirectory()) {
      if (!allowDirs.has(entry.name)) continue;
      collectFiles(full, root, out);
      continue;
    }
    if (entry.name !== 'index.json') continue;
    try {
      out.push({ full, rel: path.relative(root, full).split(path.sep).join('/'), size: fs.statSync(full).size, hash: fileHash(full) });
    } catch (err) {
      console.warn(`  skip pptx index: ${err.message}`);
    }
  }
}

function collectFiles(dir, root, out) {
  let entries = [];
  try {
    if (!fs.existsSync(dir)) return;
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (err) {
    console.warn(`  skip unreadable dir during collect: ${path.relative(root, dir)} (${err.message})`);
    return;
  }
  for (const entry of entries) {
    if (entry.name === 'coffee-theme-refs' || entry.name === 'robots.txt') continue;
    if (entry.name.endsWith('.sqlite') || entry.name.endsWith('.sqlite-journal')) continue;
    // hero-frames = heavy; theme-mockups device_*.jpg must ship (Themes Market thumbs).
    // Full theme-mockups dump still needs --all-media; always include lean device cards.
    if (!args.includes('--all-media') && entry.name === 'hero-frames') continue;
    if (!args.includes('--all-media') && entry.name === 'theme-mockups' && entry.isDirectory()) {
      const mockRoot = path.join(dir, entry.name);
      let mockEntries = [];
      try {
        mockEntries = fs.readdirSync(mockRoot, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const me of mockEntries) {
        if (!me.isFile()) continue;
        const n = me.name.toLowerCase();
        // Salla-style marketplace cards + tiny SVG previews only
        if (!(n.startsWith('device_') && (n.endsWith('.jpg') || n.endsWith('.webp') || n.endsWith('.png'))) && !n.endsWith('.svg')) {
          continue;
        }
        const full = path.join(mockRoot, me.name);
        const rel = path.relative(root, full).split(path.sep).join('/');
        try {
          out.push({ full, rel, size: fs.statSync(full).size, hash: fileHash(full) });
        } catch (err) {
          console.warn(`  skip unreadable theme-mockup: ${rel} (${err.message})`);
        }
      }
      continue;
    }
    const full = path.join(dir, entry.name);
    // Lean Canva PPTX pack only (images/previews/templates/index) — never huge root pack JSON dumps
    if (entry.name === 'pptx-studio-pack' && entry.isDirectory()) {
      collectPptxStudioPackLean(full, root, out);
      continue;
    }
    if (entry.isDirectory()) {
      if (!fs.existsSync(full)) continue;
      collectFiles(full, root, out);
      continue;
    }
    const rel = path.relative(root, full).split(path.sep).join('/');
    try {
      if (!fs.existsSync(full)) {
        console.warn(`  skip vanished during collect: ${rel}`);
        continue;
      }
      out.push({ full, rel, size: fs.statSync(full).size, hash: fileHash(full) });
    } catch (err) {
      console.warn(`  skip unreadable during collect: ${rel} (${err.message})`);
    }
  }
}

function loadManifest(targetName) {
  const p = path.join(manifestDir, `${targetName}.json`);
  if (!fs.existsSync(p)) return {};
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8')) || {};
  } catch {
    return {};
  }
}

function saveManifest(targetName, map) {
  fs.mkdirSync(manifestDir, { recursive: true });
  const targetPath = path.join(manifestDir, `${targetName}.json`);
  const payload = JSON.stringify(map, null, 0);
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      fs.writeFileSync(targetPath, payload);
      return;
    } catch (err) {
      if (attempt === 2) {
        console.warn(`  [warn] saveManifest(${targetName}) skipped after transient lock: ${err?.message || err}`);
      }
    }
  }
}

function checkLiveAsset(getter, baseUrl, assetPath) {
  const assetUrl = new URL(assetPath, baseUrl).href;
  return new Promise((resolve) => {
    getter
      .get(assetUrl, { timeout: 12000, headers: { 'User-Agent': 'deploy-verify/1.0' } }, (r) => {
        r.resume();
        const ok = r.statusCode === 200;
        console.log(`  Live Asset Check: ${assetUrl} → HTTP ${r.statusCode}${ok ? '' : ' ✗'}`);
        resolve(ok);
      })
      .on('error', (err) => {
        console.warn(`  Live Asset Error: ${assetUrl} → ${err.message}`);
        resolve(false);
      });
  });
}

function verifyLiveSite(url) {
  return new Promise((resolve) => {
    if (!url) return resolve(false);
    const getter = url.startsWith('https') ? https : http;
    const req = getter.get(url, { timeout: 15000, headers: { 'User-Agent': 'deploy-verify/1.0' } }, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', async () => {
        console.log(`Live site check: ${url} → HTTP ${res.statusCode}`);
        if (res.statusCode < 200 || res.statusCode >= 400) {
          return resolve(false);
        }
        const scripts = [...body.matchAll(/src=["'](\/assets\/[^"']+)["']/gi)].map((m) => m[1]);
        const preloads = [...body.matchAll(/rel=["']modulepreload["'][^>]*href=["'](\/assets\/[^"']+)["']/gi)].map(
          (m) => m[1],
        );
        // Also match href-before-rel modulepreload order
        const preloadsAlt = [
          ...body.matchAll(/href=["'](\/assets\/[^"']+)["'][^>]*rel=["']modulepreload["']/gi),
        ].map((m) => m[1]);
        const links = [...body.matchAll(/href=["'](\/assets\/[^"']+\.css[^"']*)["']/gi)].map((m) => m[1]);
        const vendorPreloads = [...new Set([...preloads, ...preloadsAlt])].filter((p) =>
          /\/vendor-[^"'?]+\.js/i.test(p),
        );
        let allOk = true;
        for (const s of scripts.slice(0, 3)) {
          if (!(await checkLiveAsset(getter, url, s))) allOk = false;
        }
        // LIFETIME: vendor-lucide (and other vendor-*) must never 404 after deploy
        const vendorChecks = vendorPreloads.length
          ? vendorPreloads
          : ['/assets/vendor-lucide-latest.js', '/assets/vite-chunk-resolve.php?f=vendor-lucide-latest.js'];
        for (const v of vendorChecks.slice(0, 8)) {
          if (!(await checkLiveAsset(getter, url, v))) allOk = false;
        }
        // Resolver endpoint itself must be live on every host
        if (!(await checkLiveAsset(getter, url, '/assets/vite-chunk-resolve.php?f=vendor-lucide-latest.js'))) {
          allOk = false;
        }
        for (const l of links.slice(0, 2)) {
          if (!(await checkLiveAsset(getter, url, l))) allOk = false;
        }
        if (!allOk) {
          console.error(`  ✗ Live verify FAILED on ${url} (vendor/chunk 404 = deploy incomplete)`);
        }
        resolve(allOk);
      });
    });
    req.on('error', (e) => {
      console.warn(`Live verify connection error on ${url}:`, e.message);
      resolve(false);
    });
    req.on('timeout', () => {
      req.destroy();
      console.warn(`Live verify timeout on ${url}`);
      resolve(false);
    });
  });
}

async function openClient(target, tries = 4) {
  const base = { host: target.host, user: target.user, password: target.password };
  let lastErr;
  for (let i = 1; i <= tries; i++) {
    // 3 min — PPTX pack images are 1–3MB; 30s data-socket timeout was aborting mid-upload
    const client = new ftp.Client(180_000);
    client.ftp.verbose = false;
    try {
      await client.access({ ...base, secure: false });
      return client;
    } catch (err) {
      lastErr = err;
      try {
        client.close();
      } catch {
        /* ignore */
      }
      await new Promise((r) => setTimeout(r, 1200 * i));
    }
  }
  throw lastErr || new Error('FTP connect failed');
}

function isHtmlEntry(rel) {
  return rel === 'index.html' || rel === 'storefront-shell.php';
}

function isEntryBundle(rel) {
  return (
    rel === '.htaccess' ||
    (rel.startsWith('assets/') &&
      /^assets\/(index-[^/]+\.(js|css)|stale-bundle-fallback\.js|vite-chunk-resolve\.php|spa-bundle\.php|vendor-[^/]+\.js)$/i.test(
        rel,
      ))
  );
}

function isCriticalRel(rel) {
  return isHtmlEntry(rel) || isEntryBundle(rel);
}

async function uploadTarget(target) {
  const all = [];
  // LIFETIME: collect + upload ONLY from frozen .deploy-snap (uploadRoot), never live dist/
  collectFiles(uploadRoot, uploadRoot, all);
  const prev = forceFull ? {} : loadManifest(target.name);
  const hasManifest = !forceFull && Object.keys(prev).length > 0;

  // Deployable files: unless --all-media is requested, ship code, bundles, styles, API, and templates
  const isDeployable = (rel) => {
    if (args.includes('--all-media')) return true;
    // PPTX pack is large and often stalls Hostinger FTP; only with --all-media / --pptx
    if (rel.startsWith('pptx-studio-pack/') && !args.includes('--pptx')) return false;
    return (
      rel === 'index.html' ||
      rel === '.htaccess' ||
      rel.startsWith('api/') ||
      /\.(php|html|json)$/i.test(rel) ||
      rel.startsWith('assets/') ||
      // Themes Market Salla-style device cards (must ship every delta)
      /^theme-mockups\/device_/i.test(rel) ||
      /^theme-mockups\/.+\.svg$/i.test(rel) ||
      // LIFETIME: Souq Default / common storefront media (hero · cats · product placeholders)
      // Without this, Vite local serves public/images but Hostinger 404 → broken imgs live-only.
      /^images\/souq(_|-)/i.test(rel) ||
      /^images\/souq-placeholder/i.test(rel) ||
      /^images\/bleco_hero_car_luxury/i.test(rel) ||
      /^images\/hibrew_ksa_logo_/i.test(rel) ||
      // Coffee buy-page custom-field option thumbs (cutouts + isolated)
      /^images\/hibrew_.+\.(png|jpe?g|webp|svg)$/i.test(rel) ||
      // KYC empty-doc placeholders (Store + Master). Delta skip → live 404 → broken <img>.
      /^images\/kyc-placeholder.+\.svg$/i.test(rel) ||
      // SouqDesign imported PPTX layers. Delta skip → Hostinger 404 → broken design images.
      /^souqdesign-ppt2\//i.test(rel)
    );
  };

  const deployable = all.filter((f) => isDeployable(f.rel));

  const changed = deployable.filter((f) => {
    if (!hasManifest) return true;
    return prev[f.rel] !== f.hash;
  });

  const must = deployable.filter(
    (f) =>
      f.rel === 'index.html' ||
      f.rel === '.htaccess' ||
      f.rel === 'storefront-shell.php' ||
      f.rel.startsWith('api/') ||
      isEntryBundle(f.rel) ||
      /\.(php|html)$/.test(f.rel),
  );
  const byRel = new Map();
  for (const f of [...changed, ...must]) byRel.set(f.rel, f);
  // Re-verify disk right before queue (parallel/clean races used to skip index.html)
  const queue = [...byRel.values()].filter((f) => {
    if (fs.existsSync(f.full)) return true;
    // Snapshot must stay intact — missing = hard fail (never soft-skip hashed assets)
    if (isCriticalRel(f.rel) || f.rel.startsWith('assets/')) {
      throw new Error(`Frozen snapshot file missing before upload: ${f.rel} (root=${uploadRoot})`);
    }
    console.warn(`  drop missing from queue: ${f.rel}`);
    return false;
  });

  console.log(
    `\n==== ${target.label} ====`,
  );
  console.log(`Delta: ${queue.length} changed / ${deployable.length} total code assets${forceFull ? ' (FULL)' : ''}`);
  console.log(`  Upload root: ${path.relative(rootDir, uploadRoot) || '.'}`);

  if (queue.length === 0) {
    console.log('Nothing to upload.');
    await verifyLiveSite(target.url);
    return;
  }

  let primaryClient = await openClient(target);
  const initialPwd = await primaryClient.pwd();
  const remoteRoot = (target.dir && target.dir !== '/' && target.dir !== '/public_html')
    ? target.dir.replace(/\/$/, '')
    : '';
  console.log(`  Target docroot: "${remoteRoot || '/'}" (initial pwd: ${initialPwd})`);

  const nextManifest = { ...prev };
  let sent = 0;

  const resetCwd = async (c) => {
    try {
      await c.cd(remoteRoot || '/');
    } catch {
      try {
        await c.cd('/');
      } catch {
        /* ignore */
      }
    }
  };

  try {
    await resetCwd(primaryClient);
    try { await primaryClient.ensureDir(`${remoteRoot}/assets`); } catch {}
    try { await primaryClient.ensureDir(`${remoteRoot}/api`); } catch {}
    await resetCwd(primaryClient);

    // Never leave a static robots.txt — it bypasses robots.php and can poison SEO for weeks via cache.
    try {
      const remoteRobots = `${remoteRoot}/robots.txt`.replace(/\/{2,}/g, '/');
      await primaryClient.remove(remoteRobots);
      console.log('  removed static robots.txt (robots.php is source of truth)');
    } catch {
      try {
        await primaryClient.remove('robots.txt');
        console.log('  removed static robots.txt from cwd');
      } catch {
        /* none */
      }
    }

    // Split queue into 3 distinct ordered phases:
    // Phase 1: General assets (vendor chunks, images, sub-components)
    // Phase 2: Main entry bundles & compatibility aliases & htaccess (index-*.js, index-*.css, fallback scripts, htaccess)
    // Phase 3: HTML / shell entry files LAST (storefront-shell.php, index.html)
    const assetQueue = queue.filter((f) => !isHtmlEntry(f.rel) && !isEntryBundle(f.rel));
    const bundleQueue = queue.filter((f) => isEntryBundle(f.rel));
    const entryQueue = queue.filter((f) => isHtmlEntry(f.rel)).sort((a, b) => {
      if (a.rel === 'index.html') return 1;
      if (b.rel === 'index.html') return -1;
      return 0;
    });

    // Upload helper — cwd cache MUST be per FTP client (parallel workers used to race
    // a shared currentRemoteDir and drop chunks into the wrong remote folder → live 404).
    const cwdByClient = new WeakMap();
    const cdRemoteDir = async (clientRef, targetDir) => {
      const normalized = (targetDir || '/').replace(/\/{2,}/g, '/') || '/';
      if (cwdByClient.get(clientRef) === normalized) return;
      await clientRef.ensureDir(normalized);
      cwdByClient.set(clientRef, normalized);
    };

    const uploadSingle = async (clientRef, file, remotePath) => {
      let attempts = 0;
      const parent = path.posix.dirname(remotePath);
      const baseName = path.posix.basename(remotePath);
      while (attempts < 4) {
        try {
          if (!fs.existsSync(file.full)) {
            if (file.rel === '.htaccess') {
              writeCleanHtaccess(file.full);
            } else if (
              file.rel === 'storefront-shell.php' ||
              file.rel === 'sitemap.php' ||
              file.rel === 'robots.php' ||
              file.rel === 'llms.php' ||
              file.rel === 'seo-files.php'
            ) {
              const src = path.join(rootDir, 'public', file.rel);
              if (fs.existsSync(src)) {
                fs.mkdirSync(path.dirname(file.full), { recursive: true });
                fs.copyFileSync(src, file.full);
              }
            }
            if (!fs.existsSync(file.full)) {
              // LIFETIME: never soft-skip — snapshot wipe or wrong root = hard fail
              throw new Error(
                `Snapshot file missing during upload: ${file.rel} (uploadRoot=${uploadRoot}). ` +
                  `Another process must not delete .deploy-snap mid-FTP.`,
              );
            }
          }
          await cdRemoteDir(clientRef, parent);
          await clientRef.uploadFrom(file.full, baseName);
          nextManifest[file.rel] = file.hash;

          // Mirror entry files to nested /public_html if it exists so both root and public_html stay in sync
          if (isHtmlEntry(file.rel) || file.rel === '.htaccess') {
            try {
              const mirrorParent = `/public_html${parent === '/' ? '' : parent}`;
              await cdRemoteDir(clientRef, mirrorParent);
              await clientRef.uploadFrom(file.full, baseName);
            } catch {}
          }

          return { skipped: false };
        } catch (err) {
          attempts += 1;
          cwdByClient.delete(clientRef);
          if (attempts >= 4) throw err;
          await new Promise((r) => setTimeout(r, 800 * attempts));
        }
      }
      return { skipped: true };
    };

    // 2 workers OK with per-client cwd cache (shared cwd cache previously caused live 404s).
    const CONCURRENCY = 2;
    let cursor = 0;
    const startTime = Date.now();

    const runWorker = async (workerId) => {
      let workerClient = workerId === 0 ? primaryClient : await openClient(target);
      try {
        await resetCwd(workerClient);
        cwdByClient.delete(workerClient);
        while (true) {
          const idx = cursor++;
          if (idx >= assetQueue.length) break;
          const file = assetQueue[idx];
          const remotePath = `${remoteRoot}/${file.rel}`.replace(/\/{2,}/g, '/');
          let ok = false;
          let retries = 0;
          while (!ok && retries < 5) {
            try {
              await uploadSingle(workerClient, file, remotePath);
              ok = true;
            } catch (err) {
              retries += 1;
              console.warn(`  [worker ${workerId}] ${file.rel} retry ${retries}: ${err.message}`);
              try { workerClient.close(); } catch {}
              await new Promise((r) => setTimeout(r, 1500 * retries));
              workerClient = await openClient(target);
              await resetCwd(workerClient);
              cwdByClient.delete(workerClient);
            }
          }
          if (!ok) {
            throw new Error(`Failed to upload asset ${file.rel} after 5 retries`);
          }
          sent += 1;
          if (sent % 10 === 0 || sent === assetQueue.length) {
            const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
            console.log(`  Assets: ${sent}/${assetQueue.length} (${elapsed}s)`);
            saveManifest(target.name, nextManifest);
          }
        }
      } finally {
        if (workerId !== 0) {
          try { workerClient.close(); } catch {}
        }
      }
    };

    // Phase 1: Upload main bundles, fallback aliases, and .htaccess FIRST
    if (bundleQueue.length > 0) {
      console.log(`Uploading ${bundleQueue.length} main bundles, fallback aliases, and rules FIRST...`);
      try { primaryClient.close(); } catch {}
      primaryClient = await openClient(target);
      await resetCwd(primaryClient);
      // Re-resolve active main JS so missing legacy aliases can be recreated mid-deploy (from snap)
      let activeMainJs = null;
      try {
        const html = fs.readFileSync(path.join(uploadRoot, 'index.html'), 'utf8');
        const m = html.match(/src=["']\/assets\/(index-[A-Za-z0-9_-]+\.js)["']/i);
        if (m) activeMainJs = m[1];
      } catch {
        /* ignore */
      }

      for (const file of bundleQueue) {
        if (!fs.existsSync(file.full) && activeMainJs && /^assets\/index-.+\.js$/i.test(file.rel)) {
          const src = path.join(uploadRoot, 'assets', activeMainJs);
          if (fs.existsSync(src)) {
            try {
              fs.mkdirSync(path.dirname(file.full), { recursive: true });
              fs.copyFileSync(src, file.full);
              file.hash = fileHash(file.full);
              file.size = fs.statSync(file.full).size;
              console.warn(`  recreated missing alias from ${activeMainJs}: ${file.rel}`);
            } catch (e) {
              console.warn(`  could not recreate alias ${file.rel}: ${e.message}`);
            }
          }
        }
        if (!fs.existsSync(file.full)) {
          // Non-active legacy alias missing → skip (do not abort whole deploy)
          if (activeMainJs && file.rel !== `assets/${activeMainJs}`) {
            console.warn(`  skip missing legacy alias: ${file.rel}`);
            continue;
          }
          throw new Error(`Critical dist file missing before upload: ${file.rel}`);
        }
        const remotePath = `${remoteRoot}/${file.rel}`.replace(/\/{2,}/g, '/');
        let ok = false;
        let retries = 0;
        while (!ok && retries < 4) {
          try {
            await uploadSingle(primaryClient, file, remotePath);
            ok = true;
          } catch (err) {
            retries += 1;
            console.warn(`  [bundle retry ${retries}] ${file.rel}: ${err.message}`);
            try { primaryClient.close(); } catch {}
            await new Promise((r) => setTimeout(r, 1000 * retries));
            primaryClient = await openClient(target);
            await resetCwd(primaryClient);
          }
        }
        if (!ok) {
          // Legacy / fallback aliases must not abort deploy when active index-* already uploaded.
          const isLegacyAlias =
            Boolean(activeMainJs) &&
            file.rel !== `assets/${activeMainJs}` &&
            /^assets\/index-.+\.(js|css)$/i.test(file.rel);
          if (isLegacyAlias || file.rel === 'assets/stale-bundle-fallback.js') {
            console.warn(`  soft-skip flaky alias after retries: ${file.rel}`);
            continue;
          }
          throw new Error(`Failed to upload bundle file ${file.rel} after 4 retries`);
        }
        sent += 1;
        console.log(`  ✓ Bundle: ${file.rel}`);
      }
    }

    // Phase 2: Upload other changed code assets (vendor chunks, sub-components, api)
    if (assetQueue.length > 0) {
      console.log(`Uploading ${assetQueue.length} assets with ${CONCURRENCY} parallel workers...`);
      await Promise.all(Array.from({ length: CONCURRENCY }, (_, i) => runWorker(i)));
    }

    // Phase 3: Now upload HTML entry files LAST (storefront-shell.php, index.html)
    if (entryQueue.length > 0) {
      console.log(`Uploading ${entryQueue.length} HTML entry files LAST...`);
      try { primaryClient.close(); } catch {}
      primaryClient = await openClient(target);
      await resetCwd(primaryClient);
      for (const file of entryQueue) {
        const remotePath = `${remoteRoot}/${file.rel}`.replace(/\/{2,}/g, '/');
        let ok = false;
        let retries = 0;
        while (!ok && retries < 5) {
          try {
            await uploadSingle(primaryClient, file, remotePath);
            ok = true;
          } catch (err) {
            retries += 1;
            console.warn(`  [entry retry ${retries}] ${file.rel}: ${err.message}`);
            try { primaryClient.close(); } catch {}
            await new Promise((r) => setTimeout(r, 1200 * retries));
            primaryClient = await openClient(target);
            await resetCwd(primaryClient);
          }
        }
        if (!ok) {
          throw new Error(`Failed to upload entry file ${file.rel} after 5 retries`);
        }
        sent += 1;
        console.log(`  ✓ Entrypoint: ${file.rel}`);
      }
    }

    // Drop manifest entries for files no longer in dist (stale hashes).
    const liveRels = new Set(all.map((f) => f.rel));
    for (const key of Object.keys(nextManifest)) {
      if (!liveRels.has(key)) delete nextManifest[key];
    }
    saveManifest(target.name, nextManifest);
    const totalSec = ((Date.now() - startTime) / 1000).toFixed(1);
    console.log(`✓ Uploaded ${sent} files in ${totalSec}s → ${target.label}`);
    const liveOk = await verifyLiveSite(target.url);
    if (!liveOk) {
      throw new Error(
        `Live verify failed for ${target.label} (${target.url}) — vendor/chunk 404. Re-run deploy:fast; do not claim done.`,
      );
    }
  } finally {
    try {
      primaryClient.close();
    } catch {
      /* ignore */
    }
  }
}

/** Strip Hostinger LiteShield captcha-drop block (causes site-wide 403 when quota is exceeded). */
function writeCleanHtaccess(destPath) {
  const htaccessSource = path.join(rootDir, 'public', '.htaccess');
  if (!fs.existsSync(htaccessSource)) return;
  let txt = fs.readFileSync(htaccessSource, 'utf8');
  txt = txt.replace(
    /### HOSTINGER LITESHIELD RECAPTCHA[\s\S]*?### HOSTINGER LITESHIELD RECAPTCHA, DO NOT REMOVE THIS LINE ###\s*/gi,
    '',
  );
  txt = txt.replace(/^\s*LsRecaptcha\s+\d+\s*$/gim, '');
  txt = txt.replace(/^\s*RewriteRule\s+\.\*\s+-\s+\[E=verifycaptcha:drop\]\s*$/gim, '');
  fs.writeFileSync(destPath, txt);
}

function bundleApiIntoDist() {
  const htaccessDist = path.join(distDir, '.htaccess');
  writeCleanHtaccess(htaccessDist);

  // Preserve legacy compatibility hashes & sync fallback rules with latest built hash
  const distAssets = path.join(distDir, 'assets');
  if (fs.existsSync(distAssets)) {
    const files = fs.readdirSync(distAssets);
    let mainJs = null;
    let mainCss = null;

    // Read dist/index.html to get the exact active bundle names
    const indexHtmlPath = path.join(distDir, 'index.html');
    if (fs.existsSync(indexHtmlPath)) {
      const htmlContent = fs.readFileSync(indexHtmlPath, 'utf8');
      const scriptMatch = htmlContent.match(/src=["']\/assets\/(index-[A-Za-z0-9_-]+\.js)["']/i);
      const styleMatch = htmlContent.match(/href=["']\/assets\/(index-[A-Za-z0-9_-]+\.css)["']/i);
      if (scriptMatch) mainJs = scriptMatch[1];
      if (styleMatch) mainCss = styleMatch[1];
    }

    if (!mainJs) {
      mainJs = files.find((f) => /^index-[A-Za-z0-9_-]+\.js$/i.test(f) && !f.includes('DFJOKphv') && !f.includes('BB2j0HMc') && !f.includes('CS7qLlqF') && !f.includes('BjkT0qld'));
    }
    if (!mainCss) {
      mainCss = files.find((f) => /^index-[A-Za-z0-9_-]+\.css$/i.test(f) && !f.includes('JfJHEEIZ') && !f.includes('D5CpQdTr'));
    }

    console.log(`Active built bundles: JS = ${mainJs || 'none'}, CSS = ${mainCss || 'none'}`);

    // Keep only light aliases — .htaccess already rewrites any index-*.js/css to active hashes.
    // Uploading 10+ full copies of the ~1MB main bundle causes FTP timeouts on Hostinger.
    const legacyAliases = [
      'index-latest-bundle.js',
    ];

    const legacyCssAliases = [
      'index-latest-bundle.css',
    ];

    if (mainJs) {
      for (const alias of legacyAliases) {
        if (alias !== mainJs) {
          try {
            fs.copyFileSync(path.join(distAssets, mainJs), path.join(distAssets, alias));
          } catch (e) {
            console.warn(`  Failed copying alias ${alias}:`, e.message);
          }
        }
      }
    }

    if (mainCss) {
      for (const alias of legacyCssAliases) {
        if (alias !== mainCss) {
          try {
            fs.copyFileSync(path.join(distAssets, mainCss), path.join(distAssets, alias));
          } catch (e) {
            console.warn(`  Failed copying CSS alias ${alias}:`, e.message);
          }
        }
      }
    }

    // LIFETIME: vendor-lucide / vendor-react / … → stable *-latest.js aliases.
    // vite-chunk-resolve serves these when HTML asks for a stale hash.
    const vendorHashed = files.filter(
      (f) => /^vendor-.+\.js$/i.test(f) && !/-latest\.js$/i.test(f),
    );
    const vendorByPrefix = new Map();
    for (const name of vendorHashed) {
      // vendor-lucide-CMP1y3nf.js → vendor-lucide; vendor-date-fns-B5bQeDsX.js → vendor-date-fns
      const m = name.match(/^(vendor-.+)-([A-Za-z0-9_-]{6,})\.js$/i);
      if (!m) continue;
      const prefix = m[1];
      const full = path.join(distAssets, name);
      const prev = vendorByPrefix.get(prefix);
      const mt = fs.statSync(full).mtimeMs;
      if (!prev || mt >= prev.mtime) {
        vendorByPrefix.set(prefix, { name, mtime: mt });
      }
    }
    for (const [prefix, info] of vendorByPrefix) {
      try {
        fs.copyFileSync(path.join(distAssets, info.name), path.join(distAssets, `${prefix}-latest.js`));
        console.log(`  vendor alias: ${prefix}-latest.js ← ${info.name}`);
      } catch (e) {
        console.warn(`  Failed vendor alias ${prefix}-latest.js:`, e.message);
      }
    }

    // Drop stale index-* copies left from older deploys (avoids uploading 10× 1MB bundles).
    const keepJs = new Set([mainJs, ...legacyAliases].filter(Boolean));
    const keepCss = new Set([mainCss, ...legacyCssAliases].filter(Boolean));
    for (const name of files) {
      if (/^index-[A-Za-z0-9_-]+\.js$/i.test(name) && !keepJs.has(name)) {
        try { fs.unlinkSync(path.join(distAssets, name)); } catch { /* ignore */ }
      }
      if (/^index-[A-Za-z0-9_-]+\.css$/i.test(name) && !keepCss.has(name)) {
        try { fs.unlinkSync(path.join(distAssets, name)); } catch { /* ignore */ }
      }
    }

    if (fs.existsSync(htaccessDist)) {
      let ht = fs.readFileSync(htaccessDist, 'utf8');
      if (mainJs) {
        ht = ht.replace(
          /RewriteRule \^assets\/index-\[\^\/\]\+\\\.js\$ \/assets\/[^\s]+/g,
          `RewriteRule ^assets/index-[^/]+\\.js$ /assets/${mainJs} [L]`
        );
      }
      if (mainCss) {
        ht = ht.replace(
          /RewriteRule \^assets\/index-\[\^\/\]\+\\\.css\$ \/assets\/[^\s]+/g,
          `RewriteRule ^assets/index-[^/]+\\.css$ /assets/${mainCss} [L]`
        );
      }
      fs.writeFileSync(htaccessDist, ht);
    }
  }

  const staleFallbackSrc = path.join(rootDir, 'public', 'assets', 'stale-bundle-fallback.js');
  if (fs.existsSync(staleFallbackSrc)) {
    fs.mkdirSync(distAssets, { recursive: true });
    fs.copyFileSync(staleFallbackSrc, path.join(distAssets, 'stale-bundle-fallback.js'));
  }

  const publicApiDir = path.join(rootDir, 'public', 'api');
  const distApiDir = path.join(distDir, 'api');
  if (fs.existsSync(publicApiDir)) {
    fs.mkdirSync(distApiDir, { recursive: true });
    for (const name of fs.readdirSync(publicApiDir)) {
      // Never copy api/.env into dist/snap — local empty MAIL_* would wipe live Hostinger SMTP.
      if (name.endsWith('.php')) {
        const src = path.join(publicApiDir, name);
        if (fs.existsSync(src)) fs.copyFileSync(src, path.join(distApiDir, name));
      }
    }
  }
  for (const php of [
    'sitemap.php',
    'robots.php',
    'llms.php',
    'storefront-shell.php',
    'seo-files.php',
    'spa-bundle.php',
  ]) {
    const src = path.join(rootDir, 'public', php);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(distDir, php));
  }
  const assetsSpaBundle = path.join(rootDir, 'public', 'assets', 'spa-bundle.php');
  if (fs.existsSync(assetsSpaBundle)) {
    fs.copyFileSync(assetsSpaBundle, path.join(distAssets, 'spa-bundle.php'));
  }
  const viteChunkResolve = path.join(rootDir, 'public', 'assets', 'vite-chunk-resolve.php');
  const viteChunkResolveC05 = path.join(rootDir, 'public', 'assets', 'vite-chunk-resolve-c05.php');
  if (fs.existsSync(viteChunkResolve)) {
    fs.mkdirSync(distAssets, { recursive: true });
    fs.copyFileSync(viteChunkResolve, path.join(distAssets, 'vite-chunk-resolve.php'));
  }
  if (fs.existsSync(viteChunkResolveC05)) {
    fs.mkdirSync(distAssets, { recursive: true });
    fs.copyFileSync(viteChunkResolveC05, path.join(distAssets, 'vite-chunk-resolve-c05.php'));
  }

  // LIFETIME: bake vendor-* → vite-chunk-resolve into index.html (hCDN skips missing-file rewrites).
  const indexHtmlPath2 = path.join(distDir, 'index.html');
  if (fs.existsSync(indexHtmlPath2)) {
    let rawHtml = fs.readFileSync(indexHtmlPath2, 'utf8');
    // Master Admin must not eager-load Clerk Dev keys — strip vendor-clerk modulepreload/scripts.
    // Storefront still loads Clerk via dynamic import when needed.
    const beforeClerkStrip = rawHtml;
    rawHtml = rawHtml.replace(
      /<link[^>]+href=["'][^"']*vendor-clerk[^"']*["'][^>]*>\s*/gi,
      '',
    );
    rawHtml = rawHtml.replace(
      /<script[^>]+src=["'][^"']*vendor-clerk[^"']*["'][^>]*>\s*<\/script>\s*/gi,
      '',
    );
    if (rawHtml !== beforeClerkStrip) {
      console.log('  index.html: stripped vendor-clerk eager preload (Master Admin zero Clerk)');
    }
    const patchedHtml = rawHtml.replace(
      /\b(href|src)=(["'])\/assets\/(vendor-[A-Za-z0-9._-]+\.js)(?:\?[^"']*)?\2/gi,
      (_m, attr, q, file) => `${attr}=${q}/assets/vite-chunk-resolve.php?souq=c05&f=${file}${q}`,
    );
    if (patchedHtml !== beforeClerkStrip) {
      fs.writeFileSync(indexHtmlPath2, patchedHtml);
      console.log('  index.html: vendor-* → vite-chunk-resolve.php (lifetime CDN-safe)');
    }
  }
  const includesSrc = path.join(rootDir, 'public', 'includes');
  const includesDest = path.join(distDir, 'includes');
  if (fs.existsSync(includesSrc)) {
    fs.mkdirSync(includesDest, { recursive: true });
    for (const name of fs.readdirSync(includesSrc)) {
      const from = path.join(includesSrc, name);
      if (fs.statSync(from).isFile()) {
        fs.copyFileSync(from, path.join(includesDest, name));
      }
    }
  }
}

async function main() {
  if (!fs.existsSync(distDir)) {
    console.error('dist/ missing. Run: npm run build');
    process.exit(1);
  }
  const releaseLock = acquireDeployLock(`delta:${requested}`);
  try {
    // 1) Patch live dist (htaccess, api php, aliases)
    bundleApiIntoDist();

    // 2) LIFETIME FIX: freeze dist → .deploy-snap BEFORE any FTP.
    //    Concurrent clean-dist / vite / second deploy may wipe dist/ mid-upload;
    //    FTP must only read the frozen snapshot.
    uploadRoot = freezeDistSnapshot(distDir, SNAP_DIR);
    assertSnapReady(uploadRoot);

    const ready = selected.map((n) => catalog[n]).filter(Boolean);
    if (!ready.length) {
      console.error('No FTP target. Check .env FTP_* credentials.');
      process.exit(1);
    }

    // Sequential hosts — upload from frozen snap only
    for (const t of ready) {
      await uploadTarget(t);
    }
    console.log('\nFast delta deploy finished (from .deploy-snap).');
  } finally {
    releaseLock();
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
