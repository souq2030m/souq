/**
 * Hot-upload Flowers catalog images 15–18 + hero wallpapers to giftshop Hostinger.
 * Usage: node scripts/_ftp-upload-flowers-18-assets.mjs
 */
import * as ftp from 'basic-ftp';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(root, '.env') });

const files = [
  'flowers_fl-bq-15.jpg',
  'flowers_fl-bq-16.jpg',
  'flowers_fl-bq-17.jpg',
  'flowers_fl-bq-18.jpg',
  'flowers_hero_wallpaper_01.jpg',
  'flowers_hero_wallpaper_02.jpg',
  'flowers_hero_wallpaper_03.jpg',
  'flowers_hero_wallpaper_04.jpg',
];

const client = new ftp.Client(180000);
client.ftp.verbose = false;
await client.access({
  host: process.env.FTP_FLOWERS_HOST || process.env.FTP_HOST,
  user: process.env.FTP_FLOWERS_USER || process.env.FTP_USER,
  password: process.env.FTP_FLOWERS_PASSWORD || process.env.FTP_PASSWORD,
  secure: false,
});

try {
  await client.ensureDir('/images');
  for (const name of files) {
    const local = path.join(root, 'public', 'images', name);
    if (!fs.existsSync(local)) throw new Error(`Missing ${local}`);
    await client.uploadFrom(local, `/images/${name}`);
    console.log('✓', name, fs.statSync(local).size);
  }
} finally {
  client.close();
}

console.log(JSON.stringify({ ok: true, uploaded: files.length }));
