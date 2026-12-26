<?php
/**
 * Lifetime Vite hashed-chunk resolver (ALL stores / ALL hosts).
 *
 * Problem: cached HTML or partial FTP can request vendor-lucide-OLDHASH.js (404)
 * while vendor-lucide-NEWHASH.js exists — SPA freezes with red console forever.
 * Hostinger hCDN also poisons missing /assets/{Name}-{hash}.js with hard HTML 404
 * before Apache !-f rewrites run.
 *
 * Fix: missing /assets/{prefix}-{hash}.js → serve newest matching {prefix}-*.js
 * on disk; if none → stale-bundle-fallback.js (hard refresh once).
 * Served body rewrites nested ./Chunk-hash.js → this resolver (CDN-safe chain).
 *
 * Ultra-fast (c03): exact hits use immutable browser cache + disk rewrite memo
 * so admin soft-nav does not re-hit PHP for 300+ chunks every time.
 *
 * GET /assets/vite-chunk-resolve.php?f=vendor-lucide-CMP1y3nf.js
 */
declare(strict_types=1);

$f = basename((string) ($_GET['f'] ?? ''));
if ($f === '' || !preg_match('/^[A-Za-z0-9][A-Za-z0-9._-]*\.js$/', $f)) {
    http_response_code(400);
    header('Content-Type: text/plain; charset=utf-8');
    header('Cache-Control: no-store');
    echo 'bad chunk';
    exit;
}

// File lives in /assets/ → always use __DIR__. Nested assets/assets was a false positive.
// Docroot copies (chunk-c05.php) may sit beside an assets/ folder.
$assetsDir = (basename(__DIR__) === 'assets')
    ? __DIR__
    : ((is_dir(__DIR__ . DIRECTORY_SEPARATOR . 'assets')
        ? (__DIR__ . DIRECTORY_SEPARATOR . 'assets')
        : __DIR__));
$exact = $assetsDir . DIRECTORY_SEPARATOR . $f;

// Owner diag: ?diag=1&f=… → JSON path probe (no JS body).
if (isset($_GET['diag']) && (string) $_GET['diag'] === '1') {
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    $sample = [];
    foreach (scandir($assetsDir) ?: [] as $name) {
        if (str_ends_with($name, '.js')) {
            $sample[] = $name;
            if (count($sample) >= 12) {
                break;
            }
        }
    }
    echo json_encode([
        'dir' => __DIR__,
        'assetsDir' => $assetsDir,
        'f' => $f,
        'exact' => $exact,
        'exact_exists' => is_file($exact),
        'exact_size' => is_file($exact) ? (int) filesize($exact) : 0,
        'lucide_latest' => is_file($assetsDir . DIRECTORY_SEPARATOR . 'vendor-lucide-latest.js'),
        'js_sample' => $sample,
        'rewriteVer' => 'c06',
    ], JSON_UNESCAPED_SLASHES);
    exit;
}
// c04: origin-absolute rewrite URLs (kills ERR_NAME_NOT_RESOLVED from relative assets/…)
// c05: never immutable-cache the PHP resolver (WAF HTML poison → MIME text/html forever).
// c06: bust Hostinger edge that cached JSON chunk_missing on souq=c05 query keys.
// Prefer same-origin root-absolute resolver paths (avoid /https://… base-tag poison).
$rewriteVer = 'c06';
$rewriteCacheVer = 'c06-slashfix';

// Prefer docroot chunk-c06.php (CDN poison on /assets/vite-chunk-resolve.php?…).
$resolveBase = '/chunk-c05.php?souq=c06&f=';

