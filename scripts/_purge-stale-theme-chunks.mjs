/**
 * Delete stale hashed theme/API chunks so vite-chunk-resolve serves LATEST only.
 * Keeps files present in .deploy-snap/assets.
 */
import * as ftp from 'basic-ftp';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
dotenv.config({ path: path.join(root, '.env') });

const snapAssets = path.join(root, '.deploy-snap', 'assets');
const keep = new Set(
  fs.existsSync(snapAssets)
    ? fs.readdirSync(snapAssets).filter((n) => n.endsWith('.js'))
    : [],
);

const PURGE_PREFIXES = [
  'DynamicThemeRenderer-',
  'SouqGlobalFoundationView-',
  'SouqFeaturedCategories-',
  'SouqAdvancedProducts-',
  'client-',
  'tenantApi-',
  // careful: api-*.js includes many unrelated — only known client api module pattern is short
];

// Only purge client/tenantApi exact stale known + theme views
const SAFE_PREFIXES = [
  'DynamicThemeRenderer-',
  'SouqGlobalFoundationView-',
  'SouqFeaturedCategories-',
  'SouqAdvancedProducts-',
  'SouqAdvancedProductsSettingsForm-',
  'client-',
  'tenantApi-',
];

async function purgeDir(client, remoteDir) {
  let list;
  try {
    list = await client.list(remoteDir);
  } catch (e) {
    console.log('SKIP list', remoteDir, e.message);
    return;
  }
  for (const f of list) {
    if (f.type !== 1 || !f.name.endsWith('.js')) continue;
    const match = SAFE_PREFIXES.some((p) => f.name.startsWith(p));
    if (!match) continue;
    if (keep.has(f.name)) continue;
    if (f.name.endsWith('-latest.js')) continue;
    const remote = `${remoteDir}/${f.name}`.replace(/\/+/g, '/');
    try {
      await client.remove(remote);
      console.log('DEL', remote);
    } catch (e) {
      console.log('FAIL', remote, e.message);
    }
  }
}

const client = new ftp.Client(120000);
await client.access({
  host: process.env.FTP_CENTRAL_HOST,
  user: process.env.FTP_CENTRAL_USER,
  password: process.env.FTP_CENTRAL_PASSWORD,
  secure: false,
});
console.log('Keep from snap:', [...keep].filter((n) => SAFE_PREFIXES.some((p) => n.startsWith(p))).join(', '));
await purgeDir(client, '/assets');
await purgeDir(client, '/public_html/assets');
client.close();
console.log('Done');
