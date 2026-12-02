import * as ftp from 'basic-ftp';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(root, '.env') });

const c = new ftp.Client(120000);
await c.access({
  host: process.env.FTP_CENTRAL_HOST,
  user: process.env.FTP_CENTRAL_USER,
  password: process.env.FTP_CENTRAL_PASSWORD,
  secure: false,
});

const out = path.join(root, '.qa-tmp');
fs.mkdirSync(out, { recursive: true });
await c.downloadTo(path.join(out, 'ftp-index-before.html'), '/public_html/index.html');
const before = fs.readFileSync(path.join(out, 'ftp-index-before.html'), 'utf8');
console.log('before chunk-c05', before.includes('chunk-c05'));
console.log('before assets/rolldown', before.includes('/assets/rolldown'));

const snap = path.join(root, '.deploy-snap', 'index.html');
let html = fs.readFileSync(snap, 'utf8');
if (!html.includes('chunk-c05.php')) {
  html = html.replace(
    /\/assets\/vite-chunk-resolve\.php\?(?:souq=c0[56]&)?f=/g,
    '/chunk-c05.php?souq=c06&f=',
  );
  html = html.replace(
    /(?<![-\w])\/assets\/([A-Za-z0-9._-]+\.js)/g,
    '/chunk-c05.php?souq=c06&f=$1',
  );
}
fs.writeFileSync(path.join(out, 'index-c05.html'), html);
console.log('upload index has chunk-c05', html.includes('chunk-c05'));
await c.uploadFrom(path.join(out, 'index-c05.html'), '/public_html/index.html');
console.log('index uploaded');

await c.downloadTo(path.join(out, 'ftp-index-after.html'), '/public_html/index.html');
const after = fs.readFileSync(path.join(out, 'ftp-index-after.html'), 'utf8');
console.log('after chunk-c05', after.includes('chunk-c05'));
const links = after.match(/(?:src|href)="[^"]+"/g) || [];
console.log(links.filter((l) => /chunk-c05|\.js/.test(l)).slice(0, 16).join('\n'));
c.close();
