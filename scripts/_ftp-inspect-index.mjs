import * as ftp from 'basic-ftp';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(root, '.env') });
const out = path.join(root, '.qa-tmp/idx-now.html');
fs.mkdirSync(path.dirname(out), { recursive: true });

const c = new ftp.Client(60000);
await c.access({
  host: process.env.FTP_CENTRAL_HOST,
  user: process.env.FTP_CENTRAL_USER,
  password: process.env.FTP_CENTRAL_PASSWORD,
  secure: false,
});
await c.downloadTo(out, '/public_html/index.html');
c.close();

const t = fs.readFileSync(out, 'utf8');
console.log('len', t.length);
console.log('chunk-c05', t.includes('chunk-c05'));
console.log('SOUQ_C06', t.includes('SOUQ_C06_INDEX'));
console.log('assets/rolldown', t.includes('/assets/rolldown'));
console.log(
  'src samples',
  [...t.matchAll(/src="([^"]+)"/g)]
    .map((m) => m[1])
    .slice(0, 6)
    .join('\n'),
);
