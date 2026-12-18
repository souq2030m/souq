<?php
/**
 * Category field definitions CRUD — Hostinger twin of CategoryFieldController.
 * store_id isolated. Rich options JSON (product parity).
 */

declare(strict_types=1);

if (! function_exists('souq_ensure_category_field_definitions_table')) {
    function souq_ensure_category_field_definitions_table(PDO $pdo): void
    {
        static $done = false;
        if ($done) {
            return;
        }
        $done = true;

        try {
            $pdo->exec(
                "CREATE TABLE IF NOT EXISTS category_field_definitions (
                    id VARCHAR(64) NOT NULL PRIMARY KEY,
                    store_id VARCHAR(64) NOT NULL,
                    category_id VARCHAR(64) NULL,
                    name_en VARCHAR(191) NOT NULL,
                    name_ar VARCHAR(191) NULL,
                    field_type VARCHAR(64) NOT NULL DEFAULT 'Short Text',
                    description TEXT NULL,
                    options LONGTEXT NULL,
                    required TINYINT(1) NOT NULL DEFAULT 0,
                    extra_price DECIMAL(12,2) NOT NULL DEFAULT 0.00,
                    content_en TEXT NULL,
                    content_ar TEXT NULL,
                    conditions LONGTEXT NULL,
                    condition_join VARCHAR(8) NULL,
                    conditional_rule VARCHAR(255) NULL,
                    sort INT UNSIGNED NOT NULL DEFAULT 0,
                    active TINYINT(1) NOT NULL DEFAULT 1,
                    created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                    KEY category_field_definitions_store_category_idx (store_id, category_id)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
            );
        } catch (Throwable) {
            /* table may already exist on SQLite / limited grants */
        }

        $alters = [
            'description' => 'TEXT NULL',
            'required' => 'TINYINT(1) NOT NULL DEFAULT 0',
            'extra_price' => 'DECIMAL(12,2) NOT NULL DEFAULT 0.00',
            'content_en' => 'TEXT NULL',
            'content_ar' => 'TEXT NULL',
            'conditions' => 'LONGTEXT NULL',
            'condition_join' => 'VARCHAR(8) NULL',
            'conditional_rule' => 'VARCHAR(255) NULL',
        ];
        foreach ($alters as $col => $ddl) {
            $has = false;
            if (function_exists('souq_table_has_column')) {
                $has = souq_table_has_column($pdo, 'category_field_definitions', $col);
            }
            if ($has) {
                continue;
            }
            try {
                $pdo->exec("ALTER TABLE category_field_definitions ADD COLUMN {$col} {$ddl}");
                if (function_exists('souq_table_has_column')) {
                    souq_table_has_column($pdo, 'category_field_definitions', $col, true);
                }
            } catch (Throwable) {
                /* already present or no ALTER privilege */
            }
        }

        // Widen field_type if still VARCHAR(32) from older migration.
        try {
            if (function_exists('souq_driver_is_mysql') && souq_driver_is_mysql($pdo)) {
                $pdo->exec('ALTER TABLE category_field_definitions MODIFY COLUMN field_type VARCHAR(64) NOT NULL DEFAULT \'Short Text\'');
            }
        } catch (Throwable) {
            /* ignore */
        }
    }
}

if (! function_exists('souq_cfield_json_encode')) {
    function souq_cfield_json_encode(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }
        if (is_string($value)) {
            $trim = trim($value);
            if ($trim === '') {
                return null;
            }
            json_decode($trim);
            if (json_last_error() === JSON_ERROR_NONE) {
                return $trim;
            }
        }
        $encoded = json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

        return $encoded === false ? null : $encoded;
    }
}

if (! function_exists('souq_cfield_json_decode')) {
    function souq_cfield_json_decode(mixed $raw): mixed
    {
        if ($raw === null || $raw === '') {
            return null;
        }
        if (is_array($raw)) {
            return $raw;
        }
        if (! is_string($raw)) {
            return null;
        }
        $decoded = json_decode($raw, true);

        return json_last_error() === JSON_ERROR_NONE ? $decoded : null;
    }
}

