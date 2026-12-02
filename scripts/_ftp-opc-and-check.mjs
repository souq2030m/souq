import * as ftp from 'basic-ftp';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(root, '.env') });

const c = new ftp.Client(120000);
await c.access({
  host: process.env.FTP_CENTRAL_HOST,
  user: process.env.FTP_CENTRAL_USER,
  password: process.env.FTP_CENTRAL_PASSWORD,
  secure: false,
});
await c.uploadFrom(
  path.join(root, 'public/api/opcache-bust.php'),
  '/public_html/api/opcache-bust.php',
);
console.log('uploaded api/opcache-bust.php');
c.close();
