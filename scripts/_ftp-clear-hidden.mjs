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

const targets = [
  {
    name: 'flowers',
    host: process.env.FTP_FLOWERS_HOST || process.env.FTP_HOST,
    user: process.env.FTP_FLOWERS_USER || process.env.FTP_USER,
    password: process.env.FTP_FLOWERS_PASSWORD || process.env.FTP_PASSWORD,
    dir: process.env.FTP_FLOWERS_DIR || process.env.FTP_REMOTE_DIR || '/',
  },
  {
    name: 'central',
    host: process.env.FTP_CENTRAL_HOST,
    user: process.env.FTP_CENTRAL_USER,
    password: process.env.FTP_CENTRAL_PASSWORD,
    dir: process.env.FTP_CENTRAL_DIR || '/',
  },
];

const leftovers = [
  'api/.in.commerce.php.',
  'api/.in.commerce.php',
  'assets/.in.index-BOBAXz0G.css.',
  'assets/.in.index-BOBAXz0G.css',
];

for (const t of targets) {
  if (!t.host || !t.user || !t.password) {
    console.log(t.name, 'skip no creds');
    continue;
  }
  const client = await openClient(t.host, t.user, t.password);
  try {
    const remoteRoot = (t.dir.startsWith('/') ? t.dir : `/${t.dir}`).replace(/\/$/, '') || '';
    if (remoteRoot) await client.cd(remoteRoot);
    for (const rel of leftovers) {
      try {
        await client.remove(rel);
        console.log(t.name, 'removed', rel);
      } catch (e) {
        console.log(t.name, 'skip', rel, e?.message || e);
      }
    }
  } finally {
    client.close();
  }
}
