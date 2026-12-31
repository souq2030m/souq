<?php
/**
 * Customer Engagement schema + row formatters. store_id isolated.
 */
declare(strict_types=1);

function souq_ce_mysql(PDO $pdo): bool
{
    return function_exists('souq_driver_is_mysql')
        ? souq_driver_is_mysql($pdo)
        : $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql';
}

function souq_ce_has_col(PDO $pdo, string $table, string $col): bool
{
    return function_exists('souq_table_has_column') && souq_table_has_column($pdo, $table, $col);
}

function souq_ce_add_col(PDO $pdo, string $table, string $col, string $ddlMysql, string $ddlLite): void
{
    if (souq_ce_has_col($pdo, $table, $col)) {
        return;
    }
    try {
        $pdo->exec('ALTER TABLE `' . $table . '` ADD COLUMN ' . (souq_ce_mysql($pdo) ? $ddlMysql : $ddlLite));
        if (function_exists('souq_table_has_column')) {
            souq_table_has_column($pdo, $table, $col, true);
        }
    } catch (Throwable) {
        /* column may already exist */
    }
}

function souq_ce_ensure(PDO $pdo): void
{
    static $ready = false;
    if ($ready) {
        return;
    }
    $ready = true;
    $flag = __DIR__ . '/data/.ce_schema_v1';
    if (is_file($flag)) {
        return;
    }
    try {
        if (souq_ce_mysql($pdo)) {
            $pdo->exec(
                "CREATE TABLE IF NOT EXISTS product_questions (
                    id VARCHAR(64) NOT NULL,
                    store_id VARCHAR(64) NOT NULL,
                    question_no VARCHAR(32) NOT NULL,
                    product_id VARCHAR(64) NULL,
                    product_name VARCHAR(255) NULL,
                    product_name_ar VARCHAR(255) NULL,
                    product_image VARCHAR(500) NULL,
                    quantity INT NOT NULL DEFAULT 1,
                    customer_name VARCHAR(191) NOT NULL,
                    customer_name_en VARCHAR(191) NULL,
                    customer_phone VARCHAR(64) NULL,
                    customer_email VARCHAR(191) NULL,
                    question TEXT NOT NULL,
                    answer TEXT NULL,
                    status VARCHAR(32) NOT NULL DEFAULT 'pending',
                    created_at DATETIME NULL,
                    answered_at DATETIME NULL,
                    PRIMARY KEY (id),
                    KEY idx_pq_store_created (store_id, created_at),
                    KEY idx_pq_store_status (store_id, status)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
            );
        } else {
            $pdo->exec(
                "CREATE TABLE IF NOT EXISTS product_questions (
                    id TEXT PRIMARY KEY,
                    store_id TEXT NOT NULL,
                    question_no TEXT NOT NULL,
                    product_id TEXT,
                    product_name TEXT,
                    product_name_ar TEXT,
                    product_image TEXT,
                    quantity INTEGER DEFAULT 1,
                    customer_name TEXT NOT NULL,
                    customer_name_en TEXT,
                    customer_phone TEXT,
                    customer_email TEXT,
                    question TEXT NOT NULL,
                    answer TEXT,
                    status TEXT DEFAULT 'pending',
                    created_at TEXT,
                    answered_at TEXT
                )"
            );
            $pdo->exec('CREATE INDEX IF NOT EXISTS idx_pq_store_created ON product_questions(store_id, created_at)');
        }
        souq_ce_add_col($pdo, 'reviews', 'reply', '`reply` TEXT NULL', 'reply TEXT');
        souq_ce_add_col($pdo, 'reviews', 'reply_at', '`reply_at` DATETIME NULL', 'reply_at TEXT');
        souq_ce_add_col($pdo, 'reviews', 'customer_phone', '`customer_phone` VARCHAR(64) NULL', 'customer_phone TEXT');
        souq_ce_add_col($pdo, 'reviews', 'status', '`status` VARCHAR(32) NULL', 'status TEXT');
        souq_ce_add_col($pdo, 'reviews', 'review_no', '`review_no` VARCHAR(32) NULL', 'review_no TEXT');
        if (is_dir(__DIR__ . '/data')) {
            @file_put_contents($flag, '1');
        }
    } catch (Throwable) {
        /* keep serving empty on schema failure */
    }
}

function souq_ce_now(): string
{
    return date('Y-m-d H:i:s');
}

function souq_ce_clip(string $v, int $max): string
{
    $v = trim($v);
    return function_exists('mb_substr') ? (string) mb_substr($v, 0, $max) : substr($v, 0, $max);
}

function souq_ce_next_no(PDO $pdo, string $table, string $col, string $storeId): string
{
    $st = $pdo->prepare("SELECT COUNT(*) FROM {$table} WHERE store_id = ?");
    $st->execute([$storeId]);
    return '#' . str_pad((string) (((int) $st->fetchColumn()) + 1), 4, '0');
}

function souq_ce_find_product_id(PDO $pdo, string $storeId, string $name): string
{
    $name = souq_ce_clip($name, 255);
    if ($name === '') {
        return '';
    }
    $st = $pdo->prepare('SELECT id FROM products WHERE store_id = ? AND (name = ? OR name_ar = ?) LIMIT 1');
    $st->execute([$storeId, $name, $name]);
    return (string) ($st->fetchColumn() ?: '');
}

