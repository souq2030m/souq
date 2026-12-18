<?php
/**
 * Inventory warehouses — store_id isolated. Zero mock rows.
 */
declare(strict_types=1);

function souq_ensure_warehouses_table(PDO $pdo): void
{
    try {
        if (function_exists('souq_pdo_is_mysql') && souq_pdo_is_mysql($pdo)) {
            $pdo->exec(
                "CREATE TABLE IF NOT EXISTS warehouses (
                    id VARCHAR(64) NOT NULL PRIMARY KEY,
                    store_id VARCHAR(64) NOT NULL,
                    name VARCHAR(191) NOT NULL,
                    name_ar VARCHAR(191) NULL,
                    code VARCHAR(64) NULL,
                    warehouse_type VARCHAR(64) NULL DEFAULT 'main',
                    country VARCHAR(64) NULL DEFAULT 'SA',
                    city VARCHAR(128) NULL,
                    address TEXT NULL,
                    postal_code VARCHAR(32) NULL,
                    contact_name VARCHAR(191) NULL,
                    phone VARCHAR(64) NULL,
                    email VARCHAR(191) NULL,
                    manager_name VARCHAR(191) NULL,
                    storage_capacity INT NULL DEFAULT 0,
                    notes TEXT NULL,
                    status VARCHAR(32) NOT NULL DEFAULT 'active',
                    created_at DATETIME NULL,
                    updated_at DATETIME NULL,
                    KEY idx_warehouses_store (store_id),
                    KEY idx_warehouses_store_status (store_id, status)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
            );
            return;
        }
        $pdo->exec(
            "CREATE TABLE IF NOT EXISTS warehouses (
                id TEXT PRIMARY KEY,
                store_id TEXT NOT NULL,
                name TEXT NOT NULL,
                name_ar TEXT,
                code TEXT,
                warehouse_type TEXT DEFAULT 'main',
                country TEXT DEFAULT 'SA',
                city TEXT,
                address TEXT,
                postal_code TEXT,
                contact_name TEXT,
                phone TEXT,
                email TEXT,
                manager_name TEXT,
                storage_capacity INTEGER DEFAULT 0,
                notes TEXT,
                status TEXT DEFAULT 'active',
                created_at TEXT,
                updated_at TEXT
            )"
        );
        $pdo->exec('CREATE INDEX IF NOT EXISTS idx_warehouses_store ON warehouses(store_id)');
    } catch (Throwable) {
        /* ignore */
    }
}

function souq_ensure_stock_movements_table(PDO $pdo): void
{
    try {
        if (function_exists('souq_pdo_is_mysql') && souq_pdo_is_mysql($pdo)) {
            $pdo->exec(
                "CREATE TABLE IF NOT EXISTS stock_movements (
                    id VARCHAR(64) NOT NULL PRIMARY KEY,
                    store_id VARCHAR(64) NOT NULL,
                    product_id VARCHAR(64) NULL,
                    product_name VARCHAR(255) NULL,
                    product_sku VARCHAR(128) NULL,
                    movement_type VARCHAR(64) NOT NULL,
                    quantity_changed INT NOT NULL DEFAULT 0,
                    quantity_before INT NOT NULL DEFAULT 0,
                    quantity_after INT NOT NULL DEFAULT 0,
                    warehouse_id VARCHAR(64) NULL,
                    warehouse_name VARCHAR(191) NULL,
                    reference VARCHAR(191) NULL,
                    performed_by VARCHAR(191) NULL,
                    notes TEXT NULL,
                    created_at DATETIME NULL,
                    KEY idx_stock_mov_store (store_id),
                    KEY idx_stock_mov_store_created (store_id, created_at),
                    KEY idx_stock_mov_product (store_id, product_id)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
            );
            return;
        }
        $pdo->exec(
            "CREATE TABLE IF NOT EXISTS stock_movements (
                id TEXT PRIMARY KEY,
                store_id TEXT NOT NULL,
                product_id TEXT,
                product_name TEXT,
                product_sku TEXT,
                movement_type TEXT NOT NULL,
                quantity_changed INTEGER DEFAULT 0,
                quantity_before INTEGER DEFAULT 0,
                quantity_after INTEGER DEFAULT 0,
                warehouse_id TEXT,
                warehouse_name TEXT,
                reference TEXT,
                performed_by TEXT,
                notes TEXT,
                created_at TEXT
            )"
        );
        $pdo->exec('CREATE INDEX IF NOT EXISTS idx_stock_mov_store ON stock_movements(store_id)');
    } catch (Throwable) {
        /* ignore */
    }
}

function souq_ensure_stock_transfers_table(PDO $pdo): void
{
    try {
        if (function_exists('souq_pdo_is_mysql') && souq_pdo_is_mysql($pdo)) {
            $pdo->exec(
                "CREATE TABLE IF NOT EXISTS stock_transfers (
                    id VARCHAR(64) NOT NULL PRIMARY KEY,
                    store_id VARCHAR(64) NOT NULL,
                    source_warehouse_id VARCHAR(64) NOT NULL,
                    source_warehouse_name VARCHAR(191) NULL,
                    dest_warehouse_id VARCHAR(64) NOT NULL,
                    dest_warehouse_name VARCHAR(191) NULL,
                    products_json MEDIUMTEXT NULL,
                    products_count INT NOT NULL DEFAULT 0,
                    total_quantity INT NOT NULL DEFAULT 0,
                    requested_by VARCHAR(191) NULL,
                    status VARCHAR(32) NOT NULL DEFAULT 'draft',
                    notes TEXT NULL,
                    expected_arrival DATE NULL,
                    transfer_date DATETIME NULL,
                    created_at DATETIME NULL,
                    updated_at DATETIME NULL,
                    KEY idx_st_store (store_id),
                    KEY idx_st_store_status (store_id, status),
                    KEY idx_st_store_created (store_id, created_at)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
            );
            return;
        }
        $pdo->exec(
            "CREATE TABLE IF NOT EXISTS stock_transfers (
                id TEXT PRIMARY KEY,
                store_id TEXT NOT NULL,
                source_warehouse_id TEXT NOT NULL,
                source_warehouse_name TEXT,
                dest_warehouse_id TEXT NOT NULL,
                dest_warehouse_name TEXT,
                products_json TEXT,
                products_count INTEGER DEFAULT 0,
                total_quantity INTEGER DEFAULT 0,
                requested_by TEXT,
                status TEXT DEFAULT 'draft',
                notes TEXT,
                expected_arrival TEXT,
                transfer_date TEXT,
                created_at TEXT,
                updated_at TEXT
            )"
        );
        $pdo->exec('CREATE INDEX IF NOT EXISTS idx_st_store ON stock_transfers(store_id)');
    } catch (Throwable) {
        /* ignore */
    }
}

function souq_ensure_inventory_adjustments_table(PDO $pdo): void
{
    try {
        if (function_exists('souq_pdo_is_mysql') && souq_pdo_is_mysql($pdo)) {
            $pdo->exec(
                "CREATE TABLE IF NOT EXISTS inventory_adjustments (
                    id VARCHAR(64) NOT NULL PRIMARY KEY,
                    store_id VARCHAR(64) NOT NULL,
                    product_id VARCHAR(64) NULL,
                    product_name VARCHAR(255) NULL,
                    product_sku VARCHAR(128) NULL,
                    warehouse_id VARCHAR(64) NULL,
                    warehouse_name VARCHAR(191) NULL,
                    previous_qty INT NOT NULL DEFAULT 0,
                    adjustment_amount INT NOT NULL DEFAULT 0,
                    new_qty INT NOT NULL DEFAULT 0,
                    adjustment_type VARCHAR(64) NOT NULL DEFAULT 'manual',
                    reason VARCHAR(255) NULL,
                    notes TEXT NULL,
                    document_url VARCHAR(512) NULL,
                    performed_by VARCHAR(191) NULL,
                    status VARCHAR(32) NOT NULL DEFAULT 'draft',
                    created_at DATETIME NULL,
                    updated_at DATETIME NULL,
                    KEY idx_ia_store (store_id),
                    KEY idx_ia_store_status (store_id, status),
                    KEY idx_ia_store_created (store_id, created_at)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
            );
            return;
        }
        $pdo->exec(
            "CREATE TABLE IF NOT EXISTS inventory_adjustments (
                id TEXT PRIMARY KEY,
                store_id TEXT NOT NULL,
                product_id TEXT,
                product_name TEXT,
                product_sku TEXT,
                warehouse_id TEXT,
                warehouse_name TEXT,
                previous_qty INTEGER DEFAULT 0,
                adjustment_amount INTEGER DEFAULT 0,
                new_qty INTEGER DEFAULT 0,
                adjustment_type TEXT DEFAULT 'manual',
                reason TEXT,
                notes TEXT,
                document_url TEXT,
                performed_by TEXT,
                status TEXT DEFAULT 'draft',
                created_at TEXT,
                updated_at TEXT
            )"
        );
        $pdo->exec('CREATE INDEX IF NOT EXISTS idx_ia_store ON inventory_adjustments(store_id)');
    } catch (Throwable) {
        /* ignore */
    }
}

