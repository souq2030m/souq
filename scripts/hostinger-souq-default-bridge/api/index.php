<?php
/**
 * souq-default.mieraf-ksa.com API bridge.
 *
 * ROOT CAUSE (2026-11-28): in-process `require central api/index.php` ran under this
 * subdomain's PHP context where central MySQL was unreachable -> silent SQLite fallback
 * (`active_live_sqlite`, 3 stores) -> "Store not found" / empty theme + products.
 *
 * FIX: forward every /api call over HTTPS to the central gateway (real MySQL, store_id isolated).
 * Zero data duplication. Falls back to in-process include only if the HTTP hop fails.
 */
declare(strict_types=1);

const SOUQ_CENTRAL_API = 'https://mieraf-ksa.com';

$uri = (string) ($_SERVER['REQUEST_URI'] ?? '/api');
$method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));

if ($method === 'OPTIONS') {
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: *');
    http_response_code(204);
    exit;
}

$body = ($method === 'GET' || $method === 'HEAD') ? null : file_get_contents('php://input');

$fwd = [];
foreach ($_SERVER as $k => $v) {
    if (!is_string($v) || !str_starts_with($k, 'HTTP_')) {
        continue;
    }
    $name = str_replace('_', '-', substr($k, 5));
    $lower = strtolower($name);
    if (in_array($lower, ['host', 'content-length', 'connection', 'accept-encoding', 'expect', 'transfer-encoding'], true)) {
        continue;
    }
    $fwd[] = $name . ': ' . $v;
}
if (!empty($_SERVER['CONTENT_TYPE'])) {
    $fwd[] = 'Content-Type: ' . $_SERVER['CONTENT_TYPE'];
}
$fwd[] = 'X-Forwarded-Host: ' . (string) ($_SERVER['HTTP_HOST'] ?? 'souq-default.mieraf-ksa.com');
$fwd[] = 'X-Souq-Bridge: souq-default';

$responseHeaders = [];
/** Try HTTPS apex, then same-server loopback (Hostinger often blocks self-HTTPS curl). */
$proxyTargets = [
    SOUQ_CENTRAL_API . $uri,
    'http://127.0.0.1' . $uri,
];
$out = false;
$code = 0;
$err = '';
$responseHeaders = [];

foreach ($proxyTargets as $target) {
    $responseHeaders = [];
    $ch = curl_init($target);
    $headers = $fwd;
    if (str_starts_with($target, 'http://127.0.0.1')) {
        $headers[] = 'Host: mieraf-ksa.com';
    }
    curl_setopt_array($ch, [
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_TIMEOUT => 60,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_ENCODING => '',
        CURLOPT_SSL_VERIFYPEER => false,
        CURLOPT_SSL_VERIFYHOST => 0,
        CURLOPT_HEADERFUNCTION => static function ($c, string $line) use (&$responseHeaders): int {
            $len = strlen($line);
            if (str_contains($line, ':')) {
                [$n, $v] = explode(':', $line, 2);
                $responseHeaders[strtolower(trim($n))] = trim($v);
            }
            return $len;
        },
    ]);
    if ($body !== null && $body !== '') {
        curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
    }
    $out = curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    $err = curl_error($ch);
    curl_close($ch);
    if ($out !== false && $code > 0 && $code < 500) {
        break;
    }
}

if ($out !== false && $code > 0) {
    http_response_code($code);
    foreach (['content-type', 'cache-control', 'etag', 'last-modified', 'content-disposition'] as $h) {
        if (isset($responseHeaders[$h])) {
            header(ucwords($h, '-') . ': ' . $responseHeaders[$h]);
        }
    }
    header('Access-Control-Allow-Origin: *');
    header('X-Souq-Api-Via: central-proxy');
    echo $out;
    exit;
}

// Last resort: stream file_get_contents to apex (never in-process SQLite include).
$ctx = stream_context_create([
    'http' => [
        'method' => $method,
        'header' => implode("\r\n", array_merge($fwd, ['Host: mieraf-ksa.com'])),
        'content' => ($body !== null && $body !== '') ? $body : null,
        'timeout' => 60,
        'ignore_errors' => true,
    ],
    'ssl' => [
        'verify_peer' => false,
        'verify_peer_name' => false,
    ],
]);
$streamOut = @file_get_contents(SOUQ_CENTRAL_API . $uri, false, $ctx);
if ($streamOut !== false) {
    $status = 200;
    if (isset($http_response_header[0]) && preg_match('/\s(\d{3})\s/', $http_response_header[0], $m)) {
        $status = (int) $m[1];
    }
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Access-Control-Allow-Origin: *');
    header('X-Souq-Api-Via: central-stream');
    echo $streamOut;
    exit;
}

http_response_code(502);
header('Content-Type: application/json; charset=utf-8');
echo json_encode(['error' => 'Souq default API bridge: central unreachable', 'detail' => $err]);
