<?php

/**
 * Hostinger dual-path — Store Employees & Permissions.
 * Mirrors Laravel StoreTeamController · store_id isolated · zero mock.
 *
 * Routes:
 * - GET    /store/team
 * - POST   /store/team
 * - PATCH  /store/team/{id}
 * - DELETE /store/team/{id}
 * - GET    /store/team/roles
 */

declare(strict_types=1);

require_once __DIR__ . '/store_team_catalog.php';

/** @return list<string> */
function souq_team_store_role_slugs(): array
{
    return ['admin', 'manager', 'developer', 'seo', 'marketing', 'content', 'sales', 'support'];
}

function souq_team_normalize_role(?string $role): string
{
    $r = strtolower(trim((string) $role));

    return match ($r) {
        'master_admin', 'superadmin', 'super_admin' => 'super_admin',
        'store_manager', 'manager' => 'manager',
        'store_admin', 'admin', 'store_owner', 'owner', 'storeowner' => 'admin',
        'store_staff', 'support' => 'support',
        'store_viewer', 'viewer' => 'viewer',
        'sales' => 'sales',
        'marketing' => 'marketing',
        'seo' => 'seo',
        'content' => 'content',
        'developer', 'dev' => 'developer',
        default => 'viewer',
    };
}

function souq_team_role_portal(string $role): string
{
    $n = souq_team_normalize_role($role);

    return $n === 'super_admin' ? 'master' : 'store';
}

/** @return list<string> */
function souq_team_abilities(string $role): array
{
    $n = souq_team_normalize_role($role);
    $allStore = [
        'products.read', 'products.write',
        'orders.read', 'orders.write',
        'customers.read', 'customers.write',
        'coupons.read', 'coupons.write',
        'shipping.read', 'shipping.write',
        'seo.read', 'seo.write',
        'themes.read', 'themes.write',
        'settings.read', 'settings.write',
        'team.read', 'team.write',
        'analytics.read',
    ];

    return match ($n) {
        'super_admin' => array_merge(['stores.read', 'stores.write', '*'], $allStore),
        'admin' => array_merge(['stores.read'], $allStore),
        'manager' => array_merge(['stores.read'], array_values(array_diff($allStore, ['team.write']))),
        'developer' => [
            'products.read', 'orders.read', 'customers.read',
            'seo.read', 'seo.write',
            'themes.read', 'themes.write',
            'settings.read', 'settings.write',
            'analytics.read',
        ],
        'seo' => [
            'products.read', 'orders.read',
            'seo.read', 'seo.write',
            'analytics.read',
        ],
        'marketing' => [
            'products.read', 'orders.read', 'customers.read',
            'coupons.read', 'coupons.write',
            'analytics.read',
        ],
        'content' => [
            'products.read', 'products.write',
            'themes.read', 'themes.write',
            'seo.read',
        ],
        'sales', 'support' => [
            'products.read',
            'orders.read', 'orders.write',
            'customers.read', 'customers.write',
        ],
        default => [
            'products.read', 'orders.read', 'customers.read',
            'coupons.read', 'shipping.read', 'seo.read',
            'themes.read', 'analytics.read',
        ],
    };
}

function souq_team_role_label_en(string $slug): string
{
    return match ($slug) {
        'admin' => 'Store Owner',
        'manager' => 'Manager',
        'developer' => 'Developer',
        'seo' => 'SEO Manager',
        'marketing' => 'Marketing Manager',
        'content' => 'Products Manager',
        'sales' => 'Orders Manager',
        'support' => 'Support Agent',
        default => ucfirst($slug),
    };
}

function souq_team_role_label_ar(string $slug): string
{
    return match ($slug) {
        'admin' => 'مالك المتجر',
        'manager' => 'مدير',
        'developer' => 'مطور',
        'seo' => 'مدير تحسين محركات البحث',
        'marketing' => 'مدير التسويق',
        'content' => 'مدير المنتجات',
        'sales' => 'مدير الطلبات',
        'support' => 'وكيل الدعم',
        default => $slug,
    };
}

