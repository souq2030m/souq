/**
 * Move new images from public/images/<folder>/ to hosting.
 * Each file goes to central and flowers, is verified over HTTP, then removed locally.
 * Usage: npm run media:upload
 */
import * as ftp from 'basic-ftp';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

const root = path.resolve(import.meta.dirname, '../..');
dotenv.config({ path: path.join(root, '.env'), quiet: true });
const publicDir = path.join(root, 'public');
const targets = [
  ['CENTRAL', 'https://mieraf-ksa.com'],
  ['FLOWERS', 'https://giftshop-sa.com'],
];

const files = fs
  .readdirSync(path.join(publicDir, 'images'), { recursive: true })
  .map((f) => `images/${f.split(path.sep).join('/')}`)
  .filter((f) => /^images\/.+\/.+\.(png|jpe?g|webp)$/i.test(f));

if (!files.length) {
  console.log('No new images in public/images/<folder>/.');
  process.exit(0);
}

for (const [name, origin] of targets) {
  const env = (k) => process.env[`FTP_${name}_${k}`];
  const client = new ftp.Client(120_000);
  try {
    await client.access({ host: env('HOST'), user: env('USER'), password: env('PASSWORD') });
    for (const rel of files) {
      const local = path.join(publicDir, rel);
      await client.ensureDir(`/${path.posix.dirname(rel)}`);
      await client.uploadFrom(local, path.posix.basename(rel));
      if ((await client.size(path.posix.basename(rel))) !== fs.statSync(local).size) {
        throw new Error(`Size mismatch on ${name}: ${rel}`);
      }
      const res = await fetch(`${origin}/${encodeURI(rel)}?v=${Date.now()}`, { method: 'HEAD' });
      if (!res.ok || !res.headers.get('content-type')?.startsWith('image/')) {
        throw new Error(`Not served by ${origin}: ${rel} (${res.status})`);
      }
      console.log(`${name} ok ${rel}`);
    }
  } finally {
    client.close();
  }
}

for (const rel of files) fs.rmSync(path.join(publicDir, rel));
console.log(`Moved ${files.length} image(s) online.`);
