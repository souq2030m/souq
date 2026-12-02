<?php
/**
 * /assets/vite-chunk-resolve.php — handoff only.
 *
 * On Hostinger central, PHP under /assets/ cannot read sibling *.js (chunk_missing),
 * while docroot /chunk-c05.php can. Never serve resolve logic from this path.
 */
declare(strict_types=1);

$handoff = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'chunk-c05.php';
if (!is_file($handoff)) {
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode(['error' => 'chunk_handoff_missing'], JSON_UNESCAPED_SLASHES);
    exit;
}

require $handoff;