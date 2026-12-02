import * as ftp from 'basic-ftp';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(rootDir, '.env') });

const out = path.join(rootDir, '.qa-tmp');
fs.mkdirSync(out, { recursive: true });

let html = fs.readFileSync(path.join(rootDir, '.deploy-snap', 'index.html'), 'utf8');
if (!html.includes('chunk-c05.php')) {
  html = html
    .replace(/\/assets\/vite-chunk-resolve\.php\?(?:souq=c0[56]&)?f=/g, '/chunk-c05.php?souq=c06&f=')
    .replace(/(?<![-\w])\/assets\/([A-Za-z0-9._-]+\.js)/g, '/chunk-c05.php?souq=c06&f=$1');
}
if (!html.includes('SOUQ_C06_INDEX')) {
  html = html.replace('<head>', '<head><!--SOUQ_C06_INDEX-->');
}
fs.writeFileSync(path.join(out, 'index-c05.html'), html);

const c = new ftp.Client(180000);
await c.access({
  host: process.env.FTP_CENTRAL_HOST,
  user: process.env.FTP_CENTRAL_USER,
  password: process.env.FTP_CENTRAL_PASSWORD,
  secure: false,
});

await c.uploadFrom(path.join(out, 'index-c05.html'), '/public_html/index.html');
console.log('index marked+uploaded');

try {
  await c.cd('/public_html/assets/.rw-cache');
  const list = await c.list();
  let n = 0;
  for (const f of list) {
    if (!f.isDirectory && f.name.endsWith('.js')) {
      await c.remove(f.name);
      n += 1;
    }
  }
  console.log('rw-cache cleared', n);
} catch (e) {
  console.log('rw-cache skip', e.message);
}

await c.cd('/public_html/assets');
await c.uploadFrom(path.join(rootDir, 'public/assets/spa-bundle.php'), 'spa-bundle.php');
console.log('spa-bundle uploaded');
await c.cd('/public_html');
await c.uploadFrom(path.join(rootDir, 'public/spa-bundle.php'), 'spa-bundle.php');
await c.uploadFrom(path.join(rootDir, 'public/chunk-c05.php'), 'chunk-c05.php');
console.log('root spa+chunk uploaded');
c.close();
