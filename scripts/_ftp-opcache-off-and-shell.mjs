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

await c.uploadFrom(path.join(root, '.qa-tmp/user.ini.opcache-off'), '/public_html/.user.ini');
console.log('uploaded .user.ini opcache off');

let html = fs.readFileSync(path.join(root, '.deploy-snap/index.html'), 'utf8');
if (!html.includes('chunk-c05.php')) {
  html = html
    .replace(/\/assets\/vite-chunk-resolve\.php\?(?:souq=c0[56]&)?f=/g, '/chunk-c05.php?souq=c06&f=')
    .replace(/(?<![-\w])\/assets\/([A-Za-z0-9._-]+\.js)/g, '/chunk-c05.php?souq=c06&f=$1');
}
if (!html.includes('SOUQ_C06_INDEX')) {
  html = html.replace('<head>', '<head><!--SOUQ_C06_INDEX-->');
}
const idx = path.join(root, '.qa-tmp/index-live.html');
fs.writeFileSync(idx, html);

const files = [
  ['public/storefront-shell.php', '/public_html/storefront-shell.php'],
  ['.qa-tmp/index-live.html', '/public_html/index.html'],
  ['public/chunk-c05.php', '/public_html/chunk-c05.php'],
  ['public/assets/spa-bundle.php', '/public_html/assets/spa-bundle.php'],
  ['public/spa-bundle.php', '/public_html/spa-bundle.php'],
  ['public/assets/vite-chunk-resolve.php', '/public_html/assets/vite-chunk-resolve.php'],
  ['public/assets/.htaccess', '/public_html/assets/.htaccess'],
  ['public/.htaccess', '/public_html/.htaccess'],
];
for (const [local, remote] of files) {
  await c.uploadFrom(path.join(root, local), remote);
  console.log('✓', remote);
}
c.close();
console.log('done');
