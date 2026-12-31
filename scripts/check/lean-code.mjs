// Checks newly added files against .cursor/rules/store-folders-lean-code.mdc and new-merchant-lean-secure.mdc.
// Usage: npm run check:lean [-- <base-ref>]   (default: uncommitted changes vs HEAD)
import { execSync } from 'node:child_process';
import fs from 'node:fs';

const base = process.argv[2] || 'HEAD';
const run = (cmd) => execSync(`git ${cmd}`, { maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'pipe'] }).toString();
const git = (cmd) => run(cmd).split('\0').filter(Boolean);
const added = [...git(`diff --name-only --diff-filter=A -z ${base}`), ...git('ls-files -o --exclude-standard -z')]
  .filter((f) => fs.existsSync(f));

const IMAGE = /\.(png|jpe?g|webp|gif|avif)$/i;
const CODE = /\.(tsx?|jsx?|mjs|cjs|php|css)$/;
const problems = [];
const flag = (f, msg) => problems.push(`${f}: ${msg}`);

for (const f of added) {
  const name = f.split('/').pop();
  const size = fs.statSync(f).size;
  if (!f.includes('/')) flag(f, 'new file in repo root');
  if (/^(_tmp|_probe|_diag|tmp[_-])|\.(log|bak|orig)$/i.test(name)) flag(f, 'temp file, use .tmp/');
  if (/^\.?_?(qa[-_])?tmp|^_/.test(f.split('/')[0])) flag(f, 'scratch folder in repo root, use .tmp/');
  if (/([-_.](v\d+|final|copy|old|backup)|Copy)\.\w+$/.test(name)) flag(f, 'looks like a parallel version');
  if (/^(scripts|apps\/api\/scripts)\/[^/]+$/.test(f)) flag(f, 'put scripts in scripts/<area>/ or stores/<slug>/scripts/');
  if (/^src\/components\/[^/]+\/[^/]+$/.test(f)) flag(f, 'put components in src/components/<area>/<feature>/');
  if (/\.(sqlite3?|db|dump|pem|key)$|(^|\/)\.env(\.(local|production))?$|\.sql\.gz$/i.test(f)) flag(f, 'private file, keep out of git');
  if (/^public\/.*(diag|probe|debug|phpinfo|opcache|bust)[^/]*\.php$/i.test(f)) flag(f, 'no debug scripts in public/');
  if (f.startsWith('stores/')) {
    const [, slug, sub] = f.split('/');
    if (!['flowers', 'coffee', 'car'].includes(slug)) flag(f, 'new merchants get no repo folder, store settings in the database');
    if (!fs.existsSync(`stores/${slug}/README.md`)) flag(f, `add stores/${slug}/README.md`);
    if (sub !== 'README.md' && !['code', 'scripts', 'docs'].includes(sub)) flag(f, 'use code/, scripts/ or docs/');
  }
  if (IMAGE.test(f) && /^(public|src|stores)\//.test(f)) {
    if (!/^public\/images\/[^/]+\//.test(f)) flag(f, 'put images in public/images/<slug>/ or public/images/shared/');
    if (!name.endsWith('.webp')) flag(f, 'use WebP');
    if (!/^[a-z0-9]+(-[a-z0-9]+)*\.\w+$/.test(name)) flag(f, 'use a lowercase-kebab name');
    if (size > 300 * 1024) flag(f, `${Math.round(size / 1024)} KB, limit 300 KB`);
  }
  if (CODE.test(f)) {
    const text = fs.readFileSync(f, 'utf8');
    const lines = text.split('\n').length;
    if (lines > 400) flag(f, `${lines} lines, limit 400`);
    if (/^(src|public|apps\/api\/app)\//.test(f) && !/test/i.test(f)) {
      if (/['"`]store-[0-9a-f]{10}['"`]/.test(text)) flag(f, 'hardcoded merchant store_id');
      if (/(\?\?|\|\||\?:)\s*['"]store-(1|coffee|bleco)['"]/.test(text)) flag(f, 'fallback to another store');
      if (/data:image\/\w+;base64,[A-Za-z0-9+/]{2000}/.test(text)) flag(f, 'embedded base64 image, use a media URL');
    }
    if (/\.(tsx?|jsx?)$/.test(f) && /^\s*(console\.(log|debug)|debugger)\b/m.test(text) && !/scripts\//.test(f)) flag(f, 'debug log');
  }
}

const stat = run(`diff --shortstat ${base} -- . ":(exclude)package-lock.json"`).trim();
console.log(`Lines: ${stat || 'no tracked changes'} | new files: ${added.length}`);
if (problems.length) {
  console.error(problems.slice(0, 50).join('\n'));
  if (problems.length > 50) console.error(`...and ${problems.length - 50} more`);
  process.exit(1);
}
console.log('Lean check passed.');
