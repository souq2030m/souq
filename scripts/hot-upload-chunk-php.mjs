/**
 * Hot-upload vite-chunk-resolve + spa-bundle PHP (central).
 * Usage: node scripts/hot-upload-chunk-php.mjs
 */
import * as ftp from 'basic-ftp';
import dotenv from 'dotenv';
import * as path from 'path';
import { fileURLToPath } from 'url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(rootDir, '.env') });

const host = process.env.FTP_CENTRAL_HOST;
const user = process.env.FTP_CENTRAL_USER;
const password = process.env.FTP_CENTRAL_PASSWORD;
// Central login lands in /public_html. FTP_CENTRAL_DIR=/ must NOT cd to account root.
let remoteRoot = process.env.FTP_CENTRAL_DIR || '/public_html';
if (remoteRoot === '/' || remoteRoot === '') remoteRoot = '/public_html';
remoteRoot = remoteRoot.replace(/\/+$/, '') || '/public_html';

if (!host || !user || !password) {
  console.error('Missing FTP_CENTRAL_* env');
  process.exit(1);
}

const files = [
  { local: path.join(rootDir, 'public/assets/vite-chunk-resolve.php'), remoteDir: 'assets', name: 'vite-chunk-resolve.php' },
  { local: path.join(rootDir, 'public/assets/spa-bundle.php'), remoteDir: 'assets', name: 'spa-bundle.php' },
  { local: path.join(rootDir, 'public/spa-bundle.php'), remoteDir: '', name: 'spa-bundle.php' },
];

const client = new ftp.Client(120000);
try {
  await client.access({ host, user, password, secure: false });
  console.log('login cwd', await client.pwd());
  await client.cd(remoteRoot);
  console.log('docroot', await client.pwd());
  for (const f of files) {
    await client.cd(remoteRoot);
    if (f.remoteDir) {
      await client.ensureDir(f.remoteDir);
      await client.cd(f.remoteDir);
    }
    await client.uploadFrom(f.local, f.name);
    console.log('uploaded', `${remoteRoot}/${f.remoteDir ? f.remoteDir + '/' : ''}${f.name}`);
  }
  console.log('chunk PHP hot upload done');
} finally {
  client.close();
}
