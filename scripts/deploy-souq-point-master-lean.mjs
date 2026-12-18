/**
 * Lean Master-first upload to souq-point (avoids full 1300-file hang).
 * Uploads: .htaccess, index.html, assets/* (chunked with resume), key images.
 *
 *   node scripts/deploy-souq-point-master-lean.mjs
 */
import { Client } from 'basic-ftp';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');

function loadEnv(filePath) {
  const out = {};
  if (!fs.existsSync(filePath)) return out;
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const i = t.indexOf('=');
    if (i < 0) continue;
    let val = t.slice(i + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    out[t.slice(0, i).trim()] = val;
  }
  return out;
}

function listFiles(dir, base = dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) listFiles(full, base, out);
    else out.push({ full, rel: path.relative(base, full).split(path.sep).join('/') });
  }
  return out;
}

const env = loadEnv(path.join(root, '.env'));
const { FTP_SOUQ_POINT_HOST: host, FTP_SOUQ_POINT_USER: user, FTP_SOUQ_POINT_PASSWORD: password } =
  env;
if (!host || !user || !password) {
  console.error('Missing FTP_SOUQ_POINT_*');
  process.exit(1);
}
if (!fs.existsSync(path.join(dist, 'index.html'))) {
  console.error('Need dist/ — run vite build first');
  process.exit(1);
}

// Priority queue: shell first, then assets by size ascending (small first = faster prove)
const all = listFiles(dist);
const roots = all.filter((f) => !f.rel.includes('/'));
const assets = all
  .filter((f) => f.rel.startsWith('assets/'))
  .sort((a, b) => fs.statSync(a.full).size - fs.statSync(b.full).size);
const images = all.filter((f) => f.rel.startsWith('images/'));
const other = all.filter(
  (f) => !roots.includes(f) && !f.rel.startsWith('assets/') && !f.rel.startsWith('images/'),
);

const queue = [...roots, ...assets, ...images, ...other];
const statePath = path.join(root, '.deploy-manifests', 'souq-point-lean-done.txt');
const done = new Set(
  fs.existsSync(statePath) ? fs.readFileSync(statePath, 'utf8').split(/\r?\n/).filter(Boolean) : [],
);

console.log(`queue=${queue.length} already_done=${done.size}`);

const client = new Client(90_000);
await client.access({ host, user, password, secure: false });
await client.cd('/');

let ok = 0;
let skip = 0;
let fail = 0;

async function uploadOne(f) {
  if (done.has(f.rel)) {
    skip += 1;
    return;
  }
  const parts = f.rel.split('/');
  await client.cd('/');
  if (parts.length > 1) {
    for (let i = 0; i < parts.length - 1; i++) {
      const seg = parts[i];
      const list = await client.list();
      if (!list.some((x) => x.name === seg && x.isDirectory)) {
        await client.send(`MKD ${seg}`);
      }
      await client.cd(seg);
    }
  }
  await client.uploadFrom(f.full, parts[parts.length - 1]);
  done.add(f.rel);
  ok += 1;
  if (ok % 20 === 0 || parts.length === 1) {
    console.log(`↑ ${f.rel} ok=${ok} skip=${skip} fail=${fail}`);
    fs.writeFileSync(statePath, [...done].join('\n'), 'utf8');
  }
}

try {
  for (const f of queue) {
    try {
      await uploadOne(f);
    } catch (err) {
      fail += 1;
      console.error(`FAIL ${f.rel}: ${String(err.message || err).slice(0, 100)}`);
      try {
        await client.cd('/');
      } catch {
        /* reconnect */
        client.close();
        await client.access({ host, user, password, secure: false });
        await client.cd('/');
      }
    }
  }
  fs.writeFileSync(statePath, [...done].join('\n'), 'utf8');
  console.log(`\nDONE lean · ok=${ok} skip=${skip} fail=${fail}`);
  process.exit(fail > 50 ? 2 : 0);
} finally {
  client.close();
}
