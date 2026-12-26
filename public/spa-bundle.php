<?php
/**
 * Serve the latest Vite index JS from disk (bypasses hCDN / LiteSpeed stale hashed assets).
 * Lives at /spa-bundle.php and/or /assets/spa-bundle.php.
 *
 * Also: ?chunk=StoreBlogManagement-xxxxx.js serves that lazy file with no-store
 * (Hostinger hCDN often 404s brand-new hashed JS; spa-bundle.php is already edge-warm).
 *
 * LIFETIME: main index body rewrites hashed chunk URLs → vite-chunk-resolve.php
 * so poisoned CDN 404s on /assets/{Name}-{hash}.js never freeze the SPA.
 */
declare(strict_types=1);

header('X-Souq-Spa-Ver: c06-chunk-resolve-rewrite');
if (isset($_GET['__bust']) && function_exists('opcache_invalidate')) {
    @opcache_invalidate(__FILE__, true);
}

$here = __DIR__;
$root = str_ends_with(str_replace('\\', '/', $here), '/assets')
    ? dirname($here)
    : $here;
$assetsDir = $root . '/assets';
$rewriteVer = 'c06';
$rewriteCacheVer = 'c06-slashfix';

/**
 * Rewrite Vite hashed chunk URLs to the PHP resolver (CDN-safe).
 * Same-origin /assets/vite-chunk-resolve.php?f= (never /https:// poison).
 */
