<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$files = [
    __DIR__ . '/index.php',
    __DIR__ . '/router.php',
    __DIR__ . '/live_extensions.php',
    __DIR__ . '/live_extensions_r2.php',
    __DIR__ . '/openai_management.php',
    __DIR__ . '/gemini_management.php',
    __DIR__ . '/master_control_center_ops.php',
    __DIR__ . '/commerce.php',
    __DIR__ . '/blog_store_settings.php',
    __DIR__ . '/spa_chunk.php',
    __DIR__ . '/opcache-bust.php',
    dirname(__DIR__) . '/spa-bundle.php',
    dirname(__DIR__) . '/assets/spa-bundle.php',
    dirname(__DIR__) . '/assets/vite-chunk-resolve.php',
    dirname(__DIR__) . '/storefront-shell.php',
    dirname(__DIR__) . '/chunk-c05.php',
    dirname(__DIR__) . '/index.html',
];

$out = ['ok' => true, 'SOUQ_OPC_C06' => 1, 'opcache' => function_exists('opcache_invalidate')];
$shell = (string) @file_get_contents(dirname(__DIR__) . '/storefront-shell.php');
$out['shell_ver_disk'] = preg_match("/X-Souq-Shell-Ver: '([^']+)'/", $shell, $m) ? $m[1] : '?';
$idx = (string) @file_get_contents(dirname(__DIR__) . '/index.html');
$out['index_has_c06'] = str_contains($idx, 'SOUQ_C06_INDEX');
$out['index_has_chunk'] = str_contains($idx, 'chunk-c05.php');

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
