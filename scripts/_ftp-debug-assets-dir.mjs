import * as ftp from 'basic-ftp';
import dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { Writable } from 'stream';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(rootDir, '.env') });

let remoteRoot = process.env.FTP_CENTRAL_DIR || '/public_html';
if (remoteRoot === '/' || remoteRoot === '') remoteRoot = '/public_html';
remoteRoot = remoteRoot.replace(/\/+$/, '') || '/public_html';

const chunks = [];
const sink = new Writable({
  write(chunk, _enc, cb) {
    chunks.push(chunk);
    cb();
  },
});

const c = new ftp.Client(120000);
await c.access({
  host: process.env.FTP_CENTRAL_HOST,
  user: process.env.FTP_CENTRAL_USER,
  password: process.env.FTP_CENTRAL_PASSWORD,
  secure: false,
});

await c.cd(`${remoteRoot}/assets`);
const list = await c.list();
const dirs = list.filter((x) => x.isDirectory).map((x) => x.name);
console.log('dirs in /assets:', dirs.join(', ') || '(none)');
console.log(
  'nested assets?',
  dirs.includes('assets') ? 'YES — BAD nested assets/assets' : 'no',
);

await c.downloadTo(sink, 'vite-chunk-resolve.php');
const body = Buffer.concat(chunks).toString('utf8');
const ver = body.match(/\$rewriteVer\s*=\s*'([^']+)'/);
const base = body.match(/\$resolveBase\s*=\s*'([^']+)'/);
const assetsLogic = body.includes("is_dir(__DIR__ . DIRECTORY_SEPARATOR . 'assets')");
console.log('rewriteVer', ver?.[1] || '?');
console.log('resolveBase', base?.[1] || '?');
console.log('has nested assetsDir logic', assetsLogic);
console.log('marker c06', body.includes('c06'));
console.log('head', body.slice(0, 120).replace(/\s+/g, ' '));

// Also check if nested assets dir has files
if (dirs.includes('assets')) {
  await c.cd(`${remoteRoot}/assets/assets`);
  const nested = await c.list();
  console.log('nested count', nested.length, nested.slice(0, 10).map((x) => x.name).join(', '));
}

c.close();
