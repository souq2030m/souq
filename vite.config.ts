import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import type {IncomingMessage, ServerResponse} from 'http';
import path from 'path';
import {defineConfig, loadEnv, type Plugin} from 'vite';
import { createDevStoreTeamMiddleware } from './scripts/dev-store-team-middleware.mjs';

/** DEV: SSRF-safe remote & Google Drive design import proxy (/api/studio-designs/import-url). */
function serveStudioUrlImportProxy(): Plugin {
  const isBlockedHost = (host: string): boolean => {
    const h = host.toLowerCase().replace(/^\[|\]$/g, '');
    if (!h || h === 'localhost' || h === '::1' || h === '0.0.0.0') return true;
    if (h.endsWith('.local') || h.endsWith('.internal')) return true;
    if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h)) return true;
    if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return true;
    if (/^fc00:|^fd|^fe80:/i.test(h)) return true;
    return false;
  };
  const extractFilename = (cd: string | null): string => {
    if (!cd) return '';
    const utf = cd.match(/filename\*=UTF-8''([^;\r\n]+)/i)?.[1];
    if (utf) {
      try { return decodeURIComponent(utf.trim()); } catch { /* ignore */ }
    }
    const plain = cd.match(/filename="?([^";\r\n]+)"?/i)?.[1];
    return plain ? plain.trim() : '';
  };
  return {
    name: 'serve-studio-url-import-proxy',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const cleanPath = String(req.url || '').split('?')[0];
        if (cleanPath !== '/api/studio-designs/import-url' || req.method !== 'POST') return next();
        try {
          const chunks: Buffer[] = [];
          for await (const ch of req) chunks.push(Buffer.isBuffer(ch) ? ch : Buffer.from(ch));
          const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') as { url?: string };
          const rawUrl = String(body.url || '').trim();
          let parsed: URL;
          try {
            parsed = new URL(rawUrl);
          } catch {
            res.statusCode = 422;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ code: 'INVALID_URL', message: 'Invalid URL' }));
            return;
          }
          if ((parsed.protocol !== 'https:' && parsed.protocol !== 'http:') || isBlockedHost(parsed.hostname)) {
            res.statusCode = 422;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ code: 'INVALID_URL', message: 'URL host not allowed' }));
            return;
          }

          const fetchRemote = async (targetUrl: string) =>
            fetch(targetUrl, {
              redirect: 'follow',
              headers: { 'User-Agent': 'Mozilla/5.0 SouqDesignImporter/1.0' },
              signal: AbortSignal.timeout(30_000),
            });

          let upstream = await fetchRemote(parsed.toString());
          let ct = upstream.headers.get('content-type') || 'application/octet-stream';
          let arrBuf = await upstream.arrayBuffer();

          // Handle Google Drive large-file confirmation HTML automatically
          if (upstream.ok && /text\/html/i.test(ct) && /drive\.google\.com|drive\.usercontent\.google\.com/i.test(parsed.hostname)) {
            const html = Buffer.from(arrBuf).toString('utf8');
            const idMatch = parsed.searchParams.get('id') || html.match(/name="id"\s+value="([^"]+)"/i)?.[1];
            const uuidMatch = html.match(/name="uuid"\s+value="([^"]+)"/i)?.[1];
            const confirmMatch = html.match(/name="confirm"\s+value="([^"]+)"/i)?.[1] || 't';
            if (idMatch) {
              const confirmUrl = uuidMatch
                ? `https://drive.usercontent.google.com/download?id=${encodeURIComponent(idMatch)}&export=download&confirm=${encodeURIComponent(confirmMatch)}&uuid=${encodeURIComponent(uuidMatch)}`
                : `https://drive.usercontent.google.com/download?id=${encodeURIComponent(idMatch)}&export=download&confirm=t`;
              upstream = await fetchRemote(confirmUrl);
              ct = upstream.headers.get('content-type') || 'application/octet-stream';
              arrBuf = await upstream.arrayBuffer();
            }
          }

          if (!upstream.ok) {
            const status = upstream.status === 403 || upstream.status === 401 ? 403 : 502;
            res.statusCode = status;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ code: status === 403 ? 'DRIVE_LINK_PRIVATE_OR_HTML' : 'REMOTE_FETCH_FAILED' }));
            return;
          }
          if (arrBuf.byteLength > 50 * 1024 * 1024) {
            res.statusCode = 413;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ code: 'PPTX_TOO_LARGE', message: 'File exceeds 50 MB limit' }));
            return;
          }
          const fn = extractFilename(upstream.headers.get('content-disposition'));
          res.statusCode = 200;
          res.setHeader('Content-Type', ct);
          if (fn) res.setHeader('X-Imported-Filename', fn);
          res.setHeader('Cache-Control', 'no-store');
          res.end(Buffer.from(arrBuf));
        } catch {
          res.statusCode = 502;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ code: 'REMOTE_FETCH_FAILED', message: 'Could not download remote file' }));
        }
      });
    },
  };
}

