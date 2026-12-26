<?php
/**
 * Fast DEV-only local router for /api/whatsapp-center/*, /api/sms-center/*, and /api/whatsapp/*
 * Connects directly to MySQL from public/api/.env without running the full 50-table router.php boot.
 * Real DB rows + real bound store session auth. Zero mock.
 */
declare(strict_types=1);

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Store-Id, X-Portal, Cache-Control, Pragma, Expires');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$apiDir = dirname(__DIR__) . '/public/api';
$env = [];
foreach (file($apiDir . '/.env', FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
    $line = trim($line);
    if ($line === '' || str_starts_with($line, '#') || !str_contains($line, '=')) continue;
    [$k, $v] = explode('=', $line, 2);
    $env[trim($k)] = trim($v, " \"'");
}

try {
    $pdo = new PDO(
        "mysql:host={$env['DB_HOST']};port={$env['DB_PORT']};dbname={$env['DB_DATABASE']};charset=utf8mb4",
        $env['DB_USERNAME'],
        $env['DB_PASSWORD'],
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_TIMEOUT => 10,
        ]
    );
    $GLOBALS['souq_pdo'] = $pdo;
} catch (Throwable $e) {
    http_response_code(503);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['ok' => false, 'message' => 'DB connection failed: ' . $e->getMessage()]);
    exit;
}

require_once $apiDir . '/store_team_catalog.php';
require_once $apiDir . '/whatsapp_center_ops.php';
require_once $apiDir . '/sms_center_ops.php';
require_once $apiDir . '/email_center_ops.php';
require_once $apiDir . '/whatsapp_paid_ops.php';

$method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
$uri = (string) ($_SERVER['REQUEST_URI'] ?? '/');
$rawBody = file_get_contents('php://input');
$input = is_string($rawBody) && trim($rawBody) !== '' ? (json_decode($rawBody, true) ?: []) : [];
if (!is_array($input)) {
    $input = [];
}

$storeId = trim((string) (
    $_GET['store_id']
    ?? ($input['store_id'] ?? null)
    ?? $_SERVER['HTTP_X_STORE_ID']
    ?? ''
));

if (souq_whatsapp_center_dispatch($pdo, $uri, $method, $storeId, $input)) {
    exit;
}
if (souq_sms_center_dispatch($pdo, $uri, $method, $storeId, $input)) {
    exit;
}
if (souq_email_center_dispatch($pdo, $uri, $method, $storeId, $input)) {
    exit;
}
if (souq_whatsapp_paid_dispatch($pdo, $uri, $method, $storeId, $input)) {
    exit;
}

http_response_code(404);
header('Content-Type: application/json; charset=utf-8');
echo json_encode(['message' => 'API Endpoint not found: ' . explode('?', $uri, 2)[0]]);
