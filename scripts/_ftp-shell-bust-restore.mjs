import * as ftp from 'basic-ftp';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(root, '.env') });

const mode = process.argv[2] || 'bust';
const c = new ftp.Client(120000);
await c.access({
  host: process.env.FTP_CENTRAL_HOST,
  user: process.env.FTP_CENTRAL_USER,
  password: process.env.FTP_CENTRAL_PASSWORD,
  secure: false,
});

if (mode === 'bust') {
  await c.uploadFrom(path.join(root, '.qa-tmp/shell-bust.php'), '/public_html/storefront-shell.php');
  console.log('uploaded SHELL_BUST');
} else {
  await c.uploadFrom(path.join(root, 'public/storefront-shell.php'), '/public_html/storefront-shell.php');
  await c.uploadFrom(path.join(root, 'public/.htaccess'), '/public_html/.htaccess');
  const idx = path.join(root, '.qa-tmp/index-static-c06.html');
  if (await import('fs').then((fs) => fs.existsSync(idx))) {
    await c.uploadFrom(idx, '/public_html/index.html');
  }
  console.log('restored real shell + htaccess');
}
c.close();