$souqRewriteViteChunkUrls = static function (string $js) use ($resolveBase): string {
    // Kill accidental /https://… absolute URLs (base-tag / bad concat → HTML MIME).
    $js = str_replace(
        ['"/https://', "'/https://", '"\\/https:\\/\\/', "'\\/https:\\/\\/"],
        ['"https://', "'https://", '"https://', "'https://"],
        $js
    );

    // Origin-absolute https://host/assets/vite-chunk-resolve.php?f= → root-absolute
    $js = preg_replace(
        '#(["\'])https?://[a-z0-9.-]+/assets/vite-chunk-resolve\\.php\\?f=#i',
        '$1' . $resolveBase,
        $js
    ) ?? $js;

    $js = preg_replace_callback(
        '#((?:import\s*\(|from)\s*)(["\'])\./([A-Za-z0-9][A-Za-z0-9._-]*-[A-Za-z0-9_-]{6,}\.js)\2#',
        static function (array $m) use ($resolveBase): string {
            return $m[1] . $m[2] . $resolveBase . $m[3] . $m[2];
        },
        $js
    ) ?? $js;

    $js = preg_replace_callback(
        '#(["\'])(?:\./|/)?assets/([A-Za-z0-9][A-Za-z0-9._-]*-[A-Za-z0-9_-]{6,}\.js)\1#',
        static function (array $m) use ($resolveBase): string {
            return $m[1] . $resolveBase . $m[2] . $m[1];
        },
        $js
    ) ?? $js;

    $js = str_replace(
        [
            '"assets/vite-chunk-resolve.php?f=',
            "'assets/vite-chunk-resolve.php?f=",
            '"./assets/vite-chunk-resolve.php?f=',
            "'./assets/vite-chunk-resolve.php?f=",
            '"/assets/vite-chunk-resolve.php?f=',
            "'/assets/vite-chunk-resolve.php?f=",
            '"vite-chunk-resolve.php?f=',
            "'vite-chunk-resolve.php?f=",
        ],
        [
            '"' . $resolveBase,
            "'" . $resolveBase,
            '"' . $resolveBase,
            "'" . $resolveBase,
            '"' . $resolveBase,
            "'" . $resolveBase,
            '"' . $resolveBase,
            "'" . $resolveBase,
        ],
        $js
    );

    // Vite preload helper does "/" + dep. Rewritten mapDeps already start with "/",
    // so "/" + "/chunk-c05.php?..." becomes protocol-relative "//chunk-c05.php?..."
    // and the browser requests https://chunk-c05.php/ (ERR_NAME_NOT_RESOLVED → blank SPA nav).
    if (str_contains($js, 'modulepreload') || str_contains($js, 'return"/') || str_contains($js, "return'/")) {
        $js = preg_replace_callback(
            '/return\s*(["\'])\/\1\s*\+\s*([A-Za-z_$][\w$]*)/',
            static function (array $m): string {
                $id = $m[2];
                $q = $m[1];
                return 'return(typeof ' . $id . '==="string"&&(' . $id . '.charAt(0)==="/"|' . $id . '.charAt(0)==="."||/^https?:\\/\\//i.test(' . $id . ')))?' . $id . ':' . $q . '/' . $q . '+' . $id;
            },
            $js
        ) ?? $js;
    }

    return $js;
};