/** DEV: real MySQL /api/store/team until Hostinger dual-path is deployed. */
function serveDevStoreTeamApi(): Plugin {
  return {
    name: 'serve-dev-store-team-api',
    configureServer(server) {
      server.middlewares.use(createDevStoreTeamMiddleware());
    },
  };
}

const MEDIA_ORIGIN = 'https://mieraf-ksa.com';
const REMOTE_MEDIA =
  /^\/(?:(?:images|theme-mockups|hero-frames|src\/assets\/images|pptx-studio-pack\/images)\/.+|[^/]+)\.(?:png|jpe?g|webp|gif)$/i;

/** Raster media lives on central hosting; serve a local public/ copy when present, else proxy it. */
function serveMedia(): Plugin {
  const mimeByExt: Record<string, string> = {
    '.svg': 'image/svg+xml; charset=utf-8',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
  };
  const publicRoot = path.resolve(import.meta.dirname, 'public');
  const handle = async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const cleanPath = String(req.url || '').split('?')[0];
    const ext = path.extname(cleanPath).toLowerCase();
    if (!mimeByExt[ext] || (req.method !== 'GET' && req.method !== 'HEAD')) return next();
    let rel: string;
    try {
      rel = decodeURIComponent(cleanPath.replace(/^\/+/, ''));
    } catch {
      return next();
    }
    const full = path.resolve(publicRoot, rel);
    if (!full.startsWith(publicRoot + path.sep)) return next();
    if (fs.existsSync(full)) {
      res.setHeader('Content-Type', mimeByExt[ext]);
      res.setHeader('Cache-Control', 'no-cache');
      if (req.method === 'HEAD') return void res.end();
      return void fs.createReadStream(full).pipe(res);
    }
    if (!REMOTE_MEDIA.test(cleanPath)) return next();
    try {
      const upstream = await fetch(MEDIA_ORIGIN + cleanPath, {
        method: req.method,
        headers: {accept: req.headers.accept || '*/*'},
        signal: AbortSignal.timeout(20000),
      });
      const type = upstream.headers.get('content-type') || '';
      if (!upstream.ok || !type.startsWith('image/')) {
        res.statusCode = 404;
        return void res.end();
      }
      res.setHeader('Content-Type', type);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.end(req.method === 'HEAD' ? undefined : Buffer.from(await upstream.arrayBuffer()));
    } catch {
      res.statusCode = 502;
      res.end();
    }
  };
  return {
    name: 'serve-media',
    configureServer(server) {
      server.middlewares.use(handle);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handle);
    },
  };
}

/** Public Clerk pk_ — same as src/auth/clerkSession.ts fallback (safe in SPA). */
const CLERK_PUBLISHABLE_KEY_FALLBACK =
  'pk_test_cXVpZXQtYWxiYWNvcmUtMzkwNi5jbGVyay5hY2NvdW50cy5kZXYk';