function souq_team_role_desc_en(string $slug): string
{
    return match ($slug) {
        'admin' => 'Full ownership of store settings, team, and all modules.',
        'manager' => 'Full management of most store operations',
        'developer' => 'Themes, SEO tech, and settings access for development.',
        'seo' => 'Search visibility and analytics access.',
        'marketing' => 'Coupons, campaigns, and marketing tools.',
        'content' => 'Manage products and catalog content',
        'sales' => 'Manage and process customer orders',
        'support' => 'Handle customer inquiries and support tickets',
        default => 'Store team role.',
    };
}

function souq_team_role_desc_ar(string $slug): string
{
    return match ($slug) {
        'admin' => 'ملكية كاملة لإعدادات المتجر والفريق وكل الأقسام.',
        'manager' => 'إدارة كاملة لمعظم عمليات المتجر',
        'developer' => 'صلاحيات القوالب وتحسين البحث والإعدادات للتطوير.',
        'seo' => 'صلاحيات الظهور في البحث والتحليلات.',
        'marketing' => 'الكوبونات والحملات وأدوات التسويق.',
        'content' => 'إدارة المنتجات ومحتوى الكتالوج',
        'sales' => 'إدارة ومعالجة طلبات العملاء',
        'support' => 'التعامل مع استفسارات ودعم العملاء',
        default => 'دور فريق المتجر.',
    };
}

function souq_team_legacy_role_key(string $slug): string
{
    return match ($slug) {
        'admin' => 'store_admin',
        'manager' => 'store_manager',
        'support' => 'store_staff',
        'viewer' => 'store_viewer',
        default => $slug,
    };
}

function souq_team_ability_key(string $mod, string $op): string
{
    return match ($mod) {
        'inventory' => 'products.' . $op,
        'marketing' => 'coupons.' . $op,
        'payments', 'refunds' => 'settings.' . $op,
        'reports', 'dashboard' => 'analytics.' . $op,
        default => $mod . '.' . $op,
    };
}

/**
 * @param list<string> $abilities
 * @return array<string, array{view: bool, create: bool, edit: bool, delete: bool}>
 */
function souq_team_permissions_matrix(array $abilities): array
{
    $modules = [
        'dashboard', 'products', 'inventory', 'orders', 'customers',
        'marketing', 'payments', 'refunds', 'reports', 'settings',
    ];
    $hasStar = in_array('*', $abilities, true);
    $out = [];
    foreach ($modules as $mod) {
        $readKey = souq_team_ability_key($mod, 'read');
        $writeKey = souq_team_ability_key($mod, 'write');
        $canRead = $hasStar || in_array($readKey, $abilities, true) || in_array($writeKey, $abilities, true);
        $canWrite = $hasStar || in_array($writeKey, $abilities, true);
        if ($mod === 'dashboard' || $mod === 'reports') {
            $canWrite = false;
        }
        $out[$mod] = [
            'view' => $canRead,
            'create' => $canWrite,
            'edit' => $canWrite,
            'delete' => $canWrite && in_array($mod, ['products', 'orders', 'customers', 'marketing'], true),
        ];
        if ($mod === 'dashboard') {
            $out[$mod]['view'] = $hasStar
                || in_array('analytics.read', $abilities, true)
                || in_array('orders.read', $abilities, true)
                || in_array('products.read', $abilities, true)
                || in_array('settings.read', $abilities, true);
            $out[$mod]['create'] = false;
            $out[$mod]['edit'] = false;
            $out[$mod]['delete'] = false;
        }
        if ($mod === 'inventory') {
            $out[$mod]['view'] = $hasStar || in_array('products.read', $abilities, true) || in_array('products.write', $abilities, true);
            $out[$mod]['create'] = $hasStar || in_array('products.write', $abilities, true);
            $out[$mod]['edit'] = $out[$mod]['create'];
            $out[$mod]['delete'] = $out[$mod]['create'];
        }
        if ($mod === 'marketing') {
            $out[$mod]['view'] = $hasStar
                || in_array('coupons.read', $abilities, true)
                || in_array('coupons.write', $abilities, true)
                || in_array('analytics.read', $abilities, true);
            $out[$mod]['create'] = $hasStar || in_array('coupons.write', $abilities, true);
            $out[$mod]['edit'] = $out[$mod]['create'];
            $out[$mod]['delete'] = $out[$mod]['create'];
        }
        if ($mod === 'payments' || $mod === 'refunds') {
            $out[$mod]['view'] = $hasStar || in_array('settings.read', $abilities, true) || in_array('orders.read', $abilities, true);
            $out[$mod]['create'] = $hasStar || in_array('settings.write', $abilities, true);
            $out[$mod]['edit'] = $out[$mod]['create'];
            $out[$mod]['delete'] = false;
        }
        if ($mod === 'reports') {
            $out[$mod]['view'] = $hasStar || in_array('analytics.read', $abilities, true);
            $out[$mod]['create'] = false;
            $out[$mod]['edit'] = false;
            $out[$mod]['delete'] = false;
        }
    }

    return $out;
}

