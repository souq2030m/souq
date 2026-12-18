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

const files = [
  '/api/router.php',
  '/api/commerce.php',
  '/api/live_extensions_r2.php',
  '/api/product_import.php',
  '/api/store_kyc_ops.php',
];

for (const [label, host, user, password] of [
  ['flowers', process.env.FTP_FLOWERS_HOST || process.env.FTP_HOST, process.env.FTP_FLOWERS_USER || process.env.FTP_USER, process.env.FTP_FLOWERS_PASSWORD || process.env.FTP_PASSWORD],
  ['central', process.env.FTP_CENTRAL_HOST, process.env.FTP_CENTRAL_USER, process.env.FTP_CENTRAL_PASSWORD],
]) {
  const client = await openClient(host, user, password);
  try {
    console.log('\n', label);
    for (const f of files) {
      try {
        console.log(f, await client.size(f));
      } catch (e) {
        console.log(f, 'ERR', String(e?.message || e).slice(0, 90));
      }
    }
  } finally {
    client.close();
  }
}
