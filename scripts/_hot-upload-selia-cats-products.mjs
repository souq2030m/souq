/**
 * Hot-upload Selia categories/products fix chunks (flowers + central).
 * Usage: node scripts/_hot-upload-selia-cats-products.mjs
 */
import * as ftp from 'basic-ftp';
import dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(rootDir, '.env') });

const snap = path.join(rootDir, '.deploy-snap');
const names = [
  'index-CpPyWWt_.js',
  'index-CWjetopw.css',
  'index-latest-bundle.js',
  'index-latest-bundle.css',
  'SouqSeliaThemeView-CSMoEILq.js',
  'SouqSeliaThemeView-BOsrSknl.css',
];

const files = names
  .map((n) => ({
    local: path.join(snap, 'assets', n),
    remoteName: n,
  }))
  .filter((f) => fs.existsSync(f.local));

const only = String(process.argv[2] || 'all').toLowerCase();
const targets = [
  {
    name: 'flowers',
    host: process.env.FTP_FLOWERS_HOST || process.env.FTP_HOST,
    user: process.env.FTP_FLOWERS_USER || process.env.FTP_USER,
    password: process.env.FTP_FLOWERS_PASSWORD || process.env.FTP_PASSWORD,
  },
  {
    name: 'central',
    host: process.env.FTP_CENTRAL_HOST,
    user: process.env.FTP_CENTRAL_USER,
    password: process.env.FTP_CENTRAL_PASSWORD,
  },
].filter((t) => t.host && t.user && t.password && (only === 'all' || only === t.name));

async function uploadTarget(t) {
  const client = new ftp.Client(180000);
  client.ftp.verbose = false;
  await client.access({ host: t.host, user: t.user, password: t.password, secure: false });
  try {
    console.log(`\n== ${t.name} login pwd=${await client.pwd()} ==`);
    await client.ensureDir('/assets');
    await client.cd('/');
    for (const f of files) {
      await client.ensureDir('/assets');
      await client.uploadFrom(f.local, f.remoteName);
      console.log('✓', f.remoteName);
    }
    console.log(`✓ ${t.name}: ${files.length} files`);
  } finally {
    client.close();
  }
}

console.log(`Uploading ${files.length} Selia/home bundles…`);
for (const t of targets) {
  await uploadTarget(t);
}
console.log('\nSelia cats/products hot upload done');
