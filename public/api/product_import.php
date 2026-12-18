<?php
/**
 * Product import Gemini analyze + history. store_id isolated. Hostinger MySQL.
 */
declare(strict_types=1);

function souq_product_import_ensure_table(PDO $pdo): void
{
    $mysql = function_exists('souq_driver_is_mysql') ? souq_driver_is_mysql($pdo) : true;
    if ($mysql) {
        $pdo->exec("CREATE TABLE IF NOT EXISTS store_product_imports (
            id VARCHAR(40) NOT NULL PRIMARY KEY,
            store_id VARCHAR(80) NOT NULL,
            file_name VARCHAR(190) NOT NULL,
            status VARCHAR(40) NOT NULL,
            total_rows INT NOT NULL DEFAULT 0,
            imported INT NOT NULL DEFAULT 0,
            failed INT NOT NULL DEFAULT 0,
            summary_json LONGTEXT NULL,
            created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
            KEY idx_store_product_imports_store (store_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        return;
    }
    $pdo->exec("CREATE TABLE IF NOT EXISTS store_product_imports (
        id TEXT NOT NULL PRIMARY KEY,
        store_id TEXT NOT NULL,
        file_name TEXT NOT NULL,
        status TEXT NOT NULL,
        total_rows INTEGER NOT NULL DEFAULT 0,
        imported INTEGER NOT NULL DEFAULT 0,
        failed INTEGER NOT NULL DEFAULT 0,
        summary_json TEXT NULL,
        created_at TEXT NULL
    )");
}

function souq_product_import_parse_fixes(string $content): array
{
    $raw = trim($content);
    if (preg_match('/```(?:json)?\s*([\s\S]*?)```/i', $raw, $m)) {
        $raw = trim($m[1]);
    }
    $startObj = strpos($raw, '{');
    $startArr = strpos($raw, '[');
    $start = false;
    if ($startArr !== false && ($startObj === false || $startArr < $startObj)) {
        $start = $startArr;
    } elseif ($startObj !== false) {
        $start = $startObj;
    }
    if ($start === false) {
        return [];
    }
    $json = json_decode(substr($raw, $start), true);
    if (!is_array($json)) {
        return [];
    }
    $fixes = isset($json['fixes']) && is_array($json['fixes']) ? $json['fixes'] : (array_is_list($json) ? $json : []);
    $out = [];
    foreach ($fixes as $row) {
        if (is_array($row)) {
            $out[] = $row;
        }
    }
    return $out;
}

function souq_product_import_require_merchant(): bool
{
    if (function_exists('souq_require_merchant_bearer')) {
        return souq_require_merchant_bearer();
    }
    $auth = trim((string) ($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? ''));
    if ($auth === '' && function_exists('getallheaders')) {
        $headers = getallheaders();
        if (is_array($headers)) {
            foreach ($headers as $k => $v) {
                if (strtolower((string) $k) === 'authorization') {
                    $auth = trim((string) $v);
                    break;
                }
            }
        }
    }
    if (!preg_match('/^Bearer\s+(\S+)/i', $auth, $m) || str_starts_with(trim($m[1]), 'sf|') || str_starts_with(trim($m[1]), 'mock-')) {
        http_response_code(401);
        echo json_encode(['message' => 'Merchant session required.', 'message_ar' => 'يلزم تسجيل دخول التاجر.']);
        return false;
    }
    return true;
}

function souq_product_import_dispatch(PDO $pdo, string $uri, string $method, string $storeId, array $input): bool
{
    $isImport = ($uri === '/products/import/history' || $uri === '/products/import/analyze');
    if ($isImport && !souq_product_import_require_merchant()) {
        return true;
    }

    if ($uri === '/products/import/history' && $method === 'GET') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.', 'data' => []]);
            return true;
        }
        try {
            souq_product_import_ensure_table($pdo);
            $st = $pdo->prepare('SELECT id, store_id, file_name, status, total_rows, imported, failed, summary_json, created_at FROM store_product_imports WHERE store_id = ? ORDER BY created_at DESC LIMIT 40');
            $st->execute([$storeId]);
            echo json_encode(['data' => $st->fetchAll(PDO::FETCH_ASSOC) ?: [], 'store_id' => $storeId], JSON_UNESCAPED_UNICODE);
        } catch (Throwable $e) {
            echo json_encode(['data' => [], 'store_id' => $storeId, 'message' => 'history_unavailable'], JSON_UNESCAPED_UNICODE);
        }
        return true;
    }

    if ($uri === '/products/import/history' && $method === 'POST') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);
            return true;
        }
        $file = trim((string)($input['file_name'] ?? ''));
        if ($file === '') {
            http_response_code(422);
            echo json_encode(['message' => 'file_name is required.']);
            return true;
        }
        try {
            souq_product_import_ensure_table($pdo);
            $id = 'imp-' . bin2hex(random_bytes(6));
            $st = $pdo->prepare('INSERT INTO store_product_imports (id, store_id, file_name, status, total_rows, imported, failed, summary_json, created_at) VALUES (?,?,?,?,?,?,?,?,?)');
            $st->execute([
                $id,
                $storeId,
                mb_substr($file, 0, 190),
                mb_substr(trim((string)($input['status'] ?? 'done')), 0, 40),
                max(0, (int)($input['total_rows'] ?? 0)),
                max(0, (int)($input['imported'] ?? 0)),
                max(0, (int)($input['failed'] ?? 0)),
                isset($input['summary']) ? json_encode($input['summary'], JSON_UNESCAPED_UNICODE) : null,
                date('Y-m-d H:i:s'),
            ]);
            echo json_encode([
                'data' => [
                    'id' => $id,
                    'store_id' => $storeId,
                    'file_name' => $file,
                    'status' => (string)($input['status'] ?? 'done'),
                    'total_rows' => (int)($input['total_rows'] ?? 0),
                    'imported' => (int)($input['imported'] ?? 0),
                    'failed' => (int)($input['failed'] ?? 0),
                    'created_at' => date('c'),
                ],
            ], JSON_UNESCAPED_UNICODE);
        } catch (Throwable $e) {
            http_response_code(500);
            echo json_encode(['message' => 'history_save_failed']);
        }
        return true;
    }

    if ($uri === '/products/import/analyze' && $method === 'POST') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['ok' => false, 'message' => 'store_id is required.']);
            return true;
        }
        $rows = is_array($input['rows'] ?? null) ? $input['rows'] : [];
        if (!$rows) {
            http_response_code(422);
            echo json_encode(['ok' => false, 'message' => 'rows are required.']);
            return true;
        }
        $rows = array_slice($rows, 0, 80);
        $key = function_exists('souq_gemini_api_key') ? souq_gemini_api_key() : '';
        if ($key === '' || $key === 'MY_GEMINI_API_KEY') {
            http_response_code(422);
            echo json_encode(['ok' => false, 'code' => 'provider_not_connected', 'message' => 'Gemini is not connected on the API server.']);
            return true;
        }
        $locale = str_starts_with(strtolower((string)($input['locale'] ?? '')), 'ar') ? 'ar' : 'en';
        $system = $locale === 'ar'
            ? 'أنت مدقق استيراد منتجات لمتجر سعودي واحد. أعد JSON فقط: {"fixes":[{"row":2,"issues":[],"name":"","nameAr":"","category":"","description":"","sku":"","note":""}]}. لا تخترع سعراً أو مخزوناً أو صوراً.'
            : 'You audit product-import rows for ONE Saudi store. Return JSON only: {"fixes":[{"row":2,"issues":[],"name":"","nameAr":"","category":"","description":"","sku":"","note":""}]}. Never invent price, stock, or images.';
        $prompt = $system . "\nROWS:\n" . mb_substr((string)json_encode($rows, JSON_UNESCAPED_UNICODE), 0, 7000);
        $text = '';
        $used = '';
        $lastErr = 'Gemini analysis failed.';
        $models = function_exists('souq_gemini_text_model_candidates') ? souq_gemini_text_model_candidates() : ['gemini-3.5-flash-lite'];
        foreach ($models as $model) {
            $url = 'https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode($model) . ':generateContent';
            $res = souq_gemini_curl_json_retry($url, [
                'contents' => [['parts' => [['text' => $prompt]]]],
                'generationConfig' => function_exists('souq_gemini_text_generation_config')
                    ? souq_gemini_text_generation_config($model, ['temperature' => 0.2, 'maxOutputTokens' => 1200])
                    : ['temperature' => 0.2, 'maxOutputTokens' => 1200],
            ], 20, $key);
            if ($res['raw'] === false || $res['status'] < 200 || $res['status'] >= 300) {
                $decoded = json_decode((string)$res['raw'], true);
                $lastErr = (string)($decoded['error']['message'] ?? ($res['err'] !== '' ? $res['err'] : $lastErr));
                continue;
            }
            $json = json_decode((string)$res['raw'], true);
            foreach (($json['candidates'][0]['content']['parts'] ?? []) as $part) {
                if (!empty($part['text'])) {
                    $text .= (string)$part['text'];
                }
            }
            $text = trim($text);
            if (mb_strlen($text) >= 2) {
                $used = $model;
                break;
            }
        }
        if ($text === '') {
            http_response_code(502);
            echo json_encode(['ok' => false, 'code' => 'provider_error', 'message' => mb_substr($lastErr, 0, 280)], JSON_UNESCAPED_UNICODE);
            return true;
        }
        if (function_exists('souq_ai_consume')) {
            souq_ai_consume($pdo, $storeId, 'message');
        }
        echo json_encode([
            'ok' => true,
            'store_id' => $storeId,
            'model' => $used,
            'data' => ['fixes' => souq_product_import_parse_fixes($text), 'model' => $used],
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

    return false;
}