/** @return list<array{id: string, label: string, label_ar: string}> */
function souq_team_module_catalog(): array
{
    return souq_team_modules();
}

function souq_team_new_id(string $prefix): string
{
    if (function_exists('souq_new_id')) {
        return souq_new_id($prefix);
    }

    return $prefix . '_' . bin2hex(random_bytes(6));
}

function souq_team_has_status_column(PDO $pdo): bool
{
    if (function_exists('souq_table_has_column')) {
        return souq_table_has_column($pdo, 'store_users', 'status');
    }
    try {
        $q = $pdo->query("SHOW COLUMNS FROM `store_users` LIKE 'status'");

        return (bool) ($q && $q->fetch(PDO::FETCH_ASSOC));
    } catch (Throwable) {
        return false;
    }
}

function souq_team_ensure_status_column(PDO $pdo): void
{
    if (souq_team_has_status_column($pdo)) {
        return;
    }
    try {
        $pdo->exec("ALTER TABLE `store_users` ADD COLUMN `status` VARCHAR(32) NOT NULL DEFAULT 'active' AFTER `role`");
        if (function_exists('souq_table_has_column')) {
            souq_table_has_column($pdo, 'store_users', 'status', true);
        }
    } catch (Throwable) {
        // Host may lack ALTER; reads still work without status.
    }
}

/**
 * @param list<string> $userIds
 * @return array<string, string|null>
 */
function souq_team_last_login_map(PDO $pdo, array $userIds): array
{
    $userIds = array_values(array_unique(array_filter(array_map('strval', $userIds))));
    if ($userIds === []) {
        return [];
    }
    $tableOk = function_exists('souq_table_exists')
        ? souq_table_exists($pdo, 'sessions')
        : true;
    if (!$tableOk) {
        return [];
    }
    try {
        $placeholders = implode(',', array_fill(0, count($userIds), '?'));
        $st = $pdo->prepare(
            "SELECT user_id, MAX(last_activity) AS last_activity
             FROM sessions
             WHERE user_id IN ($placeholders)
             GROUP BY user_id"
        );
        $st->execute($userIds);
        $out = [];
        while ($row = $st->fetch(PDO::FETCH_ASSOC)) {
            $ts = (int) ($row['last_activity'] ?? 0);
            $out[(string) $row['user_id']] = $ts > 0 ? date('c', $ts) : null;
        }

        return $out;
    } catch (Throwable) {
        return [];
    }
}

/**
 * @param array<string, mixed> $row store_users + joined user fields
 * @return array<string, mixed>
 */
function souq_team_serialize_member(array $row, bool $hasStatus, ?string $lastLoginAt): array
{
    $role = souq_team_normalize_role((string) ($row['role'] ?? 'viewer'));
    $status = $hasStatus
        ? (string) (($row['status'] ?? '') !== '' ? $row['status'] : 'active')
        : 'active';
    $joined = $row['su_created_at'] ?? $row['user_created_at'] ?? null;
    $updated = $row['su_updated_at'] ?? null;
    if (is_string($joined) && $joined !== '' && !str_contains($joined, 'T')) {
        $joined = date('c', strtotime($joined) ?: time());
    }
    if (is_string($updated) && $updated !== '' && !str_contains($updated, 'T')) {
        $updated = date('c', strtotime($updated) ?: time());
    }

    return [
        'id' => (string) ($row['id'] ?? ''),
        'store_id' => (string) ($row['store_id'] ?? ''),
        'user_id' => (string) ($row['user_id'] ?? ''),
        'name' => (string) ($row['user_name'] ?? ''),
        'email' => (string) ($row['user_email'] ?? ''),
        'role' => $role,
        'role_label' => souq_team_role_label_en($role),
        'role_label_ar' => souq_team_role_label_ar($role),
        'status' => $status,
        'locked' => souq_team_normalize_role($role) === 'admin',
        'permissions' => souq_team_normalize_matrix(
            isset($row['permissions']) ? (is_string($row['permissions']) ? json_decode($row['permissions'], true) : $row['permissions']) : null,
            $role
        ),
        'approved_at' => $row['approved_at'] ?? null,
        'last_login_at' => $lastLoginAt,
        'joined_at' => $joined ?: null,
        'updated_at' => $updated ?: null,
    ];
}

