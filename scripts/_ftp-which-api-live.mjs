import * as ftp from 'basic-ftp';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(root, '.env') });

async function openClient(host, user, password) {
  const client = new ftp.Client(60000);
  try {
    await client.access({ host, user, password, secure: true, secureOptions: { rejectUnauthorized: false } });
    return client;
  } catch {
    client.close();
    const plain = new ftp.Client(60000);
    await plain.access({ host, user, password, secure: false });
    return plain;
  }
}

const client = await openClient(
  process.env.FTP_FLOWERS_HOST || process.env.FTP_HOST,
  process.env.FTP_FLOWERS_USER || process.env.FTP_USER,
  process.env.FTP_FLOWERS_PASSWORD || process.env.FTP_PASSWORD,
);
const tmp = path.join(root, '.qa-tmp');
fs.mkdirSync(tmp, { recursive: true });
try {
  await client.downloadTo(path.join(tmp, 'live-root-api-index.php'), '/api/index.php');
  await client.downloadTo(path.join(tmp, 'live-public-api-index.php'), '/public_html/api/index.php');
  await client.downloadTo(path.join(tmp, 'live-public-htaccess'), '/public_html/.htaccess');
  try {
    await client.downloadTo(path.join(tmp, 'live-root-htaccess'), '/.htaccess');
  } catch (e) {
    console.log('root htaccess', e?.message || e);
  }
} finally {
  client.close();
}

for (const name of ['live-root-api-index.php', 'live-public-api-index.php']) {
  const text = fs.readFileSync(path.join(tmp, name), 'utf8');
  console.log(name, 'bytes', text.length, 'hotpath', text.includes('Hot path: shipping calculate'));
}
for (const name of ['live-public-htaccess', 'live-root-htaccess']) {
  const p = path.join(tmp, name);
  if (!fs.existsSync(p)) continue;
  const text = fs.readFileSync(p, 'utf8');
  const lines = text.split(/\r?\n/).filter((l) => /api|RewriteRule|public_html/i.test(l)).slice(0, 25);
  console.log('\n', name);
  console.log(lines.join('\n'));
}
