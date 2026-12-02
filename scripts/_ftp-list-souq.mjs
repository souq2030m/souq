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

async function show(dir) {
  try {
    await c.cd(dir);
    const pwd = await c.pwd();
    const list = await c.list();
    console.log('\n==', pwd, '==');
    console.log(
      list
        .filter((x) => x.isDirectory || /index|spa-bundle|htaccess|souq/i.test(x.name))
        .slice(0, 40)
        .map((x) => `${x.isDirectory ? 'DIR' : 'FIL'} ${x.name}`)
        .join('\n'),
    );
  } catch (e) {
    console.log('FAIL', dir, e.message);
  }
}

await show('/public_html');
await show('/public_html/souq-default');
await show('/public_html/souq-default/assets');
c.close();
