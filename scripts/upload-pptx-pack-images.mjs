/**
 * Upload lean Canva PPTX pack assets (images + index.json) to central Hostinger.
 * Uses same ensureDir + basename pattern as deploy-delta (avoids 550 path bugs).
 *
 *   node scripts/upload-pptx-pack-images.mjs
 */
import * as ftp from 'basic-ftp';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
dotenv.config({ path: path.join(rootDir, '.env') });

const localPack = path.join(rootDir, 'dist', 'pptx-studio-pack');
const host = process.env.FTP_CENTRAL_HOST;
const user = process.env.FTP_CENTRAL_USER;
const password = process.env.FTP_CENTRAL_PASSWORD;
const remoteRoot = (process.env.FTP_CENTRAL_DIR || '/').replace(/\/+$/, '') || '/';

function walkImagesAndIndex() {
  const out = [];
  const imagesDir = path.join(localPack, 'images');
  if (fs.existsSync(imagesDir)) {
    for (const name of fs.readdirSync(imagesDir)) {
      // ASCII-only thumbs (pack-bg-NN.*) — Arabic basenames break on Hostinger FTP / URL resolve
      if (!/^pack-bg-\d+\.(jpe?g|png|webp)$/i.test(name)) continue;
      const full = path.join(imagesDir, name);
      if (fs.statSync(full).isFile()) {
        out.push({ full, rel: `pptx-studio-pack/images/${name}`, size: fs.statSync(full).size });
      }
    }
  }
  const indexFull = path.join(localPack, 'index.json');
  if (fs.existsSync(indexFull)) {
    out.push({
      full: indexFull,
      rel: 'pptx-studio-pack/index.json',
      size: fs.statSync(indexFull).size,
    });
  }
  // English-named preview SVGs only (skip Arabic duplicate filenames — FTP encoding issues)
  const previewsDir = path.join(localPack, 'previews');
  if (fs.existsSync(previewsDir)) {
    for (const name of fs.readdirSync(previewsDir)) {
      if (!/^tpl_\d+/i.test(name)) continue;
      const full = path.join(previewsDir, name);
      if (fs.statSync(full).isFile()) {
        out.push({ full, rel: `pptx-studio-pack/previews/${name}`, size: fs.statSync(full).size });
      }
    }
  }
  return out.sort((a, b) => a.size - b.size);
}

async function openClient() {
  const client = new ftp.Client(300_000);
  client.ftp.verbose = false;
  await client.access({ host, user, password, secure: false });
  return client;
}

async function resetCwd(client) {
  try {
    await client.cd(remoteRoot === '/' ? '/' : remoteRoot);
  } catch {
    await client.cd('/');
  }
}

async function main() {
  if (!host || !user || !password) throw new Error('FTP_CENTRAL_* missing');
  if (!fs.existsSync(localPack)) throw new Error('dist/pptx-studio-pack missing — run vite build first');

  const files = walkImagesAndIndex();
  console.log(`Uploading ${files.length} pack files to central (${Math.round(files.reduce((s, f) => s + f.size, 0) / 1024 / 1024)} MB)`);

  let client = await openClient();
  await resetCwd(client);
  let currentDir = null;
  let ok = 0;
  let skip = 0;
  let fail = 0;

  const cdDir = async (dir) => {
    const normalized = (dir || '/').replace(/\/{2,}/g, '/') || '/';
    if (currentDir === normalized) return;
    await client.ensureDir(normalized);
    currentDir = normalized;
  };

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const remotePath = `${remoteRoot}/${file.rel}`.replace(/\/{2,}/g, '/');
    const parent = path.posix.dirname(remotePath);
    const baseName = path.posix.basename(remotePath);
    let done = false;

    for (let attempt = 1; attempt <= 5 && !done; attempt++) {
      try {
        await cdDir(parent);
        try {
          const size = await client.size(baseName);
          if (Number(size) === file.size) {
            skip += 1;
            done = true;
            break;
          }
        } catch {
          /* upload */
        }
        await client.uploadFrom(file.full, baseName);
        ok += 1;
        done = true;
        if ((ok + skip) % 8 === 0) {
          console.log(`  progress ${ok} ok · ${skip} skip · ${fail} fail · ${i + 1}/${files.length}`);
        }
      } catch (err) {
        console.warn(`  retry ${attempt} ${file.rel}: ${err.message}`);
        currentDir = null;
        try {
          client.close();
        } catch {
          /* ignore */
        }
        await new Promise((r) => setTimeout(r, 1200 * attempt));
        client = await openClient();
        await resetCwd(client);
      }
    }
    if (!done) {
      fail += 1;
      console.error(`  FAIL ${file.rel}`);
    }
  }

  try {
    client.close();
  } catch {
    /* ignore */
  }
  console.log(`DONE ok=${ok} skip=${skip} fail=${fail}`);
  if (fail > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