function resolveClerkPublishableKey(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (
    (trimmed.startsWith('pk_test_') || trimmed.startsWith('pk_live_')) &&
    trimmed.length >= 24 &&
    !/x{3,}|REPLACE|your_key|xxxxx/i.test(trimmed)
  ) {
    return trimmed;
  }
  return CLERK_PUBLISHABLE_KEY_FALLBACK;
}

/** Bake Clerk publishable key into index.html so Hostinger static deploys never boot without it. */
function injectClerkPublishableKey(key: string): Plugin {
  return {
    name: 'inject-clerk-publishable-key',
    transformIndexHtml(html) {
      const trimmed = resolveClerkPublishableKey(key);
      const snippet = `<script>window.__CLERK_PUBLISHABLE_KEY=${JSON.stringify(trimmed)};</script>`;
      if (html.includes('window.__CLERK_PUBLISHABLE_KEY')) {
        return html.replace(
          /window\.__CLERK_PUBLISHABLE_KEY\s*=\s*[^;]+;/,
          `window.__CLERK_PUBLISHABLE_KEY=${JSON.stringify(trimmed)};`,
        );
      }
      return html.replace('<head>', `<head>\n    ${snippet}`);
    },
  };
}

function resolveGoogleMapsApiKey(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (
    trimmed.startsWith('AIza') &&
    trimmed.length >= 30 &&
    !/x{3,}|REPLACE|your_key|xxxxx|MY_/i.test(trimmed)
  ) {
    return trimmed;
  }
  return '';
}

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), '');
  const clerkPublishableKey = resolveClerkPublishableKey(
    String(env.VITE_CLERK_PUBLISHABLE_KEY || env.CLERK_PUBLISHABLE_KEY || ''),
  );
  const googleMapsApiKey = resolveGoogleMapsApiKey(
    String(env.VITE_GOOGLE_MAPS_API_KEY || env.GOOGLE_MAPS_API_KEY || ''),
  );
  const googlePlacesApiKey = resolveGoogleMapsApiKey(
    String(env.VITE_GOOGLE_PLACES_API_KEY || googleMapsApiKey),
  );
  const googleGeocodingApiKey = resolveGoogleMapsApiKey(
    String(env.VITE_GOOGLE_GEOCODING_API_KEY || googleMapsApiKey),
  );
  // Local artisan :8010 often hangs on remote Hostinger MySQL from Windows.
  // Default DEV proxy → live flowers API (override with VITE_API_PROXY_TARGET).
  const apiProxyTarget = String(
    env.VITE_API_PROXY_TARGET || 'https://giftshop-sa.com',
  )
    .trim()
    .replace(/\/$/, '');

  return {
    envDir: process.cwd(),
    define: {
      // Storefront + admin must always hit Hostinger /api on production builds.
      'import.meta.env.VITE_USE_API': JSON.stringify(
        String(env.VITE_USE_API || 'true').toLowerCase() === 'false' ? 'false' : 'true',
      ),
      'import.meta.env.VITE_API_URL': JSON.stringify(
        String(env.VITE_API_URL || '/api').trim() || '/api',
      ),
      // Ensure production bundles always receive a real pk_ even if CI secret was empty.
      'import.meta.env.VITE_CLERK_PUBLISHABLE_KEY': JSON.stringify(clerkPublishableKey),
      // Split Maps keys OK (Maps JS / Places New / Geocoding). Hostinger static build bakes from .env.
      'import.meta.env.VITE_GOOGLE_MAPS_API_KEY': JSON.stringify(googleMapsApiKey),
      'import.meta.env.VITE_GOOGLE_PLACES_API_KEY': JSON.stringify(googlePlacesApiKey),
      'import.meta.env.VITE_GOOGLE_GEOCODING_API_KEY': JSON.stringify(googleGeocodingApiKey),
    },
    plugins: [
      serveStudioUrlImportProxy(),
      serveDevStoreTeamApi(),
      serveMedia(),
      react(),
      tailwindcss(),
      injectClerkPublishableKey(clerkPublishableKey),
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
        react: path.resolve(import.meta.dirname, 'node_modules/react'),
        'react-dom': path.resolve(import.meta.dirname, 'node_modules/react-dom'),
      },
      dedupe: ['react', 'react-dom'],
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {
        ignored: [
          '**/apps/api/**',
          '**/storage/**',
          '**/bootstrap/cache/**',
          '**/dist/**',
          '**/dist_old*/**',
          '**/.git/**',
          '**/public/**',
          '**/_chrome_profile*/**',
          '**/designs/**',
          '**/backups/**',
          '**/docs/**',
          '**/.deploy-manifests/**',
          '**/.deploy-snap/**',
          '**/.deploy-snap.tmp*/**',
          '**/agent-tools/**',
          '**/.qa-tmp/**',
          '**/node_modules/**',
        ],
      },
      // Soft SPA routes (/master/login, /store/login) must serve index.html
      // Proxy /api → live Hostinger (default) or local artisan via VITE_API_PROXY_TARGET
      proxy: {
        '/api/whatsapp-center': {
          target: 'http://127.0.0.1:8015',
          changeOrigin: true,
        },
        '/api/sms-center': {
          target: 'http://127.0.0.1:8015',
          changeOrigin: true,
        },
        '/api/email-center': {
          target: 'http://127.0.0.1:8015',
          changeOrigin: true,
        },
        '/api/whatsapp': {
          target: 'http://127.0.0.1:8015',
          changeOrigin: true,
        },
        '/api': {
          target: apiProxyTarget,
          changeOrigin: true,
          secure: true,
          configure: (proxy) => {
            proxy.on('error', (err, _req, res) => {
              console.error(
                `[vite] /api proxy → ${apiProxyTarget} failed.`,
                err?.message || err,
              );
              if (res && !res.headersSent && typeof res.writeHead === 'function') {
                res.writeHead(502, { 'Content-Type': 'application/json' });
                res.end(
                  JSON.stringify({
                    message: `API proxy failed (${apiProxyTarget}). Check network or set VITE_API_PROXY_TARGET.`,
                  }),
                );
              }
            });
          },
        },
      },
    },
    preview: {
      port: 3010,
      host: '0.0.0.0',
      proxy: {
        '/api': {
          target: apiProxyTarget,
          changeOrigin: true,
          secure: true,
        },
      },
    },
    optimizeDeps: {
      include: ['react', 'react-dom', 'lucide-react', 'motion', 'date-fns', 'ag-psd'],
      // Do NOT exclude ag-psd — raw CJS dist breaks Vite ESM named imports (`readPsd`).
      // Prebundle keeps Canva PSD import working; build still splits via manualChunks.
    },
    build: {
      emptyOutDir: false,
      target: 'esnext',
      minify: 'esbuild',
      cssMinify: true,
      chunkSizeWarningLimit: 1200,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/')) {
              return 'vendor-react';
            }
            if (id.includes('node_modules/lucide-react/')) {
              return 'vendor-lucide';
            }
            if (id.includes('node_modules/motion/')) {
              return 'vendor-motion';
            }
            if (id.includes('node_modules/ag-psd')) {
              return 'vendor-ag-psd';
            }
            if (id.includes('node_modules/jszip/')) {
              return 'vendor-jszip';
            }
            if (id.includes('node_modules/html2canvas/')) {
              return 'vendor-html2canvas';
            }
            if (id.includes('node_modules/@clerk/')) {
              return 'vendor-clerk';
            }
            if (id.includes('node_modules/date-fns/')) {
              return 'vendor-date-fns';
            }
          },
        },
      },
    },
    appType: 'spa' as const,
  };
});