function souq_team_resolve_store_id(string $storeId, array $input): string
{
    $explicit = trim((string) (
        $input['store_id']
        ?? $input['storeId']
        ?? $_GET['store_id']
        ?? $_GET['storeId']
        ?? $_SERVER['HTTP_X_STORE_ID']
        ?? ''
    ));
    if ($explicit !== '') {
        return $explicit;
    }

    return trim($storeId);
}

function souq_store_team_dispatch(PDO $pdo, string $uri, string $method, string $storeId, array $input): bool
{
    $GLOBALS['souq_pdo'] = $pdo;
    $isMasterTeam = str_starts_with($uri, '/master/team');
    if (
        !$isMasterTeam
        && $uri !== '/store/team'
        && $uri !== '/store/team/roles'
        && $uri !== '/store/team/activity'
        && !preg_match('#^/store/team/roles/[^/]+$#', $uri)
        && !preg_match('#^/store/team/[^/]+$#', $uri)
    ) {
        return false;
    }

    $storeId = souq_team_resolve_store_id($storeId, $input);
    if (!$isMasterTeam && $storeId === '') {
        http_response_code(422);
        echo json_encode(['message' => 'store_id is required.', 'message_ar' => 'يلزم تحديد المتجر.']);

        return true;
    }

    if ($isMasterTeam) {
        require_once __DIR__ . '/master_phase1_ops.php';
        if (!souq_require_master_bearer_ops($pdo)) {
            return true;
        }
    } elseif (!(function_exists('souq_gate_require') ? 'souq_gate_require' : 'souq_require_bound_store_session')($pdo, $storeId)) {
        return true;
    } else {
        $actor = $GLOBALS['souq_store_session'] ?? [];
        $actorRole = souq_team_normalize_role((string) ($actor['role'] ?? ''));
        $isWrite = in_array($method, ['POST', 'PATCH', 'PUT', 'DELETE'], true);
        if ($isWrite && $actorRole !== 'admin') {
            http_response_code(403);
            echo json_encode(['message' => 'Only the store owner can change employees.']);

            return true;
        }
    }

    $tableOk = !function_exists('souq_table_exists') || souq_table_exists($pdo, 'store_users');
    if (!$tableOk) {
        http_response_code(200);
        if ($uri === '/store/team/roles') {
            echo json_encode(['data' => [], 'modules' => souq_team_module_catalog(), 'store_id' => $storeId], JSON_UNESCAPED_UNICODE);
        } else {
            echo json_encode([
                'data' => [],
                'store_id' => $storeId,
                'meta' => ['total' => 0, 'active' => 0, 'pending' => 0, 'suspended' => 0],
            ], JSON_UNESCAPED_UNICODE);
        }

        return true;
    }

    souq_team_ensure_status_column($pdo);
    souq_team_ensure_schema($pdo);
    $hasStatus = souq_team_has_status_column($pdo);

    if ($uri === '/master/team/pending' && $method === 'GET') {
        $data = [];
        try {
            $st = $pdo->query(
                "SELECT su.id, su.store_id, su.role, su.status, su.created_at, u.name AS user_name, u.email AS user_email, s.name AS store_name
                 FROM store_users su
                 LEFT JOIN users u ON u.id = su.user_id
                 LEFT JOIN stores s ON s.id = su.store_id
                 WHERE su.status = 'pending'
                 ORDER BY su.created_at DESC
                 LIMIT 200"
            );
            while ($row = $st->fetch(PDO::FETCH_ASSOC)) {
                $data[] = [
                    'id' => $row['id'],
                    'store_id' => $row['store_id'],
                    'store_name' => $row['store_name'],
                    'name' => $row['user_name'],
                    'email' => $row['user_email'],
                    'role' => souq_team_normalize_role((string) $row['role']),
                    'status' => $row['status'],
                    'joined_at' => $row['created_at'],
                ];
            }
        } catch (Throwable) {
            $data = [];
        }
        echo json_encode(['data' => $data], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if (preg_match('#^/master/team/([^/]+)/(approve|reject)$#', $uri, $mm) && $method === 'POST') {
        $id = $mm[1];
        $action = $mm[2];
        $st = $pdo->prepare('SELECT su.*, u.email AS user_email, u.name AS user_name FROM store_users su LEFT JOIN users u ON u.id = su.user_id WHERE su.id = ? LIMIT 1');
        $st->execute([$id]);
        $member = $st->fetch(PDO::FETCH_ASSOC);
        if (!$member) {
            http_response_code(404);
            echo json_encode(['message' => 'Employee not found.']);

            return true;
        }
        if (souq_team_normalize_role((string) $member['role']) === 'admin') {
            http_response_code(422);
            echo json_encode(['message' => 'The store owner does not need employee approval.']);

            return true;
        }
        $now = date('Y-m-d H:i:s');
        if ($action === 'approve') {
            $pdo->prepare('UPDATE store_users SET status = ?, approved_at = ?, approved_by = ?, updated_at = ? WHERE id = ?')
                ->execute(['active', $now, 'master', $now, $id]);
            souq_team_record_activity($pdo, (string) $member['store_id'], (string) $member['user_id'], (string) ($member['user_email'] ?? ''), (string) ($member['user_name'] ?? ''), 'employee_approved', $input);
            souq_team_notify_merchant($pdo, (string) $member['store_id'], 'employee_approved', 'تمت الموافقة على دخول الموظف: ' . ($member['user_email'] ?? ''));
        } else {
            $pdo->prepare('UPDATE store_users SET status = ?, updated_at = ? WHERE id = ?')->execute(['suspended', $now, $id]);
        }
        echo json_encode(['ok' => true], JSON_UNESCAPED_UNICODE);

        return true;
    }

    // GET /store/team/roles
    if ($uri === '/store/team/roles' && $method === 'GET') {
        $counts = [];
        try {
            $st = $pdo->prepare('SELECT role, COUNT(*) AS c FROM store_users WHERE store_id = ? GROUP BY role');
            $st->execute([$storeId]);
            while ($row = $st->fetch(PDO::FETCH_ASSOC)) {
                $counts[(string) $row['role']] = (int) $row['c'];
            }
        } catch (Throwable) {
            $counts = [];
        }

        $roles = [];
        foreach (souq_team_store_role_slugs() as $slug) {
            $abilities = souq_team_abilities($slug);
            $legacy = souq_team_legacy_role_key($slug);
            $roles[] = [
                'slug' => $slug,
                'label' => souq_team_role_label_en($slug),
                'label_ar' => souq_team_role_label_ar($slug),
                'description' => souq_team_role_desc_en($slug),
                'description_ar' => souq_team_role_desc_ar($slug),
                'user_count' => (int) ($counts[$slug] ?? $counts[$legacy] ?? 0),
                'permissions' => souq_team_role_permissions($pdo, $storeId, $slug),
                'system' => true,
                'locked' => $slug === 'admin',
            ];
        }

        echo json_encode([
            'data' => $roles,
            'modules' => souq_team_module_catalog(),
            'store_id' => $storeId,
        ], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if (preg_match('#^/store/team/roles/([^/]+)$#', $uri, $rm) && $method === 'PUT') {
        $slug = souq_team_normalize_role(urldecode($rm[1]));
        if ($slug === 'admin' || souq_team_role_portal($slug) !== 'store') {
            http_response_code(403);
            echo json_encode(['message' => 'The store owner role is locked and cannot be changed.']);

            return true;
        }
        $matrix = souq_team_normalize_matrix(is_array($input['permissions'] ?? null) ? $input['permissions'] : [], $slug);
        $now = date('Y-m-d H:i:s');
        try {
            $pdo->prepare(
                'INSERT INTO store_role_permissions (id, store_id, role, permissions, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE permissions = VALUES(permissions), updated_at = VALUES(updated_at)'
            )->execute([souq_team_new_id('srp'), $storeId, $slug, json_encode($matrix), $now, $now]);
        } catch (Throwable) {
            http_response_code(500);
            echo json_encode(['message' => 'Could not save role permissions.']);

            return true;
        }
        echo json_encode(['ok' => true, 'role' => $slug, 'permissions' => $matrix, 'store_id' => $storeId], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if ($uri === '/store/team/activity' && $method === 'GET') {
        $data = [];
        try {
            $st = $pdo->prepare('SELECT id, email, name, event, ip, device, location, created_at FROM store_team_activity WHERE store_id = ? ORDER BY created_at DESC LIMIT 100');
            $st->execute([$storeId]);
            $data = $st->fetchAll(PDO::FETCH_ASSOC) ?: [];
        } catch (Throwable) {
            $data = [];
        }
        echo json_encode(['data' => $data, 'store_id' => $storeId], JSON_UNESCAPED_UNICODE);

        return true;
    }

    // GET /store/team
    if ($uri === '/store/team' && $method === 'GET') {
        $q = trim((string) ($_GET['q'] ?? ''));
        $roleFilter = trim((string) ($_GET['role'] ?? ''));
        $statusFilter = trim((string) ($_GET['status'] ?? ''));

        $sql = 'SELECT su.id, su.store_id, su.user_id, su.role, su.created_at AS su_created_at, su.updated_at AS su_updated_at,
                       u.name AS user_name, u.email AS user_email, u.created_at AS user_created_at';
        if ($hasStatus) {
            $sql .= ', su.status';
        }
        $sql .= ', su.permissions, su.approved_at';
        $sql .= ' FROM store_users su
                  LEFT JOIN users u ON u.id = su.user_id
                  WHERE su.store_id = ?';
        $params = [$storeId];

        if ($q !== '') {
            $sql .= ' AND (u.name LIKE ? OR u.email LIKE ?)';
            $like = '%' . $q . '%';
            $params[] = $like;
            $params[] = $like;
        }
        if ($roleFilter !== '') {
            $norm = souq_team_normalize_role($roleFilter);
            $sql .= ' AND (su.role = ? OR su.role = ?)';
            $params[] = $norm;
            $params[] = souq_team_legacy_role_key($norm);
        }
        if ($hasStatus && $statusFilter !== '') {
            $sql .= ' AND su.status = ?';
            $params[] = $statusFilter;
        }
        $sql .= ' ORDER BY su.updated_at DESC';

        $rows = [];
        try {
            $st = $pdo->prepare($sql);
            $st->execute($params);
            $rows = $st->fetchAll(PDO::FETCH_ASSOC) ?: [];
        } catch (Throwable) {
            $rows = [];
        }

        $lastLogin = souq_team_last_login_map($pdo, array_column($rows, 'user_id'));
        $data = [];
        foreach ($rows as $row) {
            $uid = (string) ($row['user_id'] ?? '');
            $data[] = souq_team_serialize_member($row, $hasStatus, $lastLogin[$uid] ?? null);
        }

        $total = count($data);
        $active = $total;
        $pending = 0;
        $suspended = 0;
        if ($hasStatus) {
            try {
                $st = $pdo->prepare('SELECT status, COUNT(*) AS c FROM store_users WHERE store_id = ? GROUP BY status');
                $st->execute([$storeId]);
                $total = 0;
                $active = 0;
                $pending = 0;
                $suspended = 0;
                while ($row = $st->fetch(PDO::FETCH_ASSOC)) {
                    $c = (int) $row['c'];
                    $total += $c;
                    $s = (string) ($row['status'] ?? 'active');
                    if ($s === 'active') {
                        $active += $c;
                    } elseif ($s === 'pending') {
                        $pending += $c;
                    } elseif ($s === 'suspended') {
                        $suspended += $c;
                    }
                }
            } catch (Throwable) {
                // keep filtered counts
            }
        }

        echo json_encode([
            'data' => $data,
            'store_id' => $storeId,
            'meta' => [
                'total' => $total,
                'active' => $active,
                'pending' => $pending,
                'suspended' => $suspended,
            ],
        ], JSON_UNESCAPED_UNICODE);

        return true;
    }

    // POST /store/team
    if ($uri === '/store/team' && $method === 'POST') {
        $name = trim((string) ($input['name'] ?? ''));
        $email = strtolower(trim((string) ($input['email'] ?? '')));
        $roleRaw = (string) ($input['role'] ?? '');
        $role = souq_team_normalize_role($roleRaw);

        $emailErr = souq_team_email_guard($email);
        if ($name === '' || $emailErr) {
            http_response_code(422);
            echo json_encode(['message' => $emailErr ?: 'Name and valid email are required.']);

            return true;
        }
        if (!in_array($role, souq_team_assignable_roles(), true)) {
            http_response_code(422);
            echo json_encode(['message' => 'New employees stay below the store owner. Choose a staff role.']);

            return true;
        }
        $permJson = json_encode(souq_team_normalize_matrix(
            is_array($input['permissions'] ?? null) ? $input['permissions'] : souq_team_role_permissions($pdo, $storeId, $role),
            $role
        ));

        try {
            $st = $pdo->prepare('SELECT id, name, email, created_at FROM users WHERE email = ? LIMIT 1');
            $st->execute([$email]);
            $existingUser = $st->fetch(PDO::FETCH_ASSOC) ?: null;

            if ($existingUser) {
                $dup = $pdo->prepare('SELECT id FROM store_users WHERE store_id = ? AND user_id = ? LIMIT 1');
                $dup->execute([$storeId, $existingUser['id']]);
                if ($dup->fetch()) {
                    http_response_code(422);
                    echo json_encode(['message' => 'Employee already belongs to this store.']);

                    return true;
                }
                $userId = (string) $existingUser['id'];
                $userName = (string) ($existingUser['name'] ?? $name);
                $userEmail = (string) ($existingUser['email'] ?? $email);
                $userCreated = $existingUser['created_at'] ?? null;
            } else {
                $userId = souq_team_new_id('usr');
                $userName = $name;
                $userEmail = $email;
                $now = date('Y-m-d H:i:s');
                $userCreated = $now;
                $ins = $pdo->prepare(
                    'INSERT INTO users (id, name, email, password, role, email_verified_at, created_at, updated_at)
                     VALUES (?, ?, ?, ?, ?, NULL, ?, ?)'
                );
                $ins->execute([
                    $userId,
                    $userName,
                    $userEmail,
                    password_hash(bin2hex(random_bytes(20)), PASSWORD_BCRYPT),
                    $role,
                    $now,
                    $now,
                ]);
            }

            $memberId = souq_team_new_id('su');
            $now = date('Y-m-d H:i:s');
            if ($hasStatus) {
                $ins = $pdo->prepare(
                    'INSERT INTO store_users (id, store_id, user_id, role, status, permissions, created_at, updated_at)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
                );
                $ins->execute([$memberId, $storeId, $userId, $role, 'pending', $permJson, $now, $now]);
            } else {
                $ins = $pdo->prepare(
                    'INSERT INTO store_users (id, store_id, user_id, role, created_at, updated_at)
                     VALUES (?, ?, ?, ?, ?, ?)'
                );
                $ins->execute([$memberId, $storeId, $userId, $role, $now, $now]);
            }

            $memberRow = [
                'id' => $memberId,
                'store_id' => $storeId,
                'user_id' => $userId,
                'role' => $role,
                'status' => $hasStatus ? 'pending' : 'active',
                'su_created_at' => $now,
                'su_updated_at' => $now,
                'user_name' => $userName,
                'user_email' => $userEmail,
                'user_created_at' => $userCreated,
                'permissions' => $permJson,
            ];
            souq_team_record_activity($pdo, $storeId, $userId, $userEmail, $userName, 'employee_invited', $input);
            souq_team_notify_merchant($pdo, $storeId, 'employee_pending_approval', 'موظف جديد بانتظار موافقة المشرف: ' . $userEmail);

            http_response_code(201);
            echo json_encode([
                'data' => souq_team_serialize_member($memberRow, $hasStatus, null),
                'store_id' => $storeId,
            ], JSON_UNESCAPED_UNICODE);
        } catch (Throwable $e) {
            http_response_code(500);
            echo json_encode(['message' => 'Could not add employee.']);
        }

        return true;
    }

    // PATCH /store/team/{id}
    if (preg_match('#^/store/team/([^/]+)$#', $uri, $m) && $method === 'PATCH') {
        $id = $m[1];
        if ($id === 'roles' || $id === 'activity') {
            return false;
        }

        $st = $pdo->prepare(
            'SELECT su.*, u.name AS user_name, u.email AS user_email, u.created_at AS user_created_at,
                    su.created_at AS su_created_at, su.updated_at AS su_updated_at
             FROM store_users su
             LEFT JOIN users u ON u.id = su.user_id
             WHERE su.store_id = ? AND su.id = ?
             LIMIT 1'
        );
        $st->execute([$storeId, $id]);
        $member = $st->fetch(PDO::FETCH_ASSOC);
        if (!$member) {
            http_response_code(404);
            echo json_encode(['message' => 'Employee not found.']);

            return true;
        }
        if (souq_team_normalize_role((string) ($member['role'] ?? '')) === 'admin') {
            http_response_code(403);
            echo json_encode(['message' => 'The store owner account cannot be changed.']);

            return true;
        }

        $sets = [];
        $params = [];
        if (isset($input['role'])) {
            $role = souq_team_normalize_role((string) $input['role']);
            if (!in_array($role, souq_team_assignable_roles(), true)) {
                http_response_code(422);
                echo json_encode(['message' => 'Invalid store role.']);

                return true;
            }
            $sets[] = 'role = ?';
            $params[] = $role;
            $member['role'] = $role;
        }
        if ($hasStatus && isset($input['status'])) {
            $status = strtolower(trim((string) $input['status']));
            if (!in_array($status, ['active', 'pending', 'suspended'], true)) {
                http_response_code(422);
                echo json_encode(['message' => 'Invalid status.']);

                return true;
            }
            $sets[] = 'status = ?';
            $params[] = $status;
            $member['status'] = $status;
            if ($status === 'active') {
                $alreadyApproved = !empty($member['approved_at']);
                if (!$alreadyApproved) {
                    http_response_code(403);
                    echo json_encode(['message' => 'Master admin must approve this employee once before login.']);

                    return true;
                }
            }
        }
        if (isset($input['permissions']) && is_array($input['permissions'])) {
            $permJson = json_encode(souq_team_normalize_matrix($input['permissions'], (string) $member['role']));
            $sets[] = 'permissions = ?';
            $params[] = $permJson;
            $member['permissions'] = $permJson;
        }

        $now = date('Y-m-d H:i:s');
        if ($sets !== []) {
            $sets[] = 'updated_at = ?';
            $params[] = $now;
            $params[] = $storeId;
            $params[] = $id;
            $pdo->prepare('UPDATE store_users SET ' . implode(', ', $sets) . ' WHERE store_id = ? AND id = ?')
                ->execute($params);
            $member['su_updated_at'] = $now;
        }

        if (isset($input['name']) && trim((string) $input['name']) !== '') {
            $newName = trim((string) $input['name']);
            $pdo->prepare('UPDATE users SET name = ?, updated_at = ? WHERE id = ?')
                ->execute([$newName, $now, $member['user_id']]);
            $member['user_name'] = $newName;
        }

        $last = souq_team_last_login_map($pdo, [(string) $member['user_id']]);
        echo json_encode([
            'data' => souq_team_serialize_member($member, $hasStatus, $last[(string) $member['user_id']] ?? null),
            'store_id' => $storeId,
        ], JSON_UNESCAPED_UNICODE);

        return true;
    }

    // DELETE /store/team/{id}
    if (preg_match('#^/store/team/([^/]+)$#', $uri, $m) && $method === 'DELETE') {
        $id = $m[1];
        if ($id === 'roles') {
            return false;
        }

        $st = $pdo->prepare('SELECT id, user_id, role FROM store_users WHERE store_id = ? AND id = ? LIMIT 1');
        $st->execute([$storeId, $id]);
        $member = $st->fetch(PDO::FETCH_ASSOC);
        if (!$member) {
            http_response_code(404);
            echo json_encode(['message' => 'Employee not found.']);

            return true;
        }
        if (souq_team_normalize_role((string) ($member['role'] ?? '')) === 'admin') {
            http_response_code(403);
            echo json_encode(['message' => 'The store owner cannot be removed.']);

            return true;
        }

        $pdo->prepare('DELETE FROM store_users WHERE store_id = ? AND id = ?')->execute([$storeId, $id]);
        echo json_encode(['ok' => true, 'store_id' => $storeId], JSON_UNESCAPED_UNICODE);

        return true;
    }

    return false;
}