if (! function_exists('souq_cfield_row_to_api')) {
    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    function souq_cfield_row_to_api(array $row): array
    {
        return [
            'id' => (string) ($row['id'] ?? ''),
            'store_id' => (string) ($row['store_id'] ?? ''),
            'category_id' => isset($row['category_id']) && $row['category_id'] !== ''
                ? (string) $row['category_id']
                : null,
            'name_en' => (string) ($row['name_en'] ?? ''),
            'name_ar' => isset($row['name_ar']) && $row['name_ar'] !== ''
                ? (string) $row['name_ar']
                : null,
            'field_type' => (string) ($row['field_type'] ?? 'Short Text'),
            'description' => isset($row['description']) && $row['description'] !== ''
                ? (string) $row['description']
                : null,
            'options' => souq_cfield_json_decode($row['options'] ?? null),
            'required' => (int) ($row['required'] ?? 0) === 1,
            'extra_price' => (float) ($row['extra_price'] ?? 0),
            'content_en' => isset($row['content_en']) && $row['content_en'] !== ''
                ? (string) $row['content_en']
                : null,
            'content_ar' => isset($row['content_ar']) && $row['content_ar'] !== ''
                ? (string) $row['content_ar']
                : null,
            'conditions' => souq_cfield_json_decode($row['conditions'] ?? null),
            'condition_join' => isset($row['condition_join']) && $row['condition_join'] !== ''
                ? (string) $row['condition_join']
                : 'AND',
            'conditional_rule' => isset($row['conditional_rule']) && $row['conditional_rule'] !== ''
                ? (string) $row['conditional_rule']
                : null,
            'sort' => (int) ($row['sort'] ?? 0),
            'active' => ! isset($row['active']) || (int) $row['active'] === 1,
            'created_at' => $row['created_at'] ?? null,
            'updated_at' => $row['updated_at'] ?? null,
        ];
    }
}