function souq_ensure_inventory_settings_table(PDO $pdo): void
{
    try {
        if (function_exists('souq_pdo_is_mysql') && souq_pdo_is_mysql($pdo)) {
            $pdo->exec(
                "CREATE TABLE IF NOT EXISTS inventory_settings (
                    store_id VARCHAR(64) NOT NULL PRIMARY KEY,
                    settings_json MEDIUMTEXT NULL,
                    updated_at DATETIME NULL
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
            );
            return;
        }
        $pdo->exec(
            "CREATE TABLE IF NOT EXISTS inventory_settings (
                store_id TEXT PRIMARY KEY,
                settings_json TEXT,
                updated_at TEXT
            )"
        );
    } catch (Throwable) {
        /* ignore */
    }
}

function souq_inventory_settings_defaults(): array
{
    return [
        'enable_inventory_tracking' => true,
        'enable_multi_warehouse' => true,
        'default_warehouse_id' => '',
        'allow_negative_stock' => false,
        'auto_deduct_on_order_confirm' => true,
        'restore_stock_on_cancel' => true,
        'enable_stock_reservation' => false,
        'reserve_during_checkout' => false,
        'reservation_duration_minutes' => 30,
        'release_reserved_on_cancel' => true,
        'auto_release_expired_reservations' => true,
        'enable_low_stock_alerts' => true,
        'default_min_stock_level' => 5,
        'enable_out_of_stock_alerts' => true,
        'email_notifications' => false,
        'dashboard_notifications' => true,
        'notification_recipients' => '',
        'enable_transfers_between_warehouses' => true,
        'require_approval_for_transfers' => false,
        'enable_warehouse_manager_assignment' => true,
        'enable_storage_capacity_tracking' => true,
        'default_warehouse_for_products' => '',
        'allow_manual_adjustments' => true,
        'require_adjustment_reason' => true,
        'require_approval_for_adjustments' => false,
        'record_movement_history' => true,
        'enable_barcode_scanning' => false,
        'enable_bulk_quantity_updates' => true,
        'show_stock_to_customers' => false,
        'display_low_stock_notifications' => true,
        'hide_out_of_stock_products' => false,
        'allow_preorders_oos' => false,
        'enable_notify_when_available' => true,
    ];
}

function souq_stock_transfer_normalize(array $row): array
{
    $products = [];
    $raw = $row['products_json'] ?? null;
    if (is_string($raw) && $raw !== '') {
        $decoded = json_decode($raw, true);
        if (is_array($decoded)) {
            $products = $decoded;
        }
    } elseif (is_array($raw)) {
        $products = $raw;
    }
    return [
        'id' => (string)($row['id'] ?? ''),
        'store_id' => (string)($row['store_id'] ?? ''),
        'source_warehouse_id' => (string)($row['source_warehouse_id'] ?? ''),
        'source_warehouse_name' => $row['source_warehouse_name'] !== null && $row['source_warehouse_name'] !== '' ? (string)$row['source_warehouse_name'] : null,
        'dest_warehouse_id' => (string)($row['dest_warehouse_id'] ?? ''),
        'dest_warehouse_name' => $row['dest_warehouse_name'] !== null && $row['dest_warehouse_name'] !== '' ? (string)$row['dest_warehouse_name'] : null,
        'products' => $products,
        'products_count' => (int)($row['products_count'] ?? count($products)),
        'total_quantity' => (int)($row['total_quantity'] ?? 0),
        'requested_by' => $row['requested_by'] !== null && $row['requested_by'] !== '' ? (string)$row['requested_by'] : null,
        'status' => strtolower((string)($row['status'] ?? 'draft')),
        'notes' => $row['notes'] !== null && $row['notes'] !== '' ? (string)$row['notes'] : null,
        'expected_arrival' => $row['expected_arrival'] ?? null,
        'transfer_date' => $row['transfer_date'] ?? null,
        'created_at' => $row['created_at'] ?? null,
        'updated_at' => $row['updated_at'] ?? null,
    ];
}

function souq_inventory_adjustment_normalize(array $row): array
{
    return [
        'id' => (string)($row['id'] ?? ''),
        'store_id' => (string)($row['store_id'] ?? ''),
        'product_id' => $row['product_id'] !== null && $row['product_id'] !== '' ? (string)$row['product_id'] : null,
        'product_name' => $row['product_name'] !== null && $row['product_name'] !== '' ? (string)$row['product_name'] : null,
        'product_sku' => $row['product_sku'] !== null && $row['product_sku'] !== '' ? (string)$row['product_sku'] : null,
        'warehouse_id' => $row['warehouse_id'] !== null && $row['warehouse_id'] !== '' ? (string)$row['warehouse_id'] : null,
        'warehouse_name' => $row['warehouse_name'] !== null && $row['warehouse_name'] !== '' ? (string)$row['warehouse_name'] : null,
        'previous_qty' => (int)($row['previous_qty'] ?? 0),
        'adjustment_amount' => (int)($row['adjustment_amount'] ?? 0),
        'new_qty' => (int)($row['new_qty'] ?? 0),
        'adjustment_type' => (string)($row['adjustment_type'] ?? 'manual'),
        'reason' => $row['reason'] !== null && $row['reason'] !== '' ? (string)$row['reason'] : null,
        'notes' => $row['notes'] !== null && $row['notes'] !== '' ? (string)$row['notes'] : null,
        'document_url' => $row['document_url'] !== null && $row['document_url'] !== '' ? (string)$row['document_url'] : null,
        'performed_by' => $row['performed_by'] !== null && $row['performed_by'] !== '' ? (string)$row['performed_by'] : null,
        'status' => strtolower((string)($row['status'] ?? 'draft')),
        'created_at' => $row['created_at'] ?? null,
        'updated_at' => $row['updated_at'] ?? null,
    ];
}

function souq_inventory_log_movement(PDO $pdo, string $storeId, array $payload): void
{
    souq_ensure_stock_movements_table($pdo);
    $id = 'mov-' . bin2hex(random_bytes(8));
    $now = date('Y-m-d H:i:s');
    $before = (int)($payload['quantity_before'] ?? 0);
    $after = (int)($payload['quantity_after'] ?? $before);
    $changed = array_key_exists('quantity_changed', $payload)
        ? (int)$payload['quantity_changed']
        : ($after - $before);
    try {
        $pdo->prepare(
            'INSERT INTO stock_movements (
                id, store_id, product_id, product_name, product_sku, movement_type,
                quantity_changed, quantity_before, quantity_after, warehouse_id, warehouse_name,
                reference, performed_by, notes, created_at
            ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
        )->execute([
            $id,
            $storeId,
            trim((string)($payload['product_id'] ?? '')) ?: null,
            trim((string)($payload['product_name'] ?? '')) ?: null,
            trim((string)($payload['product_sku'] ?? '')) ?: null,
            (string)($payload['movement_type'] ?? 'adjustment'),
            $changed,
            $before,
            $after,
            trim((string)($payload['warehouse_id'] ?? '')) ?: null,
            trim((string)($payload['warehouse_name'] ?? '')) ?: null,
            trim((string)($payload['reference'] ?? '')) ?: null,
            trim((string)($payload['performed_by'] ?? '')) ?: null,
            trim((string)($payload['notes'] ?? '')) ?: null,
            $now,
        ]);
    } catch (Throwable) {
        /* movement log best-effort */
    }
}

function souq_stock_movement_normalize(array $row): array
{
    return [
        'id' => (string)($row['id'] ?? ''),
        'store_id' => (string)($row['store_id'] ?? ''),
        'product_id' => $row['product_id'] !== null && $row['product_id'] !== '' ? (string)$row['product_id'] : null,
        'product_name' => $row['product_name'] !== null && $row['product_name'] !== '' ? (string)$row['product_name'] : null,
        'product_sku' => $row['product_sku'] !== null && $row['product_sku'] !== '' ? (string)$row['product_sku'] : null,
        'movement_type' => (string)($row['movement_type'] ?? ''),
        'quantity_changed' => (int)($row['quantity_changed'] ?? 0),
        'quantity_before' => (int)($row['quantity_before'] ?? 0),
        'quantity_after' => (int)($row['quantity_after'] ?? 0),
        'warehouse_id' => $row['warehouse_id'] !== null && $row['warehouse_id'] !== '' ? (string)$row['warehouse_id'] : null,
        'warehouse_name' => $row['warehouse_name'] !== null && $row['warehouse_name'] !== '' ? (string)$row['warehouse_name'] : null,
        'reference' => $row['reference'] !== null && $row['reference'] !== '' ? (string)$row['reference'] : null,
        'performed_by' => $row['performed_by'] !== null && $row['performed_by'] !== '' ? (string)$row['performed_by'] : null,
        'notes' => $row['notes'] !== null && $row['notes'] !== '' ? (string)$row['notes'] : null,
        'created_at' => $row['created_at'] ?? null,
    ];
}

