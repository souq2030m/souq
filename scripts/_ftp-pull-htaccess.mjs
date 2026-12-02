import * as ftp from 'basic-ftp';
import dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(rootDir, '.env') });

const c = new ftp.Client(60000);
await c.access({
  host: process.env.FTP_CENTRAL_HOST,
  user: process.env.FTP_CENTRAL_USER,
  password: process.env.FTP_CENTRAL_PASSWORD,
  secure: false,
});
const out = path.join(rootDir, '.qa-tmp');
fs.mkdirSync(out, { recursive: true });
await c.downloadTo(path.join(out, 'live-root-htaccess.txt'), '/public_html/.htaccess');
await c.downloadTo(path.join(out, 'live-assets-htaccess.txt'), '/public_html/assets/.htaccess');
c.close();
console.log('saved to .qa-tmp');
