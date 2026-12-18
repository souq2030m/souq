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

const names = [
  'api/live_extensions_r2.php',
  'api/product_import.php',
  'api/store_kyc_ops.php',
  'api/commerce.php',
  'api/router.php',
  'api/index.php',
];

const client = await openClient(
  process.env.FTP_FLOWERS_HOST || process.env.FTP_HOST,
  process.env.FTP_FLOWERS_USER || process.env.FTP_USER,
  process.env.FTP_FLOWERS_PASSWORD || process.env.FTP_PASSWORD,
);
try {
  console.log('pwd', await client.pwd());
  const rootList = await client.list();
  console.log('root', rootList.map((f) => f.name).join(', '));
  for (const name of names) {
    try {
      const size = await client.size(name);
      console.log('SIZE', name, size);
    } catch (e) {
      console.log('SIZE', name, 'ERR', e?.message || e);
    }
  }
} finally {
  client.close();
}