function souq_warehouse_row_normalize(array $row): array
{
    return [
        'id' => (string)($row['id'] ?? ''),
        'store_id' => (string)($row['store_id'] ?? ''),
        'name' => (string)($row['name'] ?? ''),
        'name_ar' => $row['name_ar'] !== null && $row['name_ar'] !== '' ? (string)$row['name_ar'] : null,
        'code' => $row['code'] !== null && $row['code'] !== '' ? (string)$row['code'] : null,
        'warehouse_type' => (string)($row['warehouse_type'] ?? 'main'),
        'country' => (string)($row['country'] ?? 'SA'),
        'city' => $row['city'] !== null && $row['city'] !== '' ? (string)$row['city'] : null,
        'address' => $row['address'] !== null && $row['address'] !== '' ? (string)$row['address'] : null,
        'postal_code' => $row['postal_code'] !== null && $row['postal_code'] !== '' ? (string)$row['postal_code'] : null,
        'contact_name' => $row['contact_name'] !== null && $row['contact_name'] !== '' ? (string)$row['contact_name'] : null,
        'phone' => $row['phone'] !== null && $row['phone'] !== '' ? (string)$row['phone'] : null,
        'email' => $row['email'] !== null && $row['email'] !== '' ? (string)$row['email'] : null,
        'manager_name' => $row['manager_name'] !== null && $row['manager_name'] !== '' ? (string)$row['manager_name'] : null,
        'storage_capacity' => (int)($row['storage_capacity'] ?? 0),
        'notes' => $row['notes'] !== null && $row['notes'] !== '' ? (string)$row['notes'] : null,
        'status' => strtolower((string)($row['status'] ?? 'active')),
        'products_count' => 0,
        'stock_quantity' => 0,
        'created_at' => $row['created_at'] ?? null,
        'updated_at' => $row['updated_at'] ?? null,
    ];
}

/**
 * @return bool true if request handled
 */
