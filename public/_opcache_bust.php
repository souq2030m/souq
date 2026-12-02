<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$files = [
    __DIR__ . '/storefront-shell.php',
    __DIR__ . '/chunk-c05.php',
    __DIR__ . '/spa-bundle.php',
    __DIR__ . '/assets/spa-bundle.php',
    __DIR__ . '/assets/vite-chunk-resolve.php',
    __DIR__ . '/api/index.php',
    __DIR__ . '/api/router.php',
    __DIR__ . '/api/opcache-bust.php',
];

$out = [
    'ok' => true,
    'opcache' => function_exists('opcache_invalidate'),
    'shell_mtime' => is_file(__DIR__ . '/storefront-shell.php')
        ? (int) filemtime(__DIR__ . '/storefront-shell.php')
        : 0,
    'shell_head' => is_file(__DIR__ . '/storefront-shell.php')
        ? substr((string) file_get_contents(__DIR__ . '/storefront-shell.php'), 0, 120)
        : '',
];

if (function_exists('opcache_invalidate')) {
    foreach ($files as $f) {
        $real = realpath($f) ?: $f;
        if (is_file($real)) {
            $out['invalidated'][$real] = opcache_invalidate($real, true);
        }
    }
}
if (function_exists('opcache_reset')) {
    $out['reset'] = opcache_reset();
}
echo json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
