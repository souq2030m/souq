import * as ftp from 'basic-ftp';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(root, '.env') });

const c = new ftp.Client(180000);
await c.access({
  host: process.env.FTP_CENTRAL_HOST,
  user: process.env.FTP_CENTRAL_USER,
  password: process.env.FTP_CENTRAL_PASSWORD,
  secure: false,
});

await c.cd('/public_html/assets');
for (const name of ['.in.vendor-ag-psd-latest.js.', '.in.vendor-ag-psd-latest.js', 'vendor-ag-psd-latest.js']) {
  try {
    await c.remove(name);
    console.log('removed', name);
  } catch (e) {
    console.log('skip remove', name, e.message);
  }
}

const snap = path.join(root, '.deploy-snap/assets');
const must = [
  'vendor-ag-psd-latest.js',
  'vendor-ag-psd-D8yTAnr4.js',
  'vendor-lucide-DIRS-GSN.js',
  'vendor-lucide-latest.js',
  'vendor-react-ByJ39uiF.js',
  'vendor-react-latest.js',
  'vendor-motion-X4dZybNR.js',
  'vendor-motion-latest.js',
  'rolldown-runtime-BNNRdYrd.js',
  'preload-helper-DJOHtlyM.js',
  'index-Bv3eo8BH.js',
  'index-latest-bundle.js',
];
for (const name of must) {
  const local = path.join(snap, name);
  if (!fs.existsSync(local)) {
    console.log('MISS', name);
    continue;
  }
  await c.cd('/public_html/assets');
  await c.uploadFrom(local, name);
  console.log('✓', name);
}

// Critical PHP / rules from public (c06 path)
await c.cd('/public_html');
await c.uploadFrom(path.join(root, 'public/.htaccess'), '.htaccess');
await c.uploadFrom(path.join(root, 'public/chunk-c05.php'), 'chunk-c05.php');
await c.uploadFrom(path.join(root, 'public/storefront-shell.php'), 'storefront-shell.php');
await c.uploadFrom(path.join(root, 'public/spa-bundle.php'), 'spa-bundle.php');
await c.cd('/public_html/assets');
await c.uploadFrom(path.join(root, 'public/assets/vite-chunk-resolve.php'), 'vite-chunk-resolve.php');
await c.uploadFrom(path.join(root, 'public/assets/spa-bundle.php'), 'spa-bundle.php');
await c.uploadFrom(path.join(root, 'public/assets/.htaccess'), '.htaccess');

// index with chunk-c05 boot
let html = fs.readFileSync(path.join(root, '.deploy-snap/index.html'), 'utf8');
html = html
  .replace(/\/assets\/vite-chunk-resolve\.php\?(?:souq=c0[56]&)?f=/g, '/chunk-c05.php?souq=c06&f=')
  .replace(/(?<![-\w])\/assets\/([A-Za-z0-9._-]+\.js)/g, '/chunk-c05.php?souq=c06&f=$1');
if (!html.includes('SOUQ_C06_INDEX')) html = html.replace('<head>', '<head><!--SOUQ_C06_INDEX-->');
const idx = path.join(root, '.qa-tmp/index-finish.html');
fs.mkdirSync(path.dirname(idx), { recursive: true });
fs.writeFileSync(idx, html);
await c.cd('/public_html');
await c.uploadFrom(idx, 'index.html');
console.log('index chunk-c05 boot uploaded');
c.close();
console.log('finish OK');