function souq_inventory_ops_dispatch(PDO $pdo, string $uri, string $method, string $storeId, array $input): bool
{
    $isMovements = $uri === '/stock-movements';
    $isMovementOne = (bool) preg_match('#^/stock-movements/([^/]+)$#', $uri, $mMov);
    $isTransfers = $uri === '/stock-transfers';
    $isTransferOne = (bool) preg_match('#^/stock-transfers/([^/]+)$#', $uri, $mTr);
    $isAdjustments = $uri === '/inventory-adjustments';
    $isAdjustmentOne = (bool) preg_match('#^/inventory-adjustments/([^/]+)$#', $uri, $mAdj);
    $isInvSettings = $uri === '/inventory-settings';
    $isList = $uri === '/warehouses';
    $isOne = (bool) preg_match('#^/warehouses/([^/]+)$#', $uri, $m);
    if (!$isList && !$isOne && !$isMovements && !$isMovementOne && !$isTransfers && !$isTransferOne && !$isAdjustments && !$isAdjustmentOne && !$isInvSettings) {
        return false;
    }

    if ($storeId === '') {
        http_response_code(422);
        echo json_encode(['message' => 'store_id is required.']);
        return true;
    }

    // ── Stock transfers (C6) ──
    if ($isTransfers || $isTransferOne) {
        souq_ensure_stock_transfers_table($pdo);
        $allowedStatuses = ['draft', 'pending_approval', 'approved', 'in_transit', 'completed', 'cancelled'];

        if ($isTransfers && $method === 'GET') {
            $q = 'SELECT * FROM stock_transfers WHERE store_id = ?';
            $params = [$storeId];
            $status = strtolower(trim((string)($_GET['status'] ?? '')));
            if ($status !== '' && $status !== 'all') {
                $q .= ' AND status = ?';
                $params[] = $status;
            }
            $src = trim((string)($_GET['source_warehouse_id'] ?? ''));
            if ($src !== '') {
                $q .= ' AND source_warehouse_id = ?';
                $params[] = $src;
            }
            $dst = trim((string)($_GET['dest_warehouse_id'] ?? ''));
            if ($dst !== '') {
                $q .= ' AND dest_warehouse_id = ?';
                $params[] = $dst;
            }
            $from = trim((string)($_GET['from'] ?? $_GET['date_from'] ?? ''));
            if ($from !== '') {
                $q .= ' AND COALESCE(transfer_date, created_at) >= ?';
                $params[] = $from . (strlen($from) <= 10 ? ' 00:00:00' : '');
            }
            $to = trim((string)($_GET['to'] ?? $_GET['date_to'] ?? ''));
            if ($to !== '') {
                $q .= ' AND COALESCE(transfer_date, created_at) <= ?';
                $params[] = $to . (strlen($to) <= 10 ? ' 23:59:59' : '');
            }
            $q .= ' ORDER BY created_at DESC LIMIT 500';
            try {
                $st = $pdo->prepare($q);
                $st->execute($params);
                $rows = $st->fetchAll(PDO::FETCH_ASSOC) ?: [];
            } catch (Throwable) {
                http_response_code(500);
                echo json_encode(['message' => 'Failed to load stock transfers.', 'store_id' => $storeId]);
                return true;
            }
            $data = array_map('souq_stock_transfer_normalize', $rows);
            $pending = 0;
            $inProgress = 0;
            $completed = 0;
            foreach ($data as $row) {
                $s = (string)$row['status'];
                if (in_array($s, ['pending_approval', 'draft'], true)) {
                    $pending++;
                } elseif (in_array($s, ['approved', 'in_transit'], true)) {
                    $inProgress++;
                } elseif ($s === 'completed') {
                    $completed++;
                }
            }
            echo json_encode([
                'data' => $data,
                'store_id' => $storeId,
                'meta' => [
                    'total' => count($data),
                    'pending_approval' => $pending,
                    'in_progress' => $inProgress,
                    'completed' => $completed,
                ],
            ], JSON_UNESCAPED_UNICODE);
            return true;
        }

        if ($isTransfers && $method === 'POST') {
            $sourceId = trim((string)($input['source_warehouse_id'] ?? ''));
            $destId = trim((string)($input['dest_warehouse_id'] ?? ''));
            if ($sourceId === '' || $destId === '') {
                http_response_code(422);
                echo json_encode(['message' => 'source_warehouse_id and dest_warehouse_id are required.', 'store_id' => $storeId]);
                return true;
            }
            if ($sourceId === $destId) {
                http_response_code(422);
                echo json_encode(['message' => 'Source and destination warehouses must differ.', 'store_id' => $storeId]);
                return true;
            }
            $productsIn = $input['products'] ?? [];
            if (!is_array($productsIn)) {
                $productsIn = [];
            }
            $cleanProducts = [];
            $totalQty = 0;
            foreach ($productsIn as $p) {
                if (!is_array($p)) {
                    continue;
                }
                $qty = (int)($p['quantity'] ?? $p['qty'] ?? 0);
                if ($qty <= 0) {
                    continue;
                }
                $cleanProducts[] = [
                    'product_id' => trim((string)($p['product_id'] ?? '')),
                    'product_name' => trim((string)($p['product_name'] ?? $p['name'] ?? '')),
                    'product_sku' => trim((string)($p['product_sku'] ?? $p['sku'] ?? '')),
                    'available_qty' => (int)($p['available_qty'] ?? $p['available'] ?? 0),
                    'quantity' => $qty,
                ];
                $totalQty += $qty;
            }
            if ($cleanProducts === []) {
                http_response_code(422);
                echo json_encode(['message' => 'At least one product with quantity > 0 is required.', 'store_id' => $storeId]);
                return true;
            }
            $status = strtolower(trim((string)($input['status'] ?? 'draft')));
            if (!in_array($status, $allowedStatuses, true)) {
                $status = 'draft';
            }
            if (!empty($input['submit'])) {
                $status = 'pending_approval';
            }
            $id = trim((string)($input['id'] ?? ''));
            if ($id === '') {
                $id = 'tr-' . bin2hex(random_bytes(8));
            }
            $now = date('Y-m-d H:i:s');
            $transferDate = trim((string)($input['transfer_date'] ?? '')) ?: $now;
            $expected = trim((string)($input['expected_arrival'] ?? '')) ?: null;
            try {
                $pdo->prepare(
                    'INSERT INTO stock_transfers (
                        id, store_id, source_warehouse_id, source_warehouse_name, dest_warehouse_id, dest_warehouse_name,
                        products_json, products_count, total_quantity, requested_by, status, notes,
                        expected_arrival, transfer_date, created_at, updated_at
                    ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
                )->execute([
                    $id,
                    $storeId,
                    $sourceId,
                    trim((string)($input['source_warehouse_name'] ?? '')) ?: null,
                    $destId,
                    trim((string)($input['dest_warehouse_name'] ?? '')) ?: null,
                    json_encode($cleanProducts, JSON_UNESCAPED_UNICODE),
                    count($cleanProducts),
                    $totalQty,
                    trim((string)($input['requested_by'] ?? 'merchant')) ?: 'merchant',
                    $status,
                    trim((string)($input['notes'] ?? '')) ?: null,
                    $expected,
                    $transferDate,
                    $now,
                    $now,
                ]);
            } catch (Throwable) {
                http_response_code(500);
                echo json_encode(['message' => 'Failed to create stock transfer.', 'store_id' => $storeId]);
                return true;
            }
            http_response_code(201);
            echo json_encode([
                'data' => souq_stock_transfer_normalize([
                    'id' => $id,
                    'store_id' => $storeId,
                    'source_warehouse_id' => $sourceId,
                    'source_warehouse_name' => $input['source_warehouse_name'] ?? null,
                    'dest_warehouse_id' => $destId,
                    'dest_warehouse_name' => $input['dest_warehouse_name'] ?? null,
                    'products_json' => json_encode($cleanProducts, JSON_UNESCAPED_UNICODE),
                    'products_count' => count($cleanProducts),
                    'total_quantity' => $totalQty,
                    'requested_by' => $input['requested_by'] ?? 'merchant',
                    'status' => $status,
                    'notes' => $input['notes'] ?? null,
                    'expected_arrival' => $expected,
                    'transfer_date' => $transferDate,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]),
                'store_id' => $storeId,
            ], JSON_UNESCAPED_UNICODE);
            return true;
        }

        if ($isTransferOne && $method === 'GET') {
            $id = $mTr[1];
            try {
                $st = $pdo->prepare('SELECT * FROM stock_transfers WHERE id = ? AND store_id = ? LIMIT 1');
                $st->execute([$id, $storeId]);
                $row = $st->fetch(PDO::FETCH_ASSOC);
            } catch (Throwable) {
                $row = false;
            }
            if (!$row) {
                http_response_code(404);
                echo json_encode(['message' => 'Transfer not found.', 'store_id' => $storeId]);
                return true;
            }
            echo json_encode(['data' => souq_stock_transfer_normalize($row), 'store_id' => $storeId], JSON_UNESCAPED_UNICODE);
            return true;
        }

        if ($isTransferOne && in_array($method, ['PATCH', 'PUT', 'POST'], true)) {
            $id = $mTr[1];
            try {
                $st = $pdo->prepare('SELECT * FROM stock_transfers WHERE id = ? AND store_id = ? LIMIT 1');
                $st->execute([$id, $storeId]);
                $existing = $st->fetch(PDO::FETCH_ASSOC);
            } catch (Throwable) {
                $existing = false;
            }
            if (!$existing) {
                http_response_code(404);
                echo json_encode(['message' => 'Transfer not found.', 'store_id' => $storeId]);
                return true;
            }
            $action = strtolower(trim((string)($input['action'] ?? '')));
            $statusMap = [
                'submit' => 'pending_approval',
                'approve' => 'approved',
                'start' => 'in_transit',
                'confirm' => 'completed',
                'complete' => 'completed',
                'cancel' => 'cancelled',
            ];
            $newStatus = null;
            if ($action !== '' && isset($statusMap[$action])) {
                $newStatus = $statusMap[$action];
            } elseif (array_key_exists('status', $input)) {
                $candidate = strtolower(trim((string)$input['status']));
                if (in_array($candidate, $allowedStatuses, true)) {
                    $newStatus = $candidate;
                }
            }
            $sets = [];
            $params = [];
            if ($newStatus !== null) {
                $sets[] = 'status = ?';
                $params[] = $newStatus;
            }
            $curStatus = strtolower((string)($existing['status'] ?? 'draft'));
            $editableMeta = in_array($curStatus, ['draft', 'pending_approval'], true);
            if ($editableMeta) {
                $srcId = array_key_exists('source_warehouse_id', $input)
                    ? trim((string)$input['source_warehouse_id'])
                    : '';
                $dstId = array_key_exists('dest_warehouse_id', $input)
                    ? trim((string)$input['dest_warehouse_id'])
                    : '';
                if ($srcId !== '' && $dstId !== '' && $srcId === $dstId) {
                    http_response_code(422);
                    echo json_encode(['message' => 'Source and destination warehouses must differ.', 'store_id' => $storeId]);
                    return true;
                }
                if ($srcId !== '') {
                    $sets[] = 'source_warehouse_id = ?';
                    $params[] = $srcId;
                }
                if ($dstId !== '') {
                    $sets[] = 'dest_warehouse_id = ?';
                    $params[] = $dstId;
                }
            }
            foreach (['notes', 'expected_arrival', 'requested_by', 'source_warehouse_name', 'dest_warehouse_name'] as $field) {
                if (!array_key_exists($field, $input)) {
                    continue;
                }
                $sets[] = $field . ' = ?';
                $trim = trim((string)$input[$field]);
                $params[] = $trim === '' ? null : $trim;
            }
            if (array_key_exists('products', $input) && is_array($input['products'])) {
                $cleanProducts = [];
                $totalQty = 0;
                foreach ($input['products'] as $p) {
                    if (!is_array($p)) {
                        continue;
                    }
                    $qty = (int)($p['quantity'] ?? $p['qty'] ?? 0);
                    if ($qty <= 0) {
                        continue;
                    }
                    $cleanProducts[] = [
                        'product_id' => trim((string)($p['product_id'] ?? '')),
                        'product_name' => trim((string)($p['product_name'] ?? $p['name'] ?? '')),
                        'product_sku' => trim((string)($p['product_sku'] ?? $p['sku'] ?? '')),
                        'available_qty' => (int)($p['available_qty'] ?? $p['available'] ?? 0),
                        'quantity' => $qty,
                    ];
                    $totalQty += $qty;
                }
                $sets[] = 'products_json = ?';
                $params[] = json_encode($cleanProducts, JSON_UNESCAPED_UNICODE);
                $sets[] = 'products_count = ?';
                $params[] = count($cleanProducts);
                $sets[] = 'total_quantity = ?';
                $params[] = $totalQty;
            }
            if ($sets === []) {
                echo json_encode(['data' => souq_stock_transfer_normalize($existing), 'store_id' => $storeId], JSON_UNESCAPED_UNICODE);
                return true;
            }
            $sets[] = 'updated_at = ?';
            $params[] = date('Y-m-d H:i:s');
            $params[] = $id;
            $params[] = $storeId;
            try {
                $pdo->prepare('UPDATE stock_transfers SET ' . implode(', ', $sets) . ' WHERE id = ? AND store_id = ?')->execute($params);
                $st = $pdo->prepare('SELECT * FROM stock_transfers WHERE id = ? AND store_id = ? LIMIT 1');
                $st->execute([$id, $storeId]);
                $row = $st->fetch(PDO::FETCH_ASSOC);
            } catch (Throwable) {
                http_response_code(500);
                echo json_encode(['message' => 'Failed to update stock transfer.', 'store_id' => $storeId]);
                return true;
            }
            $normalized = souq_stock_transfer_normalize($row ?: $existing);
            // On complete: log paired transfer movements (qty move A→B; product total unchanged)
            if ($newStatus === 'completed' && strtolower((string)($existing['status'] ?? '')) !== 'completed') {
                foreach ($normalized['products'] as $p) {
                    $qty = (int)($p['quantity'] ?? 0);
                    if ($qty <= 0) {
                        continue;
                    }
                    $avail = (int)($p['available_qty'] ?? 0);
                    souq_inventory_log_movement($pdo, $storeId, [
                        'product_id' => $p['product_id'] ?? '',
                        'product_name' => $p['product_name'] ?? '',
                        'product_sku' => $p['product_sku'] ?? '',
                        'movement_type' => 'transfer',
                        'quantity_changed' => -$qty,
                        'quantity_before' => $avail,
                        'quantity_after' => max(0, $avail - $qty),
                        'warehouse_id' => $normalized['source_warehouse_id'],
                        'warehouse_name' => $normalized['source_warehouse_name'],
                        'reference' => $id,
                        'performed_by' => $normalized['requested_by'] ?? 'merchant',
                        'notes' => 'transfer_out',
                    ]);
                    souq_inventory_log_movement($pdo, $storeId, [
                        'product_id' => $p['product_id'] ?? '',
                        'product_name' => $p['product_name'] ?? '',
                        'product_sku' => $p['product_sku'] ?? '',
                        'movement_type' => 'transfer',
                        'quantity_changed' => $qty,
                        'quantity_before' => 0,
                        'quantity_after' => $qty,
                        'warehouse_id' => $normalized['dest_warehouse_id'],
                        'warehouse_name' => $normalized['dest_warehouse_name'],
                        'reference' => $id,
                        'performed_by' => $normalized['requested_by'] ?? 'merchant',
                        'notes' => 'transfer_in',
                    ]);
                }
            }
            echo json_encode(['data' => $normalized, 'store_id' => $storeId], JSON_UNESCAPED_UNICODE);
            return true;
        }

        http_response_code(405);
        echo json_encode(['message' => 'Method not allowed.', 'store_id' => $storeId]);
        return true;
    }

    // ── Inventory adjustments & stocktaking (C7) ──
    if ($isAdjustments || $isAdjustmentOne) {
        souq_ensure_inventory_adjustments_table($pdo);
        $allowedAdjStatuses = ['draft', 'pending_approval', 'approved', 'rejected', 'completed'];
        $allowedAdjTypes = [
            'increase', 'decrease', 'damaged', 'missing', 'expired',
            'correction', 'manual', 'stocktaking',
            'stock_increase', 'stock_decrease',
        ];

        if ($isAdjustments && $method === 'GET') {
            $q = 'SELECT * FROM inventory_adjustments WHERE store_id = ?';
            $params = [$storeId];
            $status = strtolower(trim((string)($_GET['status'] ?? '')));
            if ($status !== '' && $status !== 'all') {
                $q .= ' AND status = ?';
                $params[] = $status;
            }
            $type = strtolower(trim((string)($_GET['adjustment_type'] ?? $_GET['type'] ?? '')));
            if ($type !== '' && $type !== 'all') {
                $q .= ' AND adjustment_type = ?';
                $params[] = $type;
            }
            $wh = trim((string)($_GET['warehouse_id'] ?? ''));
            if ($wh !== '') {
                $q .= ' AND warehouse_id = ?';
                $params[] = $wh;
            }
            $search = trim((string)($_GET['search'] ?? $_GET['q'] ?? ''));
            if ($search !== '') {
                $q .= ' AND (product_name LIKE ? OR product_sku LIKE ? OR reason LIKE ?)';
                $like = '%' . $search . '%';
                array_push($params, $like, $like, $like);
            }
            $q .= ' ORDER BY created_at DESC LIMIT 500';
            try {
                $st = $pdo->prepare($q);
                $st->execute($params);
                $rows = $st->fetchAll(PDO::FETCH_ASSOC) ?: [];
            } catch (Throwable) {
                http_response_code(500);
                echo json_encode(['message' => 'Failed to load inventory adjustments.', 'store_id' => $storeId]);
                return true;
            }
            $data = array_map('souq_inventory_adjustment_normalize', $rows);
            $pending = 0;
            $increases = 0;
            $decreases = 0;
            foreach ($data as $row) {
                $s = (string)$row['status'];
                $t = strtolower((string)$row['adjustment_type']);
                if (in_array($s, ['pending_approval', 'draft'], true)) {
                    $pending++;
                }
                if (in_array($t, ['increase', 'stock_increase'], true) || (int)$row['adjustment_amount'] > 0) {
                    if (in_array($t, ['increase', 'stock_increase'], true) || ((int)$row['adjustment_amount'] > 0 && !in_array($t, ['decrease', 'stock_decrease', 'damaged', 'missing', 'expired'], true))) {
                        $increases++;
                    }
                }
                if (in_array($t, ['decrease', 'stock_decrease', 'damaged', 'missing', 'expired'], true) || (int)$row['adjustment_amount'] < 0) {
                    if (in_array($t, ['decrease', 'stock_decrease', 'damaged', 'missing', 'expired'], true) || (int)$row['adjustment_amount'] < 0) {
                        $decreases++;
                    }
                }
            }
            echo json_encode([
                'data' => $data,
                'store_id' => $storeId,
                'meta' => [
                    'total' => count($data),
                    'pending_approval' => $pending,
                    'increases' => $increases,
                    'decreases' => $decreases,
                ],
            ], JSON_UNESCAPED_UNICODE);
            return true;
        }

        if ($isAdjustments && $method === 'POST') {
            $prev = (int)($input['previous_qty'] ?? $input['previous_quantity'] ?? 0);
            $amount = (int)($input['adjustment_amount'] ?? 0);
            $type = strtolower(trim((string)($input['adjustment_type'] ?? 'manual')));
            if (!in_array($type, $allowedAdjTypes, true)) {
                $type = 'manual';
            }
            if ($amount === 0 && array_key_exists('new_qty', $input)) {
                $amount = (int)$input['new_qty'] - $prev;
            }
            if (in_array($type, ['decrease', 'stock_decrease', 'damaged', 'missing', 'expired'], true) && $amount > 0) {
                $amount = -abs($amount);
            }
            if (in_array($type, ['increase', 'stock_increase'], true) && $amount < 0) {
                $amount = abs($amount);
            }
            $newQty = array_key_exists('new_qty', $input) ? (int)$input['new_qty'] : ($prev + $amount);
            $status = strtolower(trim((string)($input['status'] ?? 'draft')));
            if (!in_array($status, $allowedAdjStatuses, true)) {
                $status = 'draft';
            }
            if (!empty($input['submit'])) {
                $status = 'pending_approval';
            }
            $id = trim((string)($input['id'] ?? ''));
            if ($id === '') {
                $id = 'adj-' . bin2hex(random_bytes(8));
            }
            $now = date('Y-m-d H:i:s');
            try {
                $pdo->prepare(
                    'INSERT INTO inventory_adjustments (
                        id, store_id, product_id, product_name, product_sku, warehouse_id, warehouse_name,
                        previous_qty, adjustment_amount, new_qty, adjustment_type, reason, notes, document_url,
                        performed_by, status, created_at, updated_at
                    ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
                )->execute([
                    $id,
                    $storeId,
                    trim((string)($input['product_id'] ?? '')) ?: null,
                    trim((string)($input['product_name'] ?? '')) ?: null,
                    trim((string)($input['product_sku'] ?? '')) ?: null,
                    trim((string)($input['warehouse_id'] ?? '')) ?: null,
                    trim((string)($input['warehouse_name'] ?? '')) ?: null,
                    $prev,
                    $amount,
                    $newQty,
                    $type,
                    trim((string)($input['reason'] ?? '')) ?: null,
                    trim((string)($input['notes'] ?? '')) ?: null,
                    trim((string)($input['document_url'] ?? '')) ?: null,
                    trim((string)($input['performed_by'] ?? 'merchant')) ?: 'merchant',
                    $status,
                    $now,
                    $now,
                ]);
            } catch (Throwable) {
                http_response_code(500);
                echo json_encode(['message' => 'Failed to create inventory adjustment.', 'store_id' => $storeId]);
                return true;
            }
            if (in_array($status, ['approved', 'completed'], true)) {
                souq_inventory_log_movement($pdo, $storeId, [
                    'product_id' => $input['product_id'] ?? '',
                    'product_name' => $input['product_name'] ?? '',
                    'product_sku' => $input['product_sku'] ?? '',
                    'movement_type' => $type === 'stocktaking' ? 'stocktaking' : 'adjustment',
                    'quantity_changed' => $amount,
                    'quantity_before' => $prev,
                    'quantity_after' => $newQty,
                    'warehouse_id' => $input['warehouse_id'] ?? '',
                    'warehouse_name' => $input['warehouse_name'] ?? '',
                    'reference' => $id,
                    'performed_by' => $input['performed_by'] ?? 'merchant',
                    'notes' => $input['reason'] ?? $input['notes'] ?? '',
                ]);
            }
            http_response_code(201);
            echo json_encode([
                'data' => souq_inventory_adjustment_normalize([
                    'id' => $id,
                    'store_id' => $storeId,
                    'product_id' => $input['product_id'] ?? null,
                    'product_name' => $input['product_name'] ?? null,
                    'product_sku' => $input['product_sku'] ?? null,
                    'warehouse_id' => $input['warehouse_id'] ?? null,
                    'warehouse_name' => $input['warehouse_name'] ?? null,
                    'previous_qty' => $prev,
                    'adjustment_amount' => $amount,
                    'new_qty' => $newQty,
                    'adjustment_type' => $type,
                    'reason' => $input['reason'] ?? null,
                    'notes' => $input['notes'] ?? null,
                    'document_url' => $input['document_url'] ?? null,
                    'performed_by' => $input['performed_by'] ?? 'merchant',
                    'status' => $status,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]),
                'store_id' => $storeId,
            ], JSON_UNESCAPED_UNICODE);
            return true;
        }

        if ($isAdjustmentOne && $method === 'GET') {
            $id = $mAdj[1];
            try {
                $st = $pdo->prepare('SELECT * FROM inventory_adjustments WHERE id = ? AND store_id = ? LIMIT 1');
                $st->execute([$id, $storeId]);
                $row = $st->fetch(PDO::FETCH_ASSOC);
            } catch (Throwable) {
                $row = false;
            }
            if (!$row) {
                http_response_code(404);
                echo json_encode(['message' => 'Adjustment not found.', 'store_id' => $storeId]);
                return true;
            }
            echo json_encode(['data' => souq_inventory_adjustment_normalize($row), 'store_id' => $storeId], JSON_UNESCAPED_UNICODE);
            return true;
        }

        if ($isAdjustmentOne && in_array($method, ['PATCH', 'PUT', 'POST'], true)) {
            $id = $mAdj[1];
            try {
                $st = $pdo->prepare('SELECT * FROM inventory_adjustments WHERE id = ? AND store_id = ? LIMIT 1');
                $st->execute([$id, $storeId]);
                $existing = $st->fetch(PDO::FETCH_ASSOC);
            } catch (Throwable) {
                $existing = false;
            }
            if (!$existing) {
                http_response_code(404);
                echo json_encode(['message' => 'Adjustment not found.', 'store_id' => $storeId]);
                return true;
            }
            $action = strtolower(trim((string)($input['action'] ?? '')));
            $statusMap = [
                'submit' => 'pending_approval',
                'approve' => 'approved',
                'reject' => 'rejected',
                'complete' => 'completed',
            ];
            $newStatus = null;
            if ($action !== '' && isset($statusMap[$action])) {
                $newStatus = $statusMap[$action];
            } elseif (array_key_exists('status', $input)) {
                $candidate = strtolower(trim((string)$input['status']));
                if (in_array($candidate, $allowedAdjStatuses, true)) {
                    $newStatus = $candidate;
                }
            }
            $sets = [];
            $params = [];
            if ($newStatus !== null) {
                $sets[] = 'status = ?';
                $params[] = $newStatus;
            }
            foreach (['reason', 'notes', 'document_url', 'performed_by', 'warehouse_name', 'product_name', 'product_sku'] as $field) {
                if (!array_key_exists($field, $input)) {
                    continue;
                }
                $sets[] = $field . ' = ?';
                $trim = trim((string)$input[$field]);
                $params[] = $trim === '' ? null : $trim;
            }
            foreach (['previous_qty', 'adjustment_amount', 'new_qty'] as $numField) {
                if (!array_key_exists($numField, $input)) {
                    continue;
                }
                $sets[] = $numField . ' = ?';
                $params[] = (int)$input[$numField];
            }
            if (array_key_exists('adjustment_type', $input)) {
                $t = strtolower(trim((string)$input['adjustment_type']));
                if (in_array($t, $allowedAdjTypes, true)) {
                    $sets[] = 'adjustment_type = ?';
                    $params[] = $t;
                }
            }
            if ($sets === []) {
                echo json_encode(['data' => souq_inventory_adjustment_normalize($existing), 'store_id' => $storeId], JSON_UNESCAPED_UNICODE);
                return true;
            }
            $sets[] = 'updated_at = ?';
            $params[] = date('Y-m-d H:i:s');
            $params[] = $id;
            $params[] = $storeId;
            try {
                $pdo->prepare('UPDATE inventory_adjustments SET ' . implode(', ', $sets) . ' WHERE id = ? AND store_id = ?')->execute($params);
                $st = $pdo->prepare('SELECT * FROM inventory_adjustments WHERE id = ? AND store_id = ? LIMIT 1');
                $st->execute([$id, $storeId]);
                $row = $st->fetch(PDO::FETCH_ASSOC);
            } catch (Throwable) {
                http_response_code(500);
                echo json_encode(['message' => 'Failed to update inventory adjustment.', 'store_id' => $storeId]);
                return true;
            }
            $normalized = souq_inventory_adjustment_normalize($row ?: $existing);
            $prevStatus = strtolower((string)($existing['status'] ?? ''));
            if ($newStatus !== null && in_array($newStatus, ['approved', 'completed'], true) && !in_array($prevStatus, ['approved', 'completed'], true)) {
                souq_inventory_log_movement($pdo, $storeId, [
                    'product_id' => $normalized['product_id'] ?? '',
                    'product_name' => $normalized['product_name'] ?? '',
                    'product_sku' => $normalized['product_sku'] ?? '',
                    'movement_type' => ($normalized['adjustment_type'] ?? '') === 'stocktaking' ? 'stocktaking' : 'adjustment',
                    'quantity_changed' => (int)$normalized['adjustment_amount'],
                    'quantity_before' => (int)$normalized['previous_qty'],
                    'quantity_after' => (int)$normalized['new_qty'],
                    'warehouse_id' => $normalized['warehouse_id'] ?? '',
                    'warehouse_name' => $normalized['warehouse_name'] ?? '',
                    'reference' => $id,
                    'performed_by' => $normalized['performed_by'] ?? 'merchant',
                    'notes' => $normalized['reason'] ?? $normalized['notes'] ?? '',
                ]);
            }
            echo json_encode(['data' => $normalized, 'store_id' => $storeId], JSON_UNESCAPED_UNICODE);
            return true;
        }

        http_response_code(405);
        echo json_encode(['message' => 'Method not allowed.', 'store_id' => $storeId]);
        return true;
    }

    // ── Inventory & warehouse settings (C8) ──
    if ($isInvSettings) {
        souq_ensure_inventory_settings_table($pdo);
        $defaults = souq_inventory_settings_defaults();

        if ($method === 'GET') {
            try {
                $st = $pdo->prepare('SELECT settings_json, updated_at FROM inventory_settings WHERE store_id = ? LIMIT 1');
                $st->execute([$storeId]);
                $row = $st->fetch(PDO::FETCH_ASSOC);
            } catch (Throwable) {
                $row = false;
            }
            $settings = $defaults;
            $updatedAt = null;
            if ($row && !empty($row['settings_json'])) {
                $decoded = json_decode((string)$row['settings_json'], true);
                if (is_array($decoded)) {
                    $settings = array_merge($defaults, $decoded);
                }
                $updatedAt = $row['updated_at'] ?? null;
            }
            echo json_encode([
                'data' => $settings,
                'store_id' => $storeId,
                'updated_at' => $updatedAt,
                'defaults' => $defaults,
            ], JSON_UNESCAPED_UNICODE);
            return true;
        }

        if (in_array($method, ['PUT', 'PATCH', 'POST'], true)) {
            $incoming = $input['settings'] ?? $input;
            if (!is_array($incoming)) {
                $incoming = [];
            }
            unset($incoming['store_id'], $incoming['settings']);
            $merged = array_merge($defaults, array_intersect_key($incoming, $defaults));
            // Coerce booleans / ints for known keys
            foreach ($defaults as $k => $v) {
                if (!array_key_exists($k, $merged)) {
                    continue;
                }
                if (is_bool($v)) {
                    $merged[$k] = filter_var($merged[$k], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
                    if ($merged[$k] === null) {
                        $merged[$k] = (bool)$v;
                    }
                } elseif (is_int($v)) {
                    $merged[$k] = (int)$merged[$k];
                } else {
                    $merged[$k] = is_string($merged[$k]) ? trim($merged[$k]) : (string)$merged[$k];
                }
            }
            if (!empty($input['restore_defaults'])) {
                $merged = $defaults;
            }
            $now = date('Y-m-d H:i:s');
            $json = json_encode($merged, JSON_UNESCAPED_UNICODE);
            try {
                if (function_exists('souq_pdo_is_mysql') && souq_pdo_is_mysql($pdo)) {
                    $pdo->prepare(
                        'INSERT INTO inventory_settings (store_id, settings_json, updated_at) VALUES (?,?,?)
                         ON DUPLICATE KEY UPDATE settings_json = VALUES(settings_json), updated_at = VALUES(updated_at)'
                    )->execute([$storeId, $json, $now]);
                } else {
                    $pdo->prepare('DELETE FROM inventory_settings WHERE store_id = ?')->execute([$storeId]);
                    $pdo->prepare('INSERT INTO inventory_settings (store_id, settings_json, updated_at) VALUES (?,?,?)')
                        ->execute([$storeId, $json, $now]);
                }
            } catch (Throwable) {
                http_response_code(500);
                echo json_encode(['message' => 'Failed to save inventory settings.', 'store_id' => $storeId]);
                return true;
            }
            echo json_encode([
                'data' => $merged,
                'store_id' => $storeId,
                'updated_at' => $now,
            ], JSON_UNESCAPED_UNICODE);
            return true;
        }

        http_response_code(405);
        echo json_encode(['message' => 'Method not allowed.', 'store_id' => $storeId]);
        return true;
    }

    // ── Stock movements (C5) ──
    if ($isMovements || $isMovementOne) {
        souq_ensure_stock_movements_table($pdo);

        if ($isMovements && $method === 'GET') {
            $q = 'SELECT * FROM stock_movements WHERE store_id = ?';
            $params = [$storeId];
            $type = strtolower(trim((string)($_GET['movement_type'] ?? $_GET['type'] ?? '')));
            if ($type !== '' && $type !== 'all') {
                $q .= ' AND movement_type = ?';
                $params[] = $type;
            }
            $wh = trim((string)($_GET['warehouse_id'] ?? ''));
            if ($wh !== '') {
                $q .= ' AND warehouse_id = ?';
                $params[] = $wh;
            }
            $search = trim((string)($_GET['search'] ?? $_GET['q'] ?? ''));
            if ($search !== '') {
                $q .= ' AND (product_name LIKE ? OR product_sku LIKE ? OR reference LIKE ? OR performed_by LIKE ?)';
                $like = '%' . $search . '%';
                array_push($params, $like, $like, $like, $like);
            }
            $from = trim((string)($_GET['from'] ?? $_GET['date_from'] ?? ''));
            if ($from !== '') {
                $q .= ' AND created_at >= ?';
                $params[] = $from . (strlen($from) <= 10 ? ' 00:00:00' : '');
            }
            $to = trim((string)($_GET['to'] ?? $_GET['date_to'] ?? ''));
            if ($to !== '') {
                $q .= ' AND created_at <= ?';
                $params[] = $to . (strlen($to) <= 10 ? ' 23:59:59' : '');
            }
            $performedBy = trim((string)($_GET['performed_by'] ?? ''));
            if ($performedBy !== '') {
                $q .= ' AND performed_by LIKE ?';
                $params[] = '%' . $performedBy . '%';
            }
            $q .= ' ORDER BY created_at DESC LIMIT 500';
            try {
                $st = $pdo->prepare($q);
                $st->execute($params);
                $rows = $st->fetchAll(PDO::FETCH_ASSOC) ?: [];
            } catch (Throwable) {
                http_response_code(500);
                echo json_encode(['message' => 'Failed to load stock movements.', 'store_id' => $storeId]);
                return true;
            }
            $data = array_map('souq_stock_movement_normalize', $rows);
            $additions = 0;
            $deductions = 0;
            $adjustments = 0;
            $transfers = 0;
            foreach ($data as $row) {
                $t = strtolower((string)$row['movement_type']);
                if (in_array($t, ['addition', 'stock_addition', 'add'], true)) {
                    $additions++;
                } elseif (in_array($t, ['deduction', 'stock_deduction', 'deduct'], true)) {
                    $deductions++;
                } elseif (in_array($t, ['adjustment', 'stock_adjustment', 'adjust', 'stocktaking'], true)) {
                    $adjustments++;
                } elseif (in_array($t, ['transfer', 'stock_transfer'], true)) {
                    $transfers++;
                } elseif (in_array($t, ['reserved', 'fulfilled', 'return'], true)) {
                    // counted in total only
                } else {
                    if ((int)$row['quantity_changed'] > 0) {
                        $additions++;
                    } elseif ((int)$row['quantity_changed'] < 0) {
                        $deductions++;
                    } else {
                        $adjustments++;
                    }
                }
            }
            echo json_encode([
                'data' => $data,
                'store_id' => $storeId,
                'meta' => [
                    'total' => count($data),
                    'additions' => $additions,
                    'deductions' => $deductions,
                    'adjustments' => $adjustments,
                    'transfers' => $transfers,
                ],
            ], JSON_UNESCAPED_UNICODE);
            return true;
        }

        if ($isMovements && $method === 'POST') {
            $productId = trim((string)($input['product_id'] ?? ''));
            $before = (int)($input['quantity_before'] ?? 0);
            $after = (int)($input['quantity_after'] ?? $before);
            $changed = array_key_exists('quantity_changed', $input)
                ? (int)$input['quantity_changed']
                : ($after - $before);
            $type = strtolower(trim((string)($input['movement_type'] ?? '')));
            if ($type === '') {
                if ($changed > 0) {
                    $type = 'addition';
                } elseif ($changed < 0) {
                    $type = 'deduction';
                } else {
                    $type = 'adjustment';
                }
            }
            $allowed = [
                'addition', 'deduction', 'transfer', 'adjustment', 'stocktaking',
                'reserved', 'fulfilled', 'return',
                'stock_addition', 'stock_deduction', 'stock_transfer', 'stock_adjustment',
            ];
            if (!in_array($type, $allowed, true)) {
                $type = 'adjustment';
            }
            $id = trim((string)($input['id'] ?? ''));
            if ($id === '') {
                $id = 'mov-' . bin2hex(random_bytes(8));
            }
            $now = date('Y-m-d H:i:s');
            try {
                $pdo->prepare(
                    'INSERT INTO stock_movements (
                        id, store_id, product_id, product_name, product_sku, movement_type,
                        quantity_changed, quantity_before, quantity_after, warehouse_id, warehouse_name,
                        reference, performed_by, notes, created_at
                    ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
                )->execute([
                    $id,
                    $storeId,
                    $productId !== '' ? $productId : null,
                    trim((string)($input['product_name'] ?? '')) ?: null,
                    trim((string)($input['product_sku'] ?? '')) ?: null,
                    $type,
                    $changed,
                    $before,
                    $after,
                    trim((string)($input['warehouse_id'] ?? '')) ?: null,
                    trim((string)($input['warehouse_name'] ?? '')) ?: null,
                    trim((string)($input['reference'] ?? '')) ?: null,
                    trim((string)($input['performed_by'] ?? '')) ?: null,
                    trim((string)($input['notes'] ?? '')) ?: null,
                    $now,
                ]);
            } catch (Throwable) {
                http_response_code(500);
                echo json_encode(['message' => 'Failed to create stock movement.', 'store_id' => $storeId]);
                return true;
            }
            http_response_code(201);
            echo json_encode([
                'data' => souq_stock_movement_normalize([
                    'id' => $id,
                    'store_id' => $storeId,
                    'product_id' => $productId,
                    'product_name' => $input['product_name'] ?? null,
                    'product_sku' => $input['product_sku'] ?? null,
                    'movement_type' => $type,
                    'quantity_changed' => $changed,
                    'quantity_before' => $before,
                    'quantity_after' => $after,
                    'warehouse_id' => $input['warehouse_id'] ?? null,
                    'warehouse_name' => $input['warehouse_name'] ?? null,
                    'reference' => $input['reference'] ?? null,
                    'performed_by' => $input['performed_by'] ?? null,
                    'notes' => $input['notes'] ?? null,
                    'created_at' => $now,
                ]),
                'store_id' => $storeId,
            ], JSON_UNESCAPED_UNICODE);
            return true;
        }

        if ($isMovementOne && $method === 'GET') {
            $id = $mMov[1];
            try {
                $st = $pdo->prepare('SELECT * FROM stock_movements WHERE id = ? AND store_id = ? LIMIT 1');
                $st->execute([$id, $storeId]);
                $row = $st->fetch(PDO::FETCH_ASSOC);
            } catch (Throwable) {
                $row = false;
            }
            if (!$row) {
                http_response_code(404);
                echo json_encode(['message' => 'Movement not found.', 'store_id' => $storeId]);
                return true;
            }
            echo json_encode([
                'data' => souq_stock_movement_normalize($row),
                'store_id' => $storeId,
            ], JSON_UNESCAPED_UNICODE);
            return true;
        }

        http_response_code(405);
        echo json_encode(['message' => 'Method not allowed.', 'store_id' => $storeId]);
        return true;
    }

    souq_ensure_warehouses_table($pdo);

    if ($isList && $method === 'GET') {
        $q = 'SELECT * FROM warehouses WHERE store_id = ?';
        $params = [$storeId];
        $status = strtolower(trim((string)($_GET['status'] ?? '')));
        if ($status !== '' && $status !== 'all') {
            $q .= ' AND status = ?';
            $params[] = $status;
        }
        $type = strtolower(trim((string)($_GET['warehouse_type'] ?? $_GET['type'] ?? '')));
        if ($type !== '' && $type !== 'all') {
            $q .= ' AND warehouse_type = ?';
            $params[] = $type;
        }
        $city = trim((string)($_GET['city'] ?? ''));
        if ($city !== '') {
            $q .= ' AND city LIKE ?';
            $params[] = '%' . $city . '%';
        }
        $search = trim((string)($_GET['search'] ?? $_GET['q'] ?? ''));
        if ($search !== '') {
            $q .= ' AND (name LIKE ? OR name_ar LIKE ? OR code LIKE ? OR city LIKE ? OR manager_name LIKE ?)';
            $like = '%' . $search . '%';
            array_push($params, $like, $like, $like, $like, $like);
        }
        $q .= ' ORDER BY updated_at DESC, created_at DESC';
        try {
            $st = $pdo->prepare($q);
            $st->execute($params);
            $rows = $st->fetchAll(PDO::FETCH_ASSOC) ?: [];
        } catch (Throwable $e) {
            http_response_code(500);
            echo json_encode(['message' => 'Failed to load warehouses.', 'store_id' => $storeId]);
            return true;
        }
        $data = array_map('souq_warehouse_row_normalize', $rows);
        $active = count(array_filter($data, static fn ($r) => ($r['status'] ?? '') === 'active'));
        $capacity = array_sum(array_map(static fn ($r) => (int)($r['storage_capacity'] ?? 0), $data));
        echo json_encode([
            'data' => $data,
            'store_id' => $storeId,
            'meta' => [
                'total' => count($data),
                'active' => $active,
                'total_stored_products' => 0,
                'total_storage_capacity' => $capacity,
            ],
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

    if ($isList && $method === 'POST') {
        $name = trim((string)($input['name'] ?? ''));
        if ($name === '') {
            http_response_code(422);
            echo json_encode(['message' => 'Warehouse name is required.', 'store_id' => $storeId]);
            return true;
        }
        $id = trim((string)($input['id'] ?? ''));
        if ($id === '') {
            $id = 'wh-' . bin2hex(random_bytes(8));
        }
        $now = date('Y-m-d H:i:s');
        $status = strtolower(trim((string)($input['status'] ?? 'active')));
        if (!in_array($status, ['active', 'inactive', 'archived'], true)) {
            $status = 'active';
        }
        $type = strtolower(trim((string)($input['warehouse_type'] ?? $input['type'] ?? 'main')));
        if ($type === '') {
            $type = 'main';
        }
        try {
            $pdo->prepare(
                'INSERT INTO warehouses (
                    id, store_id, name, name_ar, code, warehouse_type, country, city, address, postal_code,
                    contact_name, phone, email, manager_name, storage_capacity, notes, status, created_at, updated_at
                ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
            )->execute([
                $id,
                $storeId,
                $name,
                trim((string)($input['name_ar'] ?? '')) ?: null,
                trim((string)($input['code'] ?? '')) ?: null,
                $type,
                trim((string)($input['country'] ?? 'SA')) ?: 'SA',
                trim((string)($input['city'] ?? '')) ?: null,
                trim((string)($input['address'] ?? '')) ?: null,
                trim((string)($input['postal_code'] ?? '')) ?: null,
                trim((string)($input['contact_name'] ?? '')) ?: null,
                trim((string)($input['phone'] ?? '')) ?: null,
                trim((string)($input['email'] ?? '')) ?: null,
                trim((string)($input['manager_name'] ?? '')) ?: null,
                (int)($input['storage_capacity'] ?? 0),
                trim((string)($input['notes'] ?? '')) ?: null,
                $status,
                $now,
                $now,
            ]);
            $st = $pdo->prepare('SELECT * FROM warehouses WHERE id = ? AND store_id = ? LIMIT 1');
            $st->execute([$id, $storeId]);
            $row = $st->fetch(PDO::FETCH_ASSOC);
        } catch (Throwable $e) {
            http_response_code(500);
            echo json_encode(['message' => 'Failed to create warehouse.', 'store_id' => $storeId]);
            return true;
        }
        http_response_code(201);
        echo json_encode([
            'data' => souq_warehouse_row_normalize($row ?: ['id' => $id, 'store_id' => $storeId, 'name' => $name, 'status' => $status]),
            'store_id' => $storeId,
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

    if ($isOne && $method === 'GET') {
        $id = $m[1];
        try {
            $st = $pdo->prepare('SELECT * FROM warehouses WHERE id = ? AND store_id = ? LIMIT 1');
            $st->execute([$id, $storeId]);
            $row = $st->fetch(PDO::FETCH_ASSOC);
        } catch (Throwable) {
            $row = false;
        }
        if (!$row) {
            http_response_code(404);
            echo json_encode(['message' => 'Warehouse not found.', 'store_id' => $storeId]);
            return true;
        }
        echo json_encode([
            'data' => souq_warehouse_row_normalize($row),
            'store_id' => $storeId,
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

    if ($isOne && in_array($method, ['PATCH', 'PUT', 'POST'], true)) {
        $id = $m[1];
        try {
            $st = $pdo->prepare('SELECT * FROM warehouses WHERE id = ? AND store_id = ? LIMIT 1');
            $st->execute([$id, $storeId]);
            $existing = $st->fetch(PDO::FETCH_ASSOC);
        } catch (Throwable) {
            $existing = false;
        }
        if (!$existing) {
            http_response_code(404);
            echo json_encode(['message' => 'Warehouse not found.', 'store_id' => $storeId]);
            return true;
        }

        $action = strtolower(trim((string)($input['action'] ?? '')));
        if ($action === 'archive') {
            $input['status'] = 'archived';
        }

        $fields = [
            'name', 'name_ar', 'code', 'warehouse_type', 'country', 'city', 'address', 'postal_code',
            'contact_name', 'phone', 'email', 'manager_name', 'storage_capacity', 'notes', 'status',
        ];
        $sets = [];
        $params = [];
        foreach ($fields as $field) {
            if (!array_key_exists($field, $input) && !($field === 'warehouse_type' && array_key_exists('type', $input))) {
                continue;
            }
            $val = $input[$field] ?? ($field === 'warehouse_type' ? ($input['type'] ?? null) : null);
            if ($field === 'storage_capacity') {
                $sets[] = 'storage_capacity = ?';
                $params[] = (int)$val;
                continue;
            }
            if ($field === 'status') {
                $status = strtolower(trim((string)$val));
                if (!in_array($status, ['active', 'inactive', 'archived'], true)) {
                    continue;
                }
                $sets[] = 'status = ?';
                $params[] = $status;
                continue;
            }
            $sets[] = $field . ' = ?';
            $trim = is_string($val) ? trim($val) : $val;
            $params[] = ($trim === '' || $trim === null) ? null : $trim;
        }
        if ($sets === []) {
            echo json_encode([
                'data' => souq_warehouse_row_normalize($existing),
                'store_id' => $storeId,
            ], JSON_UNESCAPED_UNICODE);
            return true;
        }
        $sets[] = 'updated_at = ?';
        $params[] = date('Y-m-d H:i:s');
        $params[] = $id;
        $params[] = $storeId;
        try {
            $pdo->prepare('UPDATE warehouses SET ' . implode(', ', $sets) . ' WHERE id = ? AND store_id = ?')->execute($params);
            $st = $pdo->prepare('SELECT * FROM warehouses WHERE id = ? AND store_id = ? LIMIT 1');
            $st->execute([$id, $storeId]);
            $row = $st->fetch(PDO::FETCH_ASSOC);
        } catch (Throwable) {
            http_response_code(500);
            echo json_encode(['message' => 'Failed to update warehouse.', 'store_id' => $storeId]);
            return true;
        }
        echo json_encode([
            'data' => souq_warehouse_row_normalize($row ?: $existing),
            'store_id' => $storeId,
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

    if ($isOne && $method === 'DELETE') {
        $id = $m[1];
        try {
            // Soft-archive by default (keep history); ?force=1 hard deletes.
            $force = strtolower(trim((string)($_GET['force'] ?? $input['force'] ?? ''))) === '1';
            if ($force) {
                $pdo->prepare('DELETE FROM warehouses WHERE id = ? AND store_id = ?')->execute([$id, $storeId]);
            } else {
                $pdo->prepare('UPDATE warehouses SET status = ?, updated_at = ? WHERE id = ? AND store_id = ?')
                    ->execute(['archived', date('Y-m-d H:i:s'), $id, $storeId]);
            }
        } catch (Throwable) {
            http_response_code(500);
            echo json_encode(['message' => 'Failed to archive warehouse.', 'store_id' => $storeId]);
            return true;
        }
        echo json_encode(['ok' => true, 'store_id' => $storeId, 'id' => $id]);
        return true;
    }

    return false;
}
