import * as ftp from 'basic-ftp';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(root, '.env') });

let html = fs.readFileSync(path.join(root, '.deploy-snap/index.html'), 'utf8');
if (!html.includes('chunk-c05.php')) {
  html = html
    .replace(/\/assets\/vite-chunk-resolve\.php\?(?:souq=c0[56]&)?f=/g, '/chunk-c05.php?souq=c06&f=')
    .replace(/(?<![-\w])\/assets\/([A-Za-z0-9._-]+\.js)/g, '/chunk-c05.php?souq=c06&f=$1');
}
if (!html.includes('SOUQ_C06_INDEX')) {
  html = html.replace('<head>', '<head><!--SOUQ_C06_INDEX-->');
}
const out = path.join(root, '.qa-tmp/index-static-c06.html');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);

const c = new ftp.Client(120000);
await c.access({
  host: process.env.FTP_CENTRAL_HOST,
  user: process.env.FTP_CENTRAL_USER,
  password: process.env.FTP_CENTRAL_PASSWORD,
  secure: false,
});
await c.uploadFrom(out, '/public_html/index.html');
await c.uploadFrom(path.join(root, 'public/.htaccess'), '/public_html/.htaccess');
console.log('index+htaccess uploaded; chunk-c05=', html.includes('chunk-c05'));
c.close();