$souqRewriteViteChunkUrls = static function (string $js): string {
    $js = str_replace(['"/https://', "'/https://"], ['"https://', "'https://"], $js);
    $js = preg_replace(
        '#(["\'])https?://[a-z0-9.-]+/assets/vite-chunk-resolve\\.php\\?f=#i',
        '$1/assets/vite-chunk-resolve.php?f=',
        $js
    ) ?? $js;
    $js = preg_replace_callback(
        '#((?:import\s*\(|from)\s*)(["\'])\./([A-Za-z0-9][A-Za-z0-9._-]*-[A-Za-z0-9_-]{6,}\.js)\2#',
        static function (array $m): string {
            return $m[1] . $m[2] . '/chunk-c05.php?souq=c06&f=' . $m[3] . $m[2];
        },
        $js
    ) ?? $js;

    $js = preg_replace_callback(
        '#(["\'])(?:\./|/)?assets/([A-Za-z0-9][A-Za-z0-9._-]*-[A-Za-z0-9_-]{6,}\.js)\1#',
        static function (array $m): string {
            return $m[1] . '/chunk-c05.php?souq=c06&f=' . $m[2] . $m[1];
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
            '"/chunk-c05.php?souq=c06&f=',
            "'/chunk-c05.php?souq=c06&f=",
            '"/chunk-c05.php?souq=c06&f=',
            "'/chunk-c05.php?souq=c06&f=",
            '"/chunk-c05.php?souq=c06&f=',
            "'/chunk-c05.php?souq=c06&f=",
            '"/chunk-c05.php?souq=c06&f=',
            "'/chunk-c05.php?souq=c06&f=",
        ],
        $js
    );

    // Vite preload helper does "/" + dep. Rewritten mapDeps already start with "/",
    // so "/" + "/chunk-c05.php?..." becomes protocol-relative "//chunk-c05.php?...".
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

$souqResolveChunkPath = static function (string $chunk, string $assetsDir): array {
    $chunkPath = $assetsDir . DIRECTORY_SEPARATOR . $chunk;
    if (is_file($chunkPath) && filesize($chunkPath) >= 1) {
        return [$chunkPath, 'exact'];
    }
    if (!preg_match('/^(.+)-[A-Za-z0-9_-]{6,}\.js$/', $chunk, $mPref)) {
        return [null, 'missing'];
    }
    $pref = $mPref[1];
    $latest = $assetsDir . DIRECTORY_SEPARATOR . $pref . '-latest.js';
    if (is_file($latest) && filesize($latest) >= 1) {
        return [$latest, 'latest:' . $pref];
    }
    if (!is_dir($assetsDir)) {
        return [null, 'missing'];
    }
    $best = null;
    $bestMt = -1;
    foreach (scandir($assetsDir) ?: [] as $name) {
        if (!str_starts_with($name, $pref . '-') || !str_ends_with($name, '.js')) {
            continue;
        }
        if ($name === $pref . '-latest.js' || str_contains($name, 'spa-bundle')) {
            continue;
        }
        $try = $assetsDir . DIRECTORY_SEPARATOR . $name;
        if (!is_file($try) || filesize($try) < 1) {
            continue;
        }
        $mt = (int) (filemtime($try) ?: 0);
        if ($mt >= $bestMt) {
            $bestMt = $mt;
            $best = $try;
        }
    }
    if ($best !== null) {
        return [$best, 'prefix:' . $pref];
    }
    return [null, 'missing'];
};

$chunk = basename((string) ($_GET['chunk'] ?? ''));
if ($chunk === '' && isset($_GET['c'])) {
    $chunk = basename((string) $_GET['c']);
}
// Fallback when query string is stripped by edge/proxy: /spa-bundle.php/chunk/File.js
if ($chunk === '') {
    $uri = (string) ($_SERVER['REQUEST_URI'] ?? '');
    if (preg_match('#/chunk/([A-Za-z0-9][A-Za-z0-9._-]*\.js)#', $uri, $mChunk)) {
        $chunk = $mChunk[1];
    } elseif (!empty($_SERVER['PATH_INFO']) && preg_match('#/([A-Za-z0-9][A-Za-z0-9._-]*\.js)$#', (string) $_SERVER['PATH_INFO'], $mPi)) {
        $chunk = $mPi[1];
    }
}
if ($chunk !== '' && preg_match('/^[A-Za-z0-9][A-Za-z0-9._-]*\.js$/', $chunk)) {
    [$chunkPath, $label] = $souqResolveChunkPath($chunk, $assetsDir);
    if ($chunkPath === null) {
        http_response_code(404);
        header('Content-Type: text/plain; charset=utf-8');
        header('Cache-Control: no-store');
        echo 'chunk missing';
        exit;
    }
    if ($label !== 'exact') {
        header('X-Souq-Chunk-Resolve: ' . $label);
    }
    $body = file_get_contents($chunkPath);
    if ($body === false || strlen($body) < 1) {
        http_response_code(404);
        header('Content-Type: text/plain; charset=utf-8');
        header('Cache-Control: no-store');
        echo 'chunk missing';
        exit;
    }
    // Nested relative imports inside lazy chunks → resolver (hCDN-safe)
    $mtimeInt = (int) (filemtime($chunkPath) ?: time());
    $cacheDir = $assetsDir . '/.rw-cache';
    $cacheKey = md5($rewriteCacheVer . ':spa-chunk:' . $chunk . ':' . $label . ':' . basename($chunkPath) . ':' . $mtimeInt . ':' . (filesize($chunkPath) ?: 0));
    $cacheFile = $cacheDir . '/' . $cacheKey . '.js';
    $body = null;
    if (is_file($cacheFile) && filesize($cacheFile) >= 1) {
        $body = file_get_contents($cacheFile) ?: null;
    }
    if ($body === null) {
        $rawBody = file_get_contents($chunkPath);
        if ($rawBody === false || strlen($rawBody) < 1) {
            http_response_code(404);
            header('Content-Type: text/plain; charset=utf-8');
            header('Cache-Control: no-store');
            echo 'chunk missing';
            exit;
        }
        $body = $souqRewriteViteChunkUrls($rawBody);
        if (!is_dir($cacheDir)) {
            @mkdir($cacheDir, 0755, true);
        }
        if (is_dir($cacheDir)) {
            @file_put_contents($cacheFile, $body, LOCK_EX);
        }
    }
    $mtime = (string) $mtimeInt;
    $size = (string) strlen($body);
    header('Content-Type: application/javascript; charset=utf-8');
    if ($label === 'exact') {
        header('Cache-Control: public, max-age=31536000, immutable');
        header('CDN-Cache-Control: public, max-age=86400');
    } else {
        header('Cache-Control: no-cache, no-store, must-revalidate, max-age=0');
        header('Pragma: no-cache');
        header('Expires: 0');
        header('X-LiteSpeed-Cache-Control: no-cache');
        header('CDN-Cache-Control: no-store');
        header('Cloudflare-CDN-Cache-Control: no-store');
        header('Surrogate-Control: no-store');
    }
    header('Access-Control-Allow-Origin: *');
    header('ETag: "' . md5($rewriteVer . ':' . $chunk . ':' . $mtime . ':' . $size) . '"');
    header('X-Souq-Chunk: ' . $chunk);
    header('X-Souq-Chunk-Rewrite: ' . $rewriteVer);
    header('Content-Length: ' . $size);
    echo $body;
    exit;
}

$candidates = [
    $assetsDir . '/index-latest-bundle.js',
];

if (is_dir($assetsDir)) {
    $found = glob($assetsDir . '/index-*.js') ?: [];
    usort($found, static function (string $a, string $b): int {
        return (filemtime($b) ?: 0) <=> (filemtime($a) ?: 0);
    });
    foreach ($found as $path) {
        $base = basename($path);
        if (str_starts_with($base, 'index-') && !str_contains($base, 'latest') && !str_contains($base, 'spa')) {
            array_unshift($candidates, $path);
            break;
        }
    }
}

$file = null;
foreach ($candidates as $path) {
    if (is_file($path) && filesize($path) > 100000) {
        $file = $path;
        break;
    }
}

if ($file === null) {
    http_response_code(404);
    header('Content-Type: text/plain; charset=utf-8');
    header('Cache-Control: no-store');
    echo 'SPA bundle missing.';
    exit;
}

$mtimeInt = (int) (filemtime($file) ?: time());
$cacheDir = $assetsDir . '/.rw-cache';
$cacheKey = md5($rewriteCacheVer . ':spa-index:' . basename($file) . ':' . $mtimeInt . ':' . (filesize($file) ?: 0));
$cacheFile = $cacheDir . '/' . $cacheKey . '.js';
$body = null;
if (is_file($cacheFile) && filesize($cacheFile) >= 100000) {
    $body = file_get_contents($cacheFile) ?: null;
}
if ($body === null) {
    $rawBody = file_get_contents($file);
    if ($rawBody === false || strlen($rawBody) < 100000) {
        http_response_code(404);
        header('Content-Type: text/plain; charset=utf-8');
        header('Cache-Control: no-store');
        echo 'SPA bundle missing.';
        exit;
    }
    $body = $souqRewriteViteChunkUrls($rawBody);
    if (!is_dir($cacheDir)) {
        @mkdir($cacheDir, 0755, true);
    }
    if (is_dir($cacheDir)) {
        @file_put_contents($cacheFile, $body, LOCK_EX);
    }
}
$mtime = (string) $mtimeInt;
$size = (string) strlen($body);

header('Content-Type: application/javascript; charset=utf-8');
// Index hash changes every deploy — short browser cache cuts repeat PHP rewrite cost.
header('Cache-Control: no-cache, no-store, must-revalidate, max-age=0');
header('CDN-Cache-Control: no-store');
header('X-LiteSpeed-Cache-Control: no-cache');
header('CDN-Cache-Control: public, max-age=60');
header('Access-Control-Allow-Origin: *');
header('ETag: "' . md5($rewriteVer . ':' . $mtime . ':' . $size) . '"');
header('Last-Modified: ' . gmdate('D, d M Y H:i:s', (int) $mtime) . ' GMT');
header('X-Souq-Bundle: ' . basename($file));
header('X-Souq-Chunk-Rewrite: ' . $rewriteVer);
header('Content-Length: ' . $size);

echo $body;
