import * as ftp from 'basic-ftp';
import dotenv from 'dotenv';
import * as path from 'path';
import { fileURLToPath } from 'url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(rootDir, '.env') });

let remoteRoot = process.env.FTP_CENTRAL_DIR || '/public_html';
if (remoteRoot === '/' || remoteRoot === '') remoteRoot = '/public_html';
remoteRoot = remoteRoot.replace(/\/+$/, '') || '/public_html';

const files = [
  { local: 'public/chunk-c05.php', remote: 'chunk-c05.php', dir: '' },
  { local: 'public/.htaccess', remote: '.htaccess', dir: '' },
  { local: 'public/spa-bundle.php', remote: 'spa-bundle.php', dir: '' },
  { local: 'public/assets/vite-chunk-resolve.php', remote: 'vite-chunk-resolve.php', dir: 'assets' },
  { local: 'public/assets/spa-bundle.php', remote: 'spa-bundle.php', dir: 'assets' },
  { local: 'public/assets/.htaccess', remote: '.htaccess', dir: 'assets' },
];

const c = new ftp.Client(180000);
await c.access({
  host: process.env.FTP_CENTRAL_HOST,
  user: process.env.FTP_CENTRAL_USER,
  password: process.env.FTP_CENTRAL_PASSWORD,
  secure: false,
});
console.log('login', await c.pwd());
for (const f of files) {
  const local = path.join(rootDir, f.local);
  await c.cd(remoteRoot + (f.dir ? `/${f.dir}` : ''));
  await c.uploadFrom(local, f.remote);
  console.log('✓', f.dir ? `${f.dir}/${f.remote}` : f.remote);
}
c.close();
console.log('c06 upload done');
