import * as ftp from 'basic-ftp';
import fs from 'fs';

const env = Object.fromEntries(
  fs
    .readFileSync('.env', 'utf8')
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith('#') && l.includes('='))
    .map((l) => {
      const i = l.indexOf('=');
      let v = l.slice(i + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1);
      }
      return [l.slice(0, i).trim(), v];
    }),
);

const c = new ftp.Client(120000);
await c.access({
  host: env.FTP_CENTRAL_HOST,
  user: env.FTP_CENTRAL_USER,
  password: env.FTP_CENTRAL_PASSWORD,
  secure: false,
});

console.log('pwd', await c.pwd());
await c.cd('/public_html/assets');
const names = (await c.list()).map((x) => x.name).sort();
const want = [
  'rolldown-runtime-BNNRdYrd.js',
  'preload-helper-DJOHtlyM.js',
  'vendor-lucide-DIRS-GSN.js',
  'vendor-lucide-latest.js',
  'vite-chunk-resolve.php',
  'storeLogo-DEZ6GDv7.js',
  'client-B_8VwwpY.js',
  'tenantApi-0Udmkdh6.js',
  'GlobalModal-DxRXwAX6.js',
  'index-CpPyWWt_.js',
];
for (const w of want) console.log(names.includes(w) ? 'YES' : 'NO ', w);
console.log('total', names.length, 'js', names.filter((n) => n.endsWith('.js')).length);
console.log('lucide', names.filter((n) => n.includes('lucide')).join(', ') || '(none)');
console.log('rolldown', names.filter((n) => n.includes('rolldown')).join(', ') || '(none)');
c.close();
