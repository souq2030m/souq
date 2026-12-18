import * as ftp from 'basic-ftp';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(root, '.env') });

async function openClient(host, user, password) {
  const client = new ftp.Client(60000);
  try {
    await client.access({
      host,
      user,
      password,
      secure: true,
      secureOptions: { rejectUnauthorized: false },
    });
    return client;
  } catch {
    client.close();
    const plain = new ftp.Client(60000);
    await plain.access({ host, user, password, secure: false });
    return plain;
  }
}

const host = process.env.FTP_FLOWERS_HOST || process.env.FTP_HOST;
const user = process.env.FTP_FLOWERS_USER || process.env.FTP_USER;
const password = process.env.FTP_FLOWERS_PASSWORD || process.env.FTP_PASSWORD;
const client = await openClient(host, user, password);
try {
  console.log('pwd', await client.pwd());
  for (const dir of ['api', 'assets', '/public_html/api', '/public_html/assets']) {
    try {
      const list = await client.list(dir);
      const hidden = list.filter((f) => String(f.name).includes('.in.') || String(f.name).startsWith('.'));
      console.log('DIR', dir, 'count', list.length, 'hidden', hidden.map((f) => f.name).join(', ') || '(none)');
    } catch (e) {
      console.log('DIR', dir, 'ERR', e?.message || e);
    }
  }
} finally {
  client.close();
}
