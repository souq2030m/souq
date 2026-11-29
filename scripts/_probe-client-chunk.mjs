import https from 'https';

function get(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, (res) => {
        let d = '';
        res.on('data', (c) => (d += c));
        res.on('end', () => resolve({ status: res.statusCode, body: d }));
      })
      .on('error', reject);
  });
}

const url = process.argv[2] || 'https://mieraf-ksa.com/assets/client-ChXaiyMM.js';
const { status, body: d } = await get(url);
console.log('len', d.length, 'status', status);
const i = d.indexOf('startsWith("/api")');
console.log('---hard guard area---');
console.log(d.slice(Math.max(0, i - 400), i + 500));

const themeUrl = 'https://mieraf-ksa.com/assets/DynamicThemeRenderer-Cnn2ygy9.js';
const theme = await get(themeUrl);
console.log('\nDynamicThemeRenderer status', theme.status, 'len', theme.body.length);
const hits = [...theme.body.matchAll(/client-[A-Za-z0-9_-]+\.js|tenantApi-[A-Za-z0-9_-]+\.js|api-[A-Za-z0-9_-]+\.js/g)].map(
  (m) => m[0],
);
console.log('imports', [...new Set(hits)]);
