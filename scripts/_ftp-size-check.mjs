import * as ftp from 'basic-ftp';
import dotenv from 'dotenv';
import * as path from 'path';
import { fileURLToPath } from 'url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(rootDir, '.env') });

let remoteRoot = process.env.FTP_CENTRAL_DIR || '/public_html';
if (remoteRoot === '/' || remoteRoot === '') remoteRoot = '/public_html';
remoteRoot = remoteRoot.replace(/\/+$/, '') || '/public_html';

const c = new ftp.Client(120000);
await c.access({
  host: process.env.FTP_CENTRAL_HOST,
  user: process.env.FTP_CENTRAL_USER,
  password: process.env.FTP_CENTRAL_PASSWORD,
  secure: false,
});
await c.cd(`${remoteRoot}/assets`);
const want = [
  'rolldown-runtime-BNNRdYrd.js',
  'client-B_8VwwpY.js',
  'vendor-lucide-DIRS-GSN.js',
  'vite-chunk-resolve.php',
  'index-CpPyWWt_.js',
];
const list = await c.list();
for (const w of want) {
  const row = list.find((x) => x.name === w);
  console.log(row ? `${w} size=${row.size} mtime=${row.rawModifiedAt || row.modifiedAt}` : `MISSING ${w}`);
}
c.close();
