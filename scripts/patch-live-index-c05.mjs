import * as ftp from 'basic-ftp';
import * as fs from 'fs';
import dotenv from 'dotenv';

dotenv.config({ path: '.env' });
const client = new ftp.Client(120000);
await client.access({
  host: process.env.FTP_CENTRAL_HOST,
  user: process.env.FTP_CENTRAL_USER,
  password: process.env.FTP_CENTRAL_PASSWORD,
  secure: false,
});
await client.cd('/public_html');
await client.downloadTo('tmp-live-index.html', 'index.html');
let html = fs.readFileSync('tmp-live-index.html', 'utf8');
const before = html;
// Bake vendor/lazy hashed JS → resolver with souq=c05 CDN bust
html = html.replace(
  /(\s(?:src|href))=("|')(?:\.\/|\/)?assets\/(vendor-[A-Za-z0-9._-]+\.js)\2/gi,
  '$1=$2/assets/vite-chunk-resolve.php?souq=c05&f=$3$2',
);
html = html.replace(
  /(\s(?:src|href))=("|')(?:\.\/|\/)?assets\/([A-Za-z0-9][A-Za-z0-9._-]*-[A-Za-z0-9_-]{6,}\.js)\2/gi,
  '$1=$2/assets/vite-chunk-resolve.php?souq=c05&f=$3$2',
);
// Prefer spa-bundle entry (CDN-safe) with bust query
html = html.replace(
  /src=("|')\/assets\/index-[A-Za-z0-9_-]+\.js\1/,
  'src=$1/assets/spa-bundle.php?v=c05$1',
);
fs.writeFileSync('tmp-live-index.html', html);
await client.uploadFrom('tmp-live-index.html', 'index.html');
console.log('changed', html !== before);
console.log('spa refs', (html.match(/spa-bundle\.php\?v=c05/g) || []).length);
console.log('souq refs', (html.match(/souq=c05/g) || []).length);
console.log('sample', (html.match(/type="module"[^>]+>/) || [])[0]);
client.close();
