/**
 * Force-upload Master boot chunks + c06 resolver (ignore delta manifest).
 * Usage: node scripts/_ftp-force-master-chunks.mjs
 */
import * as ftp from 'basic-ftp';
import dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(rootDir, '.env') });

const host = process.env.FTP_CENTRAL_HOST;
const user = process.env.FTP_CENTRAL_USER;
const password = process.env.FTP_CENTRAL_PASSWORD;
let remoteRoot = process.env.FTP_CENTRAL_DIR || '/public_html';
if (remoteRoot === '/' || remoteRoot === '') remoteRoot = '/public_html';
remoteRoot = remoteRoot.replace(/\/+$/, '') || '/public_html';

const snap = path.join(rootDir, '.deploy-snap');
const snapAssets = path.join(snap, 'assets');
const pubAssets = path.join(rootDir, 'public', 'assets');

if (!host || !user || !password) {
  console.error('Missing FTP_CENTRAL_*');
  process.exit(1);
}
if (!fs.existsSync(snapAssets)) {
  console.error('Missing .deploy-snap/assets — run deploy:fast first');
  process.exit(1);
}

const bootNames = [
  'rolldown-runtime-BNNRdYrd.js',
  'preload-helper-DJOHtlyM.js',
  'client-B_8VwwpY.js',
  'storeLogo-DEZ6GDv7.js',
  'tenantApi-0Udmkdh6.js',
  'api-bvn9vSjS.js',
  'mediaOptimizer-DOxO5viZ.js',
  'storeChromeImageStore-DsUE5J74.js',
  'shellWallpaperLuma-CUAE2pL0.js',
  'storeChrome-DWzPlhjF.js',
  'GlobalModal-DxRXwAX6.js',
  'index-CpPyWWt_.js',
  'index-CWjetopw.css',
  'index-latest-bundle.js',
  'index-latest-bundle.css',
  'vendor-lucide-DIRS-GSN.js',
  'vendor-lucide-latest.js',
  'vendor-react-ByJ39uiF.js',
  'vendor-react-latest.js',
  'vendor-motion-X4dZybNR.js',
  'vendor-motion-latest.js',
  'vendor-date-fns-B5bQeDsX.js',
  'vendor-date-fns-latest.js',
  'stale-bundle-fallback.js',
];

// Also push every vendor-* from snap (aliases + hashes).
const vendorExtra = fs
  .readdirSync(snapAssets)
  .filter((n) => n.startsWith('vendor-') && (n.endsWith('.js') || n.endsWith('.css')));

const assetFiles = [...new Set([...bootNames, ...vendorExtra])];

const client = new ftp.Client(180000);
try {
  await client.access({ host, user, password, secure: false });
  console.log('login', await client.pwd());
  await client.cd(remoteRoot);
  console.log('docroot', await client.pwd());

  // Resolver + htaccess from public (c06) — not stale snap
  await client.cd(`${remoteRoot}/assets`);
  console.log('assets cwd', await client.pwd());
  await client.uploadFrom(path.join(pubAssets, 'vite-chunk-resolve.php'), 'vite-chunk-resolve.php');
  console.log('✓ assets/vite-chunk-resolve.php (c06)');
  await client.uploadFrom(path.join(pubAssets, 'spa-bundle.php'), 'spa-bundle.php');
  console.log('✓ assets/spa-bundle.php');
  await client.uploadFrom(path.join(pubAssets, '.htaccess'), '.htaccess');
  console.log('✓ assets/.htaccess (c06)');

  let ok = 0;
  let miss = 0;
  for (const name of assetFiles) {
    const local = path.join(snapAssets, name);
    if (!fs.existsSync(local)) {
      console.warn('MISS local', name);
      miss += 1;
      continue;
    }
    await client.cd(`${remoteRoot}/assets`);
    await client.uploadFrom(local, name);
    ok += 1;
    if (ok % 10 === 0) console.log(`  assets ${ok}/${assetFiles.length}`);
  }
  console.log(`assets uploaded ${ok}, local-miss ${miss}`);

  await client.cd(remoteRoot);
  const indexLocal = path.join(snap, 'index.html');
  if (fs.existsSync(indexLocal)) {
    await client.uploadFrom(indexLocal, 'index.html');
    console.log('✓ index.html');
  }
  const spaRoot = path.join(rootDir, 'public', 'spa-bundle.php');
  if (fs.existsSync(spaRoot)) {
    await client.uploadFrom(spaRoot, 'spa-bundle.php');
    console.log('✓ /spa-bundle.php');
  }
  console.log('force master chunks done');
} finally {
  client.close();
}
