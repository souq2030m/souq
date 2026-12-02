import * as ftp from 'basic-ftp';
import * as fs from 'fs';
import dotenv from 'dotenv';

dotenv.config({ path: '.env' });
const client = new ftp.Client(60000);
await client.access({
  host: process.env.FTP_CENTRAL_HOST,
  user: process.env.FTP_CENTRAL_USER,
  password: process.env.FTP_CENTRAL_PASSWORD,
  secure: false,
});
await client.cd('/public_html');
await client.downloadTo('tmp-idx2.html', 'index.html');
client.close();
const h = fs.readFileSync('tmp-idx2.html', 'utf8');
console.log('ftp souq count', (h.match(/souq=c05/g) || []).length);
console.log('module line', (h.match(/type="module"[^>]+>/) || [])[0]);
