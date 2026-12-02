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

const c = new ftp.Client(60000);
await c.access({
  host: env.FTP_CENTRAL_HOST,
  user: env.FTP_CENTRAL_USER,
  password: env.FTP_CENTRAL_PASSWORD,
  secure: false,
});
console.log('PWD', await c.pwd());
const tries = [
  '..',
  '../..',
  '/',
  '/home',
  '/home/u393490678',
  '/home/u393490678/domains',
  '/domains',
];
for (const d of tries) {
  try {
    await c.cd(d);
    console.log('OK', d, '->', await c.pwd());
    const list = await c.list();
    console.log(
      list
        .slice(0, 20)
        .map((x) => x.name + (x.isDirectory ? '/' : ''))
        .join(', '),
    );
  } catch (e) {
    console.log('FAIL', d, String(e.message || e).slice(0, 120));
  }
}
c.close();