if (! function_exists('souq_category_field_definitions_dispatch')) {
    /**
     * @param array<string, mixed> $inputData
     */
    function souq_category_field_definitions_dispatch(
        PDO $pdo,
        string $uri,
        string $method,
        string $storeId,
        array $inputData = [],
    ): bool {
        if (! str_starts_with($uri, '/category-field-definitions')) {
            return false;
        }

        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.', 'data' => []]);

            return true;
        }

        souq_ensure_category_field_definitions_table($pdo);

        // GET list
        if ($uri === '/category-field-definitions' && $method === 'GET') {
            $sql = 'SELECT * FROM category_field_definitions WHERE store_id = ?';
            $params = [$storeId];
            $catId = isset($_GET['category_id']) ? trim((string) $_GET['category_id']) : '';
            if ($catId !== '') {
                $sql .= ' AND (category_id IS NULL OR category_id = ?)';
                $params[] = $catId;
            }
            $sql .= ' ORDER BY sort ASC, name_en ASC';
            $stmt = $pdo->prepare($sql);
            $stmt->execute($params);
            $rows = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
            echo json_encode([
                'data' => array_map('souq_cfield_row_to_api', $rows),
                'store_id' => $storeId,
            ]);

            return true;
        }

        // POST create
        if ($uri === '/category-field-definitions' && $method === 'POST') {
            $nameEn = trim((string) ($inputData['name_en'] ?? $inputData['nameEn'] ?? ''));
            if ($nameEn === '') {
                http_response_code(422);
                echo json_encode(['message' => 'name_en is required.']);

                return true;
            }
            $categoryId = $inputData['category_id'] ?? $inputData['categoryId'] ?? null;
            $categoryId = $categoryId === null || $categoryId === '' ? null : (string) $categoryId;
            if ($categoryId !== null) {
                $chk = $pdo->prepare('SELECT id FROM categories WHERE id = ? AND store_id = ? LIMIT 1');
                $chk->execute([$categoryId, $storeId]);
                if (! $chk->fetchColumn()) {
                    http_response_code(422);
                    echo json_encode(['message' => 'Category not found in this store.']);

                    return true;
                }
            }

            $id = 'cfield_' . bin2hex(random_bytes(8));
            $fieldType = trim((string) ($inputData['field_type'] ?? $inputData['fieldType'] ?? 'Short Text'));
            if ($fieldType === '') {
                $fieldType = 'Short Text';
            }
            $nameAr = $inputData['name_ar'] ?? $inputData['nameAr'] ?? null;
            $nameAr = $nameAr === null || $nameAr === '' ? null : (string) $nameAr;
            $description = $inputData['description'] ?? null;
            $description = $description === null || $description === '' ? null : (string) $description;
            $optionsJson = souq_cfield_json_encode($inputData['options'] ?? null);
            $required = ! empty($inputData['required']) ? 1 : 0;
            $extraPrice = (float) ($inputData['extra_price'] ?? $inputData['extraPrice'] ?? 0);
            $contentEn = $inputData['content_en'] ?? $inputData['contentEn'] ?? null;
            $contentEn = $contentEn === null || $contentEn === '' ? null : (string) $contentEn;
            $contentAr = $inputData['content_ar'] ?? $inputData['contentAr'] ?? null;
            $contentAr = $contentAr === null || $contentAr === '' ? null : (string) $contentAr;
            $conditionsJson = souq_cfield_json_encode($inputData['conditions'] ?? null);
            $conditionJoin = strtoupper((string) ($inputData['condition_join'] ?? $inputData['conditionJoin'] ?? 'AND'));
            if ($conditionJoin !== 'OR') {
                $conditionJoin = 'AND';
            }
            $conditionalRule = $inputData['conditional_rule'] ?? $inputData['conditionalRule'] ?? null;
            $conditionalRule = $conditionalRule === null || $conditionalRule === ''
                ? null
                : (string) $conditionalRule;
            $sort = (int) ($inputData['sort'] ?? 0);
            $active = array_key_exists('active', $inputData) ? (! empty($inputData['active']) ? 1 : 0) : 1;

            $stmt = $pdo->prepare(
                'INSERT INTO category_field_definitions
                (id, store_id, category_id, name_en, name_ar, field_type, description, options, required, extra_price, content_en, content_ar, conditions, condition_join, conditional_rule, sort, active)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            );
            $stmt->execute([
                $id,
                $storeId,
                $categoryId,
                $nameEn,
                $nameAr,
                $fieldType,
                $description,
                $optionsJson,
                $required,
                $extraPrice,
                $contentEn,
                $contentAr,
                $conditionsJson,
                $conditionJoin,
                $conditionalRule,
                $sort,
                $active,
            ]);

            $get = $pdo->prepare('SELECT * FROM category_field_definitions WHERE id = ? AND store_id = ? LIMIT 1');
            $get->execute([$id, $storeId]);
            $row = $get->fetch(PDO::FETCH_ASSOC) ?: [];
            http_response_code(201);
            echo json_encode(['data' => souq_cfield_row_to_api($row)]);

            return true;
        }

        // PATCH/PUT update · DELETE
        if (preg_match('#^/category-field-definitions/([^/]+)$#', $uri, $m)) {
            $id = $m[1];
            $get = $pdo->prepare('SELECT * FROM category_field_definitions WHERE id = ? AND store_id = ? LIMIT 1');
            $get->execute([$id, $storeId]);
            $existing = $get->fetch(PDO::FETCH_ASSOC);
            if (! $existing) {
                http_response_code(404);
                echo json_encode(['message' => 'Field definition not found.']);

                return true;
            }

            if ($method === 'DELETE') {
                $del = $pdo->prepare('DELETE FROM category_field_definitions WHERE id = ? AND store_id = ?');
                $del->execute([$id, $storeId]);
                echo json_encode(['message' => 'Field definition deleted.', 'id' => $id]);

                return true;
            }

            if (in_array($method, ['PATCH', 'PUT', 'POST'], true)) {
                $categoryId = array_key_exists('category_id', $inputData) || array_key_exists('categoryId', $inputData)
                    ? ($inputData['category_id'] ?? $inputData['categoryId'])
                    : $existing['category_id'];
                $categoryId = $categoryId === null || $categoryId === '' ? null : (string) $categoryId;
                if ($categoryId !== null) {
                    $chk = $pdo->prepare('SELECT id FROM categories WHERE id = ? AND store_id = ? LIMIT 1');
                    $chk->execute([$categoryId, $storeId]);
                    if (! $chk->fetchColumn()) {
                        http_response_code(422);
                        echo json_encode(['message' => 'Category not found in this store.']);

                        return true;
                    }
                }

                $nameEn = array_key_exists('name_en', $inputData) || array_key_exists('nameEn', $inputData)
                    ? trim((string) ($inputData['name_en'] ?? $inputData['nameEn'] ?? ''))
                    : (string) $existing['name_en'];
                if ($nameEn === '') {
                    http_response_code(422);
                    echo json_encode(['message' => 'name_en is required.']);

                    return true;
                }

                $nameAr = array_key_exists('name_ar', $inputData) || array_key_exists('nameAr', $inputData)
                    ? ($inputData['name_ar'] ?? $inputData['nameAr'])
                    : $existing['name_ar'];
                $nameAr = $nameAr === null || $nameAr === '' ? null : (string) $nameAr;

                $fieldType = array_key_exists('field_type', $inputData) || array_key_exists('fieldType', $inputData)
                    ? trim((string) ($inputData['field_type'] ?? $inputData['fieldType'] ?? 'Short Text'))
                    : (string) $existing['field_type'];
                if ($fieldType === '') {
                    $fieldType = 'Short Text';
                }

                $description = array_key_exists('description', $inputData)
                    ? $inputData['description']
                    : ($existing['description'] ?? null);
                $description = $description === null || $description === '' ? null : (string) $description;

                $optionsJson = array_key_exists('options', $inputData)
                    ? souq_cfield_json_encode($inputData['options'])
                    : ($existing['options'] ?? null);

                $required = array_key_exists('required', $inputData)
                    ? (! empty($inputData['required']) ? 1 : 0)
                    : (int) ($existing['required'] ?? 0);

                $extraPrice = array_key_exists('extra_price', $inputData) || array_key_exists('extraPrice', $inputData)
                    ? (float) ($inputData['extra_price'] ?? $inputData['extraPrice'] ?? 0)
                    : (float) ($existing['extra_price'] ?? 0);

                $contentEn = array_key_exists('content_en', $inputData) || array_key_exists('contentEn', $inputData)
                    ? ($inputData['content_en'] ?? $inputData['contentEn'])
                    : ($existing['content_en'] ?? null);
                $contentEn = $contentEn === null || $contentEn === '' ? null : (string) $contentEn;

                $contentAr = array_key_exists('content_ar', $inputData) || array_key_exists('contentAr', $inputData)
                    ? ($inputData['content_ar'] ?? $inputData['contentAr'])
                    : ($existing['content_ar'] ?? null);
                $contentAr = $contentAr === null || $contentAr === '' ? null : (string) $contentAr;

                $conditionsJson = array_key_exists('conditions', $inputData)
                    ? souq_cfield_json_encode($inputData['conditions'])
                    : ($existing['conditions'] ?? null);

                $conditionJoin = array_key_exists('condition_join', $inputData) || array_key_exists('conditionJoin', $inputData)
                    ? strtoupper((string) ($inputData['condition_join'] ?? $inputData['conditionJoin'] ?? 'AND'))
                    : (string) ($existing['condition_join'] ?? 'AND');
                if ($conditionJoin !== 'OR') {
                    $conditionJoin = 'AND';
                }

                $conditionalRule = array_key_exists('conditional_rule', $inputData) || array_key_exists('conditionalRule', $inputData)
                    ? ($inputData['conditional_rule'] ?? $inputData['conditionalRule'])
                    : ($existing['conditional_rule'] ?? null);
                $conditionalRule = $conditionalRule === null || $conditionalRule === ''
                    ? null
                    : (string) $conditionalRule;

                $sort = array_key_exists('sort', $inputData)
                    ? (int) $inputData['sort']
                    : (int) ($existing['sort'] ?? 0);
                $active = array_key_exists('active', $inputData)
                    ? (! empty($inputData['active']) ? 1 : 0)
                    : (int) ($existing['active'] ?? 1);

                $upd = $pdo->prepare(
                    'UPDATE category_field_definitions SET
                        category_id = ?, name_en = ?, name_ar = ?, field_type = ?, description = ?,
                        options = ?, required = ?, extra_price = ?, content_en = ?, content_ar = ?,
                        conditions = ?, condition_join = ?, conditional_rule = ?, sort = ?, active = ?,
                        updated_at = CURRENT_TIMESTAMP
                     WHERE id = ? AND store_id = ?'
                );
                $upd->execute([
                    $categoryId,
                    $nameEn,
                    $nameAr,
                    $fieldType,
                    $description,
                    $optionsJson,
                    $required,
                    $extraPrice,
                    $contentEn,
                    $contentAr,
                    $conditionsJson,
                    $conditionJoin,
                    $conditionalRule,
                    $sort,
                    $active,
                    $id,
                    $storeId,
                ]);

                $get->execute([$id, $storeId]);
                $row = $get->fetch(PDO::FETCH_ASSOC) ?: [];
                echo json_encode(['data' => souq_cfield_row_to_api($row)]);

                return true;
            }
        }

        return false;
    }
}
