import * as ftp from 'basic-ftp';
import dotenv from 'dotenv';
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
try {
  const list = await client.list('api');
  console.log(list.map((f) => `${f.type} ${f.name} ${f.size}`).join('\n'));
} finally {
  client.close();
}
