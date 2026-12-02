<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Souq-Opc: c06');

$root = dirname(__DIR__);
$out = ['ok' => true, 'tag' => 'opc06'];

if (function_exists('opcache_reset')) {
    $out['reset'] = opcache_reset();
}
if (function_exists('opcache_invalidate')) {
    foreach ([
        $root . '/storefront-shell.php',
        $root . '/chunk-c05.php',
        $root . '/assets/spa-bundle.php',
        $root . '/spa-bundle.php',
        $root . '/assets/vite-chunk-resolve.php',
        __DIR__ . '/opcache-bust.php',
    ] as $f) {
        if (is_file($f)) {
            $out['inv'][basename($f)] = opcache_invalidate($f, true);
        }
    }
}

$shell = (string) @file_get_contents($root . '/storefront-shell.php');
$out['shell_ver_disk'] = preg_match("/X-Souq-Shell-Ver: '([^']+)'/", $shell, $m) ? $m[1] : '?';
$idx = (string) @file_get_contents($root . '/index.html');
$out['index_has_c06'] = str_contains($idx, 'SOUQ_C06_INDEX');
$out['index_has_chunk'] = str_contains($idx, 'chunk-c05.php');
$out['ping_root'] = is_file($root . '/c06-ping.txt');
$out['ping_assets'] = is_file($root . '/assets/c06-ping.txt');

echo json_encode($out, JSON_UNESCAPED_SLASHES);
