import https from 'https';

function get(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, (res) => {
        let d = '';
        res.on('data', (c) => (d += c));
        res.on('end', () =>
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: d,
          }),
        );
      })
      .on('error', reject);
  });
}

const urls = [
  'https://mieraf-ksa.com/assets/SouqGlobalFoundationView-BQHY60oc.js',
  'https://mieraf-ksa.com/assets/SouqGlobalFoundationView-D2nUDkEU.js',
  'https://mieraf-ksa.com/assets/tenantApi-CsLp3E2R.js',
];

for (const url of urls) {
  const r = await get(url);
  console.log('\n==', url);
  console.log('status', r.status, 'resolve', r.headers['x-souq-chunk-resolve'], 'len', r.body.length);
  const hits = [
    ...r.body.matchAll(/mieraf-ksa\.com\/api|liveApiBaseForStore|baseUrl|storefront\/catalog|fetchStorefrontCatalogPage|\/api\//g),
  ].map((m) => m[0]);
  console.log('hits', [...new Set(hits)]);
  // show import of tenantApi / client
  const imports = [
    ...r.body.matchAll(
      /(?:tenantApi|client)-[A-Za-z0-9_-]+\.js|vite-chunk-resolve\.php\?f=(?:tenantApi|client)[^"']+/g,
    ),
  ].map((m) => m[0]);
  console.log('module imports', [...new Set(imports)]);
  const i = r.body.indexOf('baseUrl');
  if (i >= 0) console.log('baseUrl ctx:', r.body.slice(Math.max(0, i - 100), i + 180));
}
