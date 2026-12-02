/**
 * Ultra-fast: push Selia SPA + bridge into souq-default.mieraf-ksa.com docroot
 * (Hostinger addon domain — NOT the same folder as mieraf-ksa.com central deploy).
 */
import * as ftp from 'basic-ftp';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

function loadEnv() {
  return Object.fromEntries(
    fs
      .readFileSync(path.join(root, '.env'), 'utf8')
      .split(/\r?\n/)
      .filter((l) => l && !l.startsWith('#') && l.includes('='))
      .map((l) => {
        const i = l.indexOf('=');
        let v = l.slice(i + 1).trim();
        if (
          (v.startsWith('"') && v.endsWith('"')) ||
          (v.startsWith("'") && v.endsWith("'"))
        ) {
          v = v.slice(1, -1);
        }
        return [l.slice(0, i).trim(), v];
      }),
  );
}

async function upload(client, local, remote) {
  if (!fs.existsSync(local)) {
    console.warn('SKIP missing', local);
    return;
  }
  await client.uploadFrom(local, remote);
  console.log('UP', remote, fs.statSync(local).size);
}

async function main() {
  const env = loadEnv();
  const client = new ftp.Client(180000);
  client.ftp.verbose = false;
  await client.access({
    host: env.FTP_CENTRAL_HOST,
    user: env.FTP_CENTRAL_USER,
    password: env.FTP_CENTRAL_PASSWORD,
    secure: false,
  });

  const candidates = [
    '/domains/souq-default.mieraf-ksa.com/public_html',
    '/souq-default.mieraf-ksa.com/public_html',
    '/public_html/souq-default',
    '/souq-default',
  ];

  let docroot = null;
  for (const dir of candidates) {
    try {
      await client.cd('/');
      await client.cd(dir);
      docroot = await client.pwd();
      console.log('DOCROOT', docroot);
      break;
    } catch (e) {
      console.log('try fail', dir, String(e.message || e).slice(0, 80));
    }
  }
  if (!docroot) {
    throw new Error('Could not CD into souq-default docroot via FTP');
  }

  const bridge = path.join(root, 'scripts/hostinger-souq-default-bridge');
  await upload(client, path.join(bridge, 'index.php'), `${docroot}/index.php`);
  await upload(client, path.join(bridge, '.htaccess'), `${docroot}/.htaccess`);
  await client.ensureDir(`${docroot}/api`);
  await upload(client, path.join(bridge, 'api/index.php'), `${docroot}/api/index.php`);
  await upload(client, path.join(bridge, 'api/commerce.php'), `${docroot}/api/commerce.php`);
  if (fs.existsSync(path.join(bridge, 'asset-proxy.php'))) {
    await upload(client, path.join(bridge, 'asset-proxy.php'), `${docroot}/asset-proxy.php`);
  }

  // Fresh shell + spa entry from last central build
  const dist = path.join(root, 'dist');
  for (const f of ['storefront-shell.php', 'index.html', '.htaccess']) {
    const local = path.join(dist, f);
    if (fs.existsSync(local) && f !== '.htaccess') {
      await upload(client, local, `${docroot}/${f}`);
    }
  }

  await client.ensureDir(`${docroot}/assets`);
  const assetsDir = path.join(dist, 'assets');
  const must = fs.readdirSync(assetsDir).filter((f) =>
    /^(spa-bundle\.php|index-|themeSettingsStore-|DynamicThemeRenderer-|SouqSeliaThemeView-|preload-helper-|rolldown-runtime-|client-|tenantApi-|vendor-(react|motion|lucide|clerk)-)/i.test(
      f,
    ),
  );
  // Also always include latest aliases if present
  for (const f of fs.readdirSync(assetsDir)) {
    if (f.includes('latest') && !must.includes(f)) must.push(f);
  }

  console.log('Uploading', must.length, 'critical assets…');
  for (const f of must) {
    await upload(client, path.join(assetsDir, f), `${docroot}/assets/${f}`);
  }

  // Selia images
  const imgLocal = path.join(root, 'public/images/souq-selia');
  if (fs.existsSync(imgLocal)) {
    await client.ensureDir(`${docroot}/images`);
    await client.ensureDir(`${docroot}/images/souq-selia`);
    for (const f of fs.readdirSync(imgLocal)) {
      await upload(client, path.join(imgLocal, f), `${docroot}/images/souq-selia/${f}`);
    }
  }

  client.close();
  console.log('DONE docroot deploy');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
