import * as ftp from 'basic-ftp';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(root, '.env') });

async function open(label, host, user, password) {
  const client = new ftp.Client(60000);
  try {
    await client.access({ host, user, password, secure: true, secureOptions: { rejectUnauthorized: false } });
  } catch {
    client.close();
    const plain = new ftp.Client(60000);
    await plain.access({ host, user, password, secure: false });
    return { label, client: plain };
  }
  return { label, client };
}

async function probe(label, host, user, password) {
  if (!host || !user || !password) {
    console.log(label, 'missing creds');
    return;
  }
  const { client } = await open(label, host, user, password);
  try {
    console.log('\n==', label, 'pwd', await client.pwd());
    for (const p of ['/api/index.php', '/public_html/api/index.php', 'api/index.php', '/api/router.php', '/public_html/api/router.php']) {
      try {
        console.log(label, p, await client.size(p));
      } catch (e) {
        console.log(label, p, 'ERR', String(e?.message || e).slice(0, 80));
      }
    }
  } finally {
    client.close();
  }
}

await probe('flowers', process.env.FTP_FLOWERS_HOST || process.env.FTP_HOST, process.env.FTP_FLOWERS_USER || process.env.FTP_USER, process.env.FTP_FLOWERS_PASSWORD || process.env.FTP_PASSWORD);
await probe('central', process.env.FTP_CENTRAL_HOST, process.env.FTP_CENTRAL_USER, process.env.FTP_CENTRAL_PASSWORD);
