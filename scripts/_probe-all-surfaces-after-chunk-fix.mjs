/**
 * Post-chunk-fix surface probe — Flowers + Central + Master (read-only).
 */
const hosts = {
  flowers: 'https://giftshop-sa.com',
  central: 'https://mieraf-ksa.com',
};

async function hit(url, opts = {}) {
  const t0 = Date.now();
  try {
    const r = await fetch(url, {
      method: opts.method || 'GET',
      headers: opts.headers || {},
      signal: AbortSignal.timeout(opts.timeout || 25000),
      redirect: 'manual',
    });
    const h = {};
    r.headers.forEach((v, k) => {
      h[k] = v;
    });
    const text = opts.skipBody ? '' : await r.text();
    return {
      url: url.replace(/^https:\/\//, ''),
      status: r.status,
      ms: Date.now() - t0,
      spa: h['x-souq-spa-ver'] || null,
      rewrite: h['x-souq-chunk-rewrite'] || null,
      resolve: h['x-souq-chunk-resolve'] || null,
      loc: h['location'] || null,
      ctype: (h['content-type'] || '').slice(0, 50),
      len: text.length,
      json: (() => {
        try {
          return text.trim().startsWith('{') || text.trim().startsWith('[') ? JSON.parse(text) : null;
        } catch {
          return null;
        }
      })(),
      hasResolveDyn: text.includes('vite-chunk-resolve.php?f=DynamicThemeRenderer'),
      hasDirectDyn: /import\(["']\.\/DynamicThemeRenderer/.test(text),
      shellSpa: text.includes('/assets/spa-bundle.php'),
      shellC02: text.includes('spa-bundle-c02'),
      isHtmlShell: text.includes('<div id="root">'),
      head: text.slice(0, 80).replace(/\s+/g, ' '),
    };
  } catch (e) {
    return { url: url.replace(/^https:\/\//, ''), err: String(e.message || e), ms: Date.now() - t0 };
  }
}

function okApi(r) {
  return r.status === 200 && r.json;
}

function okChunk(r) {
  return r.status === 200 && /javascript/i.test(r.ctype || '');
}

const rows = [];
const push = (area, name, r, pass, note = '') => {
  rows.push({ area, name, pass, status: r.status ?? null, note, ...r });
};

// --- Flowers ---
{
  const b = hosts.flowers;
  const health = await hit(`${b}/api/health`);
  push(
    'flowers',
    'health',
    health,
    okApi(health) && health.json?.database !== 'sqlite' && String(health.json?.status || '') === 'ok',
    health.json?.database || health.json?.provider || '',
  );

  const resolve = await hit(`${b}/api/storefront/resolve-domain?domain=giftshop-sa.com`);
  const sid = resolve.json?.store_id || resolve.json?.data?.store_id || resolve.json?.store?.id;
  push('flowers', 'resolve-domain', resolve, okApi(resolve) && sid === 'store-1', `store_id=${sid}`);

  const products = await hit(`${b}/api/products?store_id=store-1&page=1&per_page=5`);
  const plen = Array.isArray(products.json?.data)
    ? products.json.data.length
    : Array.isArray(products.json)
      ? products.json.length
      : 0;
  push('flowers', 'products', products, products.status === 200 && plen >= 0, `rows=${plen}`);

  const spa = await hit(`${b}/assets/spa-bundle.php?t=${Date.now()}`);
  push(
    'flowers',
    'spa-bundle',
    spa,
    okChunk(spa) && spa.spa === 'c02-chunk-resolve-rewrite' && spa.hasResolveDyn && !spa.hasDirectDyn,
    `spa=${spa.spa} rewrite=${spa.rewrite}`,
  );

  const dyn = await hit(`${b}/assets/DynamicThemeRenderer-BXXW5LEB.js`);
  push(
    'flowers',
    'DynamicThemeRenderer',
    dyn,
    okChunk(dyn) && Boolean(dyn.resolve || dyn.rewrite),
    `resolve=${dyn.resolve}`,
  );

  const th = await hit(`${b}/assets/themeSettingsStore-DEvlTXod.js`);
  push(
    'flowers',
    'themeSettingsStore',
    th,
    okChunk(th) && Boolean(th.resolve || th.rewrite),
    `resolve=${th.resolve}`,
  );

  const fake = await hit(`${b}/assets/DynamicThemeRenderer-FAKEHASH99.js`);
  push('flowers', 'fake-hash→resolve', fake, okChunk(fake), `resolve=${fake.resolve}`);

  const admin = await hit(`${b}/admin`);
  push(
    'flowers',
    'admin-shell',
    admin,
    admin.status === 200 && admin.shellSpa && !admin.shellC02 && admin.isHtmlShell,
    `spa-bundle=${admin.shellSpa}`,
  );

  const masterBounce = await hit(`${b}/master/login`);
  push(
    'flowers',
    'master-bounce',
    masterBounce,
    masterBounce.status === 302 && String(masterBounce.loc || '').includes('mieraf-ksa.com/master'),
    `loc=${masterBounce.loc}`,
  );

  // 401 without auth is expected for merchant APIs
  const orders = await hit(`${b}/api/orders?store_id=store-1&page=1&per_page=5&lean=1`);
  push(
    'flowers',
    'orders(no-auth)',
    orders,
    orders.status === 401 || orders.status === 200,
    `expected 401 if logged-out → ${orders.status}`,
  );
}

// --- Central ---
{
  const b = hosts.central;
  const health = await hit(`${b}/api/health`);
  push(
    'central',
    'health',
    health,
    okApi(health) && String(health.json?.status || '') === 'ok',
    health.json?.database || health.json?.provider || '',
  );

  for (const [label, domain, expectSid] of [
    ['resolve-coffee', 'mieraf-ksa.com', 'store-coffee'],
  ]) {
    const resolve = await hit(`${b}/api/storefront/resolve-domain?domain=${domain}`);
    const sid = resolve.json?.store_id || resolve.json?.data?.store_id || resolve.json?.store?.id;
    const pass = okApi(resolve) && String(sid || '').includes(expectSid.replace('store-', ''));
    push('central', label, resolve, pass, `store_id=${sid} status=${resolve.status}`);
  }

  const coffeeProducts = await hit(`${b}/api/products?store_id=store-coffee&page=1&per_page=5`);
  const clen = Array.isArray(coffeeProducts.json?.data)
    ? coffeeProducts.json.data.length
    : Array.isArray(coffeeProducts.json)
      ? coffeeProducts.json.length
      : 0;
  push('central', 'coffee-products', coffeeProducts, coffeeProducts.status === 200, `rows=${clen}`);

  const spa = await hit(`${b}/assets/spa-bundle.php?t=${Date.now()}`);
  push(
    'central',
    'spa-bundle',
    spa,
    okChunk(spa) && spa.spa === 'c02-chunk-resolve-rewrite' && spa.hasResolveDyn && !spa.hasDirectDyn,
    `spa=${spa.spa}`,
  );

  const dyn = await hit(`${b}/assets/vite-chunk-resolve.php?f=DynamicThemeRenderer-BXXW5LEB.js`);
  push('central', 'DynamicThemeRenderer-resolve', dyn, okChunk(dyn), `resolve=${dyn.resolve}`);

  const th = await hit(`${b}/assets/vite-chunk-resolve.php?f=themeSettingsStore-DEvlTXod.js`);
  push('central', 'themeSettingsStore-resolve', th, okChunk(th), `resolve=${th.resolve}`);

  const admin = await hit(`${b}/admin`);
  push(
    'central',
    'admin-shell',
    admin,
    admin.status === 200 && admin.shellSpa && admin.isHtmlShell,
    `spa-bundle=${admin.shellSpa}`,
  );

  const master = await hit(`${b}/master/login`);
  push(
    'central',
    'master-login',
    master,
    master.status === 200 && master.isHtmlShell && master.shellSpa,
    `shell=${master.shellSpa}`,
  );

  const masterApp = await hit(`${b}/master`);
  // unauthenticated may stay on shell or redirect to login — both OK if not storefront dump
  push(
    'central',
    'master-app',
    masterApp,
    masterApp.status === 200 || masterApp.status === 302,
    `status=${masterApp.status} loc=${masterApp.loc || 'shell'}`,
  );
}

const failed = rows.filter((r) => !r.pass);
console.log(
  JSON.stringify(
    {
      summary: {
        total: rows.length,
        pass: rows.filter((r) => r.pass).length,
        fail: failed.length,
      },
      failed: failed.map((f) => ({
        area: f.area,
        name: f.name,
        status: f.status,
        note: f.note,
        err: f.err || null,
      })),
      all: rows.map((r) => ({
        area: r.area,
        name: r.name,
        pass: r.pass,
        status: r.status,
        note: r.note,
      })),
    },
    null,
    2,
  ),
);
process.exit(failed.length ? 1 : 0);