function souq_ce_product(PDO $pdo, string $storeId, string $productId): array
{
    if ($productId === '') {
        return ['name' => '', 'name_ar' => '', 'image' => ''];
    }
    $imgCol = souq_ce_has_col($pdo, 'products', 'image_url') ? 'image_url' : (souq_ce_has_col($pdo, 'products', 'image') ? 'image' : '');
    $sql = 'SELECT name, name_ar' . ($imgCol !== '' ? ", {$imgCol} AS img" : '') . ' FROM products WHERE store_id = ? AND id = ? LIMIT 1';
    $st = $pdo->prepare($sql);
    $st->execute([$storeId, $productId]);
    $row = $st->fetch(PDO::FETCH_ASSOC) ?: [];
    return [
        'name' => (string) ($row['name'] ?? ''),
        'name_ar' => (string) ($row['name_ar'] ?? ''),
        'image' => (string) ($row['img'] ?? ''),
    ];
}

function souq_ce_review_status_sql(PDO $pdo, string $want): string
{
    $has = souq_ce_has_col($pdo, 'reviews', 'status');
    if (!$has) {
        return $want === 'published' ? 'COALESCE(is_active, 0) = 1' : ($want === 'pending' ? 'COALESCE(is_active, 0) = 0' : '1 = 0');
    }
    if ($want === 'published') {
        return "(status = 'published' OR ((status IS NULL OR status = '') AND COALESCE(is_active, 0) = 1))";
    }
    if ($want === 'hidden') {
        return "status = 'hidden'";
    }
    return "(status = 'pending' OR ((status IS NULL OR status = '') AND COALESCE(is_active, 0) = 0))";
}

function souq_ce_review_status(array $row): string
{
    $status = strtolower(trim((string) ($row['status'] ?? '')));
    if (in_array($status, ['pending', 'published', 'hidden'], true)) {
        return $status;
    }
    return !empty($row['is_active']) ? 'published' : 'pending';
}

function souq_ce_format_review(PDO $pdo, array $row): array
{
    $product = souq_ce_product($pdo, (string) $row['store_id'], (string) ($row['product_id'] ?? ''));
    $created = (string) ($row['created_at'] ?? $row['date'] ?? '');
    return [
        'id' => (string) $row['id'],
        'store_id' => (string) $row['store_id'],
        'review_no' => (string) (($row['review_no'] ?? '') !== '' ? $row['review_no'] : $row['id']),
        'product_id' => (string) ($row['product_id'] ?? ''),
        'product_name' => $product['name'] !== '' ? $product['name'] : '',
        'product_name_ar' => $product['name_ar'],
        'product_image' => $product['image'] !== '' ? $product['image'] : (string) ($row['avatar'] ?? ''),
        'customer_name' => (string) ($row['name'] ?? ''),
        'customer_name_en' => (string) ($row['name_en'] ?? $row['name'] ?? ''),
        'customer_phone' => (string) ($row['customer_phone'] ?? ''),
        'city' => (string) ($row['role'] ?? ''),
        'city_en' => (string) ($row['role_en'] ?? ''),
        'rating' => (float) ($row['rating'] ?? 0),
        'comment' => (string) ($row['comment'] ?? ''),
        'comment_en' => (string) ($row['comment_en'] ?? ''),
        'reply' => (string) ($row['reply'] ?? ''),
        'reply_at' => (string) ($row['reply_at'] ?? ''),
        'status' => souq_ce_review_status($row),
        'verified' => (bool) ($row['verified'] ?? 0),
        'date' => (string) ($row['date'] ?? ''),
        'created_at' => $created,
    ];
}

function souq_ce_format_question(array $row): array
{
    return [
        'id' => (string) $row['id'],
        'store_id' => (string) $row['store_id'],
        'question_no' => (string) $row['question_no'],
        'product_id' => (string) ($row['product_id'] ?? ''),
        'product_name' => (string) ($row['product_name'] ?? ''),
        'product_name_ar' => (string) ($row['product_name_ar'] ?? ''),
        'product_image' => (string) ($row['product_image'] ?? ''),
        'quantity' => (int) ($row['quantity'] ?? 1),
        'customer_name' => (string) ($row['customer_name'] ?? ''),
        'customer_name_en' => (string) ($row['customer_name_en'] ?? ''),
        'customer_phone' => (string) ($row['customer_phone'] ?? ''),
        'customer_email' => (string) ($row['customer_email'] ?? ''),
        'question' => (string) ($row['question'] ?? ''),
        'answer' => (string) ($row['answer'] ?? ''),
        'status' => ((string) ($row['status'] ?? 'pending')) === 'answered' ? 'answered' : 'pending',
        'created_at' => (string) ($row['created_at'] ?? ''),
        'answered_at' => (string) ($row['answered_at'] ?? ''),
    ];
}

function souq_ce_json(array $payload, int $code = 200): void
{
    http_response_code($code);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
}

function souq_ce_page(): array
{
    $page = max(1, (int) ($_GET['page'] ?? 1));
    $per = min(100, max(1, (int) ($_GET['per_page'] ?? 20)));
    return [$page, $per, ($page - 1) * $per];
}
