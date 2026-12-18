/**
 * Deploy Master SPA to Souq Point hosting (separate Hostinger).
 * API stays on https://mieraf-ksa.com/api
 *
 *   node scripts/deploy-souq-point-master.mjs
 *   node scripts/deploy-souq-point-master.mjs --skip-build
 */
import { Client } from 'basic-ftp';
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const skipBuild = process.argv.includes('--skip-build');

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

const masterHtaccess = `# Souq Point — Master Admin SPA host
# API = https://mieraf-ksa.com/api (frontend absolute)
DirectoryIndex index.html
Options -MultiViews

AddType application/javascript .js .mjs
AddType text/css .css

<IfModule mod_deflate.c>
  AddOutputFilterByType DEFLATE text/html text/plain text/xml text/css text/javascript
  AddOutputFilterByType DEFLATE application/javascript application/json image/svg+xml
</IfModule>

<IfModule mod_expires.c>
  ExpiresActive On
  ExpiresDefault "access plus 1 month"
  ExpiresByType text/html "access plus 0 seconds"
  ExpiresByType text/css "access plus 1 year"
  ExpiresByType application/javascript "access plus 1 year"
</IfModule>

<IfModule mod_headers.c>
  Header always set X-Content-Type-Options "nosniff"
  Header always set X-Frame-Options "SAMEORIGIN"
  Header always set Referrer-Policy "strict-origin-when-cross-origin"
  <FilesMatch "\\.(js|mjs|css|woff2?|png|jpe?g|webp|svg)$">
    Header set Cache-Control "public, max-age=31536000, immutable"
  </FilesMatch>
  <FilesMatch "\\.(html|htm)$">
    Header set Cache-Control "no-cache, no-store, must-revalidate, max-age=0"
  </FilesMatch>
</IfModule>

<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteBase /

  # Hostinger: REQUEST_FILENAME -f often fails → assets were SPA-falling back to HTML.
  # Explicit static passthrough first (do not rewrite real hashed chunks).
  RewriteRule ^assets/ - [L]
  RewriteRule ^fonts/ - [L]

  RewriteCond %{REQUEST_FILENAME} -f [OR]
  RewriteCond %{REQUEST_FILENAME} -d
  RewriteRule ^ - [L]

  RewriteRule ^master/?$ index.html [L,QSA]
  RewriteRule ^master/(.*)$ index.html [L,QSA]
  RewriteRule ^admin/?$ index.html [L,QSA]
  RewriteRule ^admin/(.*)$ index.html [L,QSA]
  RewriteRule ^store/?$ index.html [L,QSA]
  RewriteRule ^store/(.*)$ index.html [L,QSA]

  RewriteRule ^$ /master/login [R=302,L]
  RewriteRule ^index\\.html$ - [L]

  RewriteRule . index.html [L,QSA]
</IfModule>
`;

const env = loadEnv(path.join(root, '.env'));
const host = env.FTP_SOUQ_POINT_HOST;
const user = env.FTP_SOUQ_POINT_USER;
const password = env.FTP_SOUQ_POINT_PASSWORD;
const remoteRoot = (env.FTP_SOUQ_POINT_DIR || '/').replace(/\/+$/, '') || '/';

if (!host || !user || !password) {
  console.error('Missing FTP_SOUQ_POINT_* in .env');
  process.exit(1);
}

if (!skipBuild) {
  console.log('» clean + vite build…');
  execSync('node scripts/clean-dist.mjs', { cwd: root, stdio: 'inherit', shell: true });
  execSync('npx vite build', { cwd: root, stdio: 'inherit', shell: true });
}

const dist = path.join(root, 'dist');
if (!fs.existsSync(path.join(dist, 'index.html'))) {
  console.error('No dist/index.html');
  process.exit(1);
}

fs.writeFileSync(path.join(dist, '.htaccess'), masterHtaccess, 'utf8');
console.log('» Master .htaccess ready');

// Lean Master pack only — never FTP whole polluted dist/ (public api + images ≈ 200MB+).
// Souq Point host = SPA chrome; API stays on mieraf-ksa.com.
const staging = path.join(root, '.deploy-snap', 'souq-point-master');
fs.rmSync(staging, { recursive: true, force: true });
fs.mkdirSync(staging, { recursive: true });

function copyIfExists(rel) {
  const from = path.join(dist, rel);
  if (!fs.existsSync(from)) return false;
  const to = path.join(staging, rel);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.cpSync(from, to, { recursive: true });
  return true;
}

copyIfExists('index.html');
copyIfExists('.htaccess');
copyIfExists('assets');
copyIfExists('fonts'); // optional if present in dist root

// NEVER ship flowers/central chunk-c05 rewrite to Souq Point Master.
// public/assets/.htaccess rewrites hashed JS → /chunk-c05.php (missing here → SPA HTML).
const assetsHtaccess = `# Souq Point Master — static Vite assets only (NO chunk-c05 rewrite)
<IfModule mod_headers.c>
  Header set Access-Control-Allow-Origin "*"
  Header set Access-Control-Allow-Methods "GET, HEAD, OPTIONS"
  Header set Access-Control-Allow-Headers "Content-Type, Range"
  Header set Cross-Origin-Resource-Policy "cross-origin"
</IfModule>

AddType application/javascript .js .mjs
AddType text/css .css

<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteBase /assets/
  RewriteCond %{REQUEST_METHOD} OPTIONS
  RewriteRule ^ - [R=204,L]
</IfModule>
`;
const assetsDir = path.join(staging, 'assets');
if (fs.existsSync(assetsDir)) {
  fs.writeFileSync(path.join(assetsDir, '.htaccess'), assetsHtaccess, 'utf8');
  console.log('» assets/.htaccess = Master static (no chunk-c05)');
}

const stagedFiles = [];
function walk(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p);
    else stagedFiles.push(p);
  }
}
walk(staging);
const stagedBytes = stagedFiles.reduce((n, f) => n + fs.statSync(f).size, 0);
console.log(
  `» lean staging: ${stagedFiles.length} files · ${(stagedBytes / (1024 * 1024)).toFixed(1)} MB → ${staging}`,
);

const client = new Client(120_000);
let lastLog = 0;
client.trackProgress((info) => {
  const now = Date.now();
  if (now - lastLog < 3000 && info.type !== 'upload') return;
  lastLog = now;
  if (info.name) console.log(`  ↑ ${info.name} (${info.bytes ?? 0}b)`);
});

try {
  console.log(`» FTP ${host} as ${user}…`);
  await client.access({ host, user, password, secure: false });
  await client.cd(remoteRoot === '/' ? '/' : remoteRoot);
  console.log('» cwd', await client.pwd());
  console.log('» uploadFromDir lean staging → remote (fast)…');
  await client.uploadFromDir(staging);
  // Hostinger often stores new dirs as 7xx — open assets for the web user.
  try {
    await client.send('SITE CHMOD 755 assets');
    await client.send('SITE CHMOD 755 fonts');
  } catch {
    /* optional */
  }
  console.log('\nDONE souq-point Master deploy');
  console.log('Check: https://www.souq-point.com/master/login');
  process.exit(0);
} catch (err) {
  console.error('DEPLOY FAIL', err?.message || err);
  process.exit(1);
} finally {
  client.close();
}
