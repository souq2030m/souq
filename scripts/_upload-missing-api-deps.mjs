import * as ftp from 'basic-ftp';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(root, '.env') });

const files = ['product_import.php', 'store_kyc_ops.php'];

async function openClient(host, user, password) {
  const client = new ftp.Client(120000);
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
    const plain = new ftp.Client(120000);
    await plain.access({ host, user, password, secure: false });
    return plain;
  }
}

const targets = [
  {
    name: 'central',
    host: process.env.FTP_CENTRAL_HOST,
    user: process.env.FTP_CENTRAL_USER,
    password: process.env.FTP_CENTRAL_PASSWORD,
    dir: process.env.FTP_CENTRAL_DIR || '/',
  },
  {
    name: 'flowers',
    host: process.env.FTP_FLOWERS_HOST || process.env.FTP_HOST,
    user: process.env.FTP_FLOWERS_USER || process.env.FTP_USER,
    password: process.env.FTP_FLOWERS_PASSWORD || process.env.FTP_PASSWORD,
    dir: process.env.FTP_FLOWERS_DIR || process.env.FTP_REMOTE_DIR || '/',
  },
];

for (const t of targets) {
  const remoteRoot = (t.dir.startsWith('/') ? t.dir : `/${t.dir}`).replace(/\/$/, '') || '';
  const apiDir = `${remoteRoot}/api`.replace(/\/{2,}/g, '/');
  const client = await openClient(t.host, t.user, t.password);
  try {
    await client.ensureDir(apiDir);
    for (const name of files) {
      const src = path.join(root, 'public', 'api', name);
      if (!fs.existsSync(src)) throw new Error(`missing ${name}`);
      await client.uploadFrom(src, `${apiDir}/${name}`.replace(/\/{2,}/g, '/'));
      console.log(`${t.name} uploaded ${name}`);
    }
  } finally {
    client.close();
  }
}
