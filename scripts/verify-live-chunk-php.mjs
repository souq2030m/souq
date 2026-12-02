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
await client.cd('/public_html/assets');
await client.downloadTo('tmp-live-vcr.php', 'vite-chunk-resolve.php');
await client.downloadTo('tmp-live-spa.php', 'spa-bundle.php');
client.close();

const vcr = fs.readFileSync('tmp-live-vcr.php', 'utf8');
const spa = fs.readFileSync('tmp-live-spa.php', 'utf8');
console.log('LIVE vcr rewriteVer', (vcr.match(/rewriteVer = 'c0\d'/) || [])[0]);
console.log('LIVE vcr never-immutable', vcr.includes('never immutable'));
console.log('LIVE spa ver', (spa.match(/c0\d-chunk-resolve/) || [])[0], (spa.match(/rewriteVer = 'c0\d'/) || [])[0]);
console.log('LIVE spa resolveBase', (spa.match(/\$resolveBase = '[^']+'/) || [])[0]);
