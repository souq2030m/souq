/**
 * LIFETIME: push Souq Default / common media to central Hostinger /images.
 * deploy-delta used to skip images/souq* — this backfills + can re-run anytime.
 */
import * as ftp from 'basic-ftp';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
dotenv.config({ path: path.join(root, '.env') });

const imgDir = fs.existsSync(path.join(root, 'dist', 'images'))
  ? path.join(root, 'dist', 'images')
  : path.join(root, 'public', 'images');

const PRIORITY = [
  'souq_default_hero_1.jpg',
  'souq_default_hero_2.jpg',
  'souq_default_hero_3.jpg',
  'souq_default_hero_4.jpg',
  'souq_default_cat_dresses.jpg',
  'souq_default_cat_abaya.jpg',
  'souq_default_cat_bags.jpg',
  'souq_default_cat_shoes.jpg',
  'souq_default_cat_accessories.jpg',
  'souq_default_product.jpg',
  'souq_default_banner.jpg',
];

async function openClient() {
  const client = new ftp.Client(180000);
  client.ftp.verbose = false;
  await client.access({
    host: process.env.FTP_CENTRAL_HOST,
    user: process.env.FTP_CENTRAL_USER,
    password: process.env.FTP_CENTRAL_PASSWORD,
    secure: false,
  });
  return client;
}

/** Subdomain docroot often lacks /images → HTML 302 → broken <img>. Mirror everywhere. */
const REMOTE_DIRS = [
  '/images',
  '/public_html/images',
  '/souq-default/images',
  '/public_html/souq-default/images',
];

async function uploadOne(client, name, remoteDir) {
  const local = path.join(imgDir, name);
  if (!fs.existsSync(local)) {
    console.warn('SKIP missing', name);
    return false;
  }
  await client.uploadFrom(local, `${remoteDir}/${name}`);
  return true;
}

async function main() {
  const all = fs.readdirSync(imgDir).filter((n) => /^souq/i.test(n));
  const ordered = [
    ...PRIORITY.filter((n) => all.includes(n)),
    ...all.filter((n) => !PRIORITY.includes(n)),
  ];
  console.log('Source', imgDir);
  console.log('Uploading', ordered.length, 'files ×', REMOTE_DIRS.length, 'dirs …');

  let client = await openClient();
  for (const dir of REMOTE_DIRS) {
    await client.ensureDir(dir);
  }
  let ok = 0;
  for (const name of ordered) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        for (const dir of REMOTE_DIRS) {
          await uploadOne(client, name, dir);
        }
        ok++;
        console.log(`✓ ${ok}/${ordered.length} ${name}`);
        break;
      } catch (err) {
        console.warn(`retry ${attempt} ${name}:`, err?.message || err);
        try {
          client.close();
        } catch {
          /* ignore */
        }
        await new Promise((r) => setTimeout(r, 1500));
        client = await openClient();
        for (const dir of REMOTE_DIRS) {
          await client.ensureDir(dir);
        }
        if (attempt === 3) throw err;
      }
    }
  }
  try {
    client.close();
  } catch {
    /* ignore */
  }
  console.log('Done', ok);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