$serve = static function (string $path, string $label) use ($f, $souqRewriteViteChunkUrls, $assetsDir, $rewriteVer, $rewriteCacheVer): void {
    $mtime = (int) (filemtime($path) ?: time());
    $rawSize = (int) (filesize($path) ?: 0);
    $isExact = $label === 'exact';
    $isFallback = str_contains($path, 'stale-bundle-fallback');

    $cacheDir = $assetsDir . DIRECTORY_SEPARATOR . '.rw-cache';
    $cacheKey = md5($rewriteCacheVer . ':' . $f . ':' . $label . ':' . basename($path) . ':' . $mtime . ':' . $rawSize);
    $cacheFile = $cacheDir . DIRECTORY_SEPARATOR . $cacheKey . '.js';

    $body = null;
    if (!$isFallback && is_file($cacheFile) && filesize($cacheFile) >= 1) {
        $body = file_get_contents($cacheFile);
        if ($body === false || strlen($body) < 1) {
            $body = null;
        }
    }

    if ($body === null) {
        $raw = file_get_contents($path);
        if ($raw === false || strlen($raw) < 1) {
            http_response_code(404);
            header('Content-Type: application/json; charset=utf-8');
            header('Cache-Control: no-store');
            echo json_encode(['error' => 'chunk_unreadable', 'f' => $f], JSON_UNESCAPED_SLASHES);
            exit;
        }
        $body = $isFallback ? $raw : $souqRewriteViteChunkUrls($raw);
        if (!$isFallback) {
            if (!is_dir($cacheDir)) {
                @mkdir($cacheDir, 0755, true);
            }
            if (is_dir($cacheDir)) {
                @file_put_contents($cacheFile, $body, LOCK_EX);
            }
        }
    }

    // Visible probe marker — proves origin hit (CDN miss) vs stale edge cache.
    if (!str_starts_with($body, '/*souq-vcr-c06*/')) {
        $body = '/*souq-vcr-c06*/' . (str_starts_with($body, '/*souq-vcr-c05*/') ? substr($body, strlen('/*souq-vcr-c05*/')) : $body);
    }
    $size = (string) strlen($body);
    // ALWAYS application/javascript — never let HTML/WAF leak as module MIME.
    header('Content-Type: application/javascript; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    // Resolver URL is PHP+query — NEVER immutable (CDN once cached WAF HTML → MIME death).
    // Static hashed /assets/*.js files remain immutable via Apache; this endpoint must revalidate.
    header('Cache-Control: no-cache, no-store, must-revalidate, max-age=0');
    header('Pragma: no-cache');
    header('Expires: 0');
    header('X-LiteSpeed-Cache-Control: no-cache');
    header('CDN-Cache-Control: no-store');
    header('Cloudflare-CDN-Cache-Control: no-store');
    header('Access-Control-Allow-Origin: *');
    header('X-Souq-Chunk-Resolve: ' . $label);
    header('X-Souq-Chunk-Requested: ' . $f);
    header('X-Souq-Chunk-Rewrite: ' . $rewriteVer);
    header('ETag: "' . md5($rewriteVer . ':' . $label . ':' . $mtime . ':' . $size) . '"');
    header('Content-Length: ' . $size);
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
    echo $body;
    exit;
};

if (is_file($exact) && filesize($exact) >= 1) {
    $serve($exact, 'exact');
}

// vendor-lucide-AbCdEfGh.js → prefix vendor-lucide
// StoreBlogManagement-AbCd.js → prefix StoreBlogManagement
$prefix = null;
if (preg_match('/^(.+)-[A-Za-z0-9_-]{6,}\.js$/', $f, $m)) {
    $prefix = $m[1];
}

if ($prefix !== null) {
    $latestAlias = $assetsDir . DIRECTORY_SEPARATOR . $prefix . '-latest.js';
    if (is_file($latestAlias) && filesize($latestAlias) >= 1) {
        $serve($latestAlias, 'latest:' . $prefix);
    }
}

if ($prefix !== null && is_dir($assetsDir)) {
    $best = null;
    $bestMtime = -1;
    foreach (scandir($assetsDir) ?: [] as $name) {
        if (!str_starts_with($name, $prefix . '-') || !str_ends_with($name, '.js')) {
            continue;
        }
        if (
            $name === $prefix . '-latest.js'
            || $name === 'index-latest-bundle.js'
            || str_contains($name, 'spa-bundle')
            || str_contains($name, 'vite-chunk-resolve')
        ) {
            continue;
        }
        $path = $assetsDir . DIRECTORY_SEPARATOR . $name;
        if (!is_file($path) || filesize($path) < 1) {
            continue;
        }
        $mt = (int) (filemtime($path) ?: 0);
        if ($mt >= $bestMtime) {
            $bestMtime = $mt;
            $best = $path;
        }
    }
    if ($best !== null) {
        $serve($best, 'prefix:' . $prefix);
    }
}

$fallback = $assetsDir . DIRECTORY_SEPARATOR . 'stale-bundle-fallback.js';
if (is_file($fallback) && filesize($fallback) >= 16) {
    $serve($fallback, 'stale-fallback');
}

http_response_code(404);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
echo json_encode([
    'error' => 'chunk_missing',
    'f' => $f,
    'prefix' => $prefix,
], JSON_UNESCAPED_SLASHES);
