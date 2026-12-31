<?php

declare(strict_types=1);

/** Dual-path mirror of App\Support\StoreTeamCatalog */

function souq_team_modules(): array
{
    return [
        ['id' => 'dashboard', 'label' => 'Dashboard', 'label_ar' => 'لوحة التحكم', 'group' => 'core'],
        ['id' => 'pages', 'label' => 'Store Pages', 'label_ar' => 'صفحات المتجر', 'group' => 'core'],
        ['id' => 'products', 'label' => 'Products', 'label_ar' => 'المنتجات', 'group' => 'catalog'],
        ['id' => 'media', 'label' => 'Media Library', 'label_ar' => 'مكتبة الوسائط', 'group' => 'catalog'],
        ['id' => 'categories', 'label' => 'Categories', 'label_ar' => 'التصنيفات', 'group' => 'catalog'],
        ['id' => 'brands', 'label' => 'Brands', 'label_ar' => 'العلامات', 'group' => 'catalog'],
        ['id' => 'inventory', 'label' => 'Inventory', 'label_ar' => 'المخزون', 'group' => 'catalog'],
        ['id' => 'orders', 'label' => 'Orders', 'label_ar' => 'الطلبات', 'group' => 'sales'],
        ['id' => 'invoices', 'label' => 'Invoices', 'label_ar' => 'الفواتير', 'group' => 'sales'],
        ['id' => 'payments', 'label' => 'Payments', 'label_ar' => 'المدفوعات', 'group' => 'sales'],
        ['id' => 'customers', 'label' => 'Customers', 'label_ar' => 'العملاء', 'group' => 'sales'],
        ['id' => 'shipping', 'label' => 'Shipping', 'label_ar' => 'الشحن', 'group' => 'sales'],
        ['id' => 'marketing', 'label' => 'Marketing', 'label_ar' => 'التسويق', 'group' => 'growth'],
        ['id' => 'coupons', 'label' => 'Coupons', 'label_ar' => 'الكوبونات', 'group' => 'growth'],
        ['id' => 'loyalty', 'label' => 'Loyalty', 'label_ar' => 'الولاء', 'group' => 'growth'],
        ['id' => 'campaigns', 'label' => 'Campaigns', 'label_ar' => 'الحملات', 'group' => 'growth'],
        ['id' => 'whatsapp', 'label' => 'WhatsApp / Messaging', 'label_ar' => 'واتساب والمراسلة', 'group' => 'growth'],
        ['id' => 'social', 'label' => 'Social Publishing', 'label_ar' => 'النشر الاجتماعي', 'group' => 'growth'],
        ['id' => 'seo', 'label' => 'SEO', 'label_ar' => 'تحسين محركات البحث', 'group' => 'growth'],
        ['id' => 'blog', 'label' => 'Blog', 'label_ar' => 'المدونة', 'group' => 'growth'],
        ['id' => 'reports', 'label' => 'Reports', 'label_ar' => 'التقارير', 'group' => 'insights'],
        ['id' => 'analytics', 'label' => 'Analytics', 'label_ar' => 'التحليلات', 'group' => 'insights'],
        ['id' => 'growth-advisor', 'label' => 'Growth Advisor', 'label_ar' => 'مستشار النمو', 'group' => 'insights'],
        ['id' => 'canva', 'label' => 'Design Studio', 'label_ar' => 'استوديو التصميم', 'group' => 'design'],
        ['id' => 'themes', 'label' => 'Themes', 'label_ar' => 'القوالب', 'group' => 'design'],
        ['id' => 'appstore', 'label' => 'App Market', 'label_ar' => 'سوق التطبيقات', 'group' => 'design'],
        ['id' => 'ai-media', 'label' => 'AI Tools', 'label_ar' => 'أدوات الذكاء', 'group' => 'design'],
        ['id' => 'mobile-app', 'label' => 'Mobile App', 'label_ar' => 'تطبيق الجوال', 'group' => 'design'],
        ['id' => 'kyc', 'label' => 'KYC', 'label_ar' => 'توثيق المتجر', 'group' => 'admin'],
        ['id' => 'hosting', 'label' => 'Store Domain', 'label_ar' => 'نطاق المتجر', 'group' => 'admin'],
        ['id' => 'settings', 'label' => 'Store Settings', 'label_ar' => 'إعدادات المتجر', 'group' => 'admin'],
        ['id' => 'employees', 'label' => 'Employees', 'label_ar' => 'الموظفون', 'group' => 'admin'],
        ['id' => 'roles-permissions', 'label' => 'Roles & Permissions', 'label_ar' => 'الأدوار والصلاحيات', 'group' => 'admin'],
        ['id' => 'notifications', 'label' => 'Notifications', 'label_ar' => 'الإشعارات', 'group' => 'admin'],
    ];
}

function souq_team_module_ids(): array
{
    return array_map(static fn ($m) => $m['id'], souq_team_modules());
}

function souq_team_assignable_roles(): array
{
    return ['manager', 'developer', 'seo', 'marketing', 'content', 'sales', 'support'];
}

function souq_team_empty_cell(): array
{
    return ['view' => false, 'create' => false, 'edit' => false, 'delete' => false];
}

function souq_team_email_guard(string $raw): ?string
{
    $email = strtolower(trim(preg_replace('/[\x{200E}\x{200F}\x{202A}-\x{202E}]/u', '', $raw) ?? $raw));
    if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        return 'A valid real email is required.';
    }
    $domain = strtolower((string) substr(strrchr($email, '@') ?: '', 1));
    $blocked = [
        'mailinator.com', 'guerrillamail.com', 'tempmail.com', 'temp-mail.org', '10minutemail.com',
        'yopmail.com', 'trashmail.com', 'getnada.com', 'maildrop.cc', 'example.com', 'example.org',
        'test.com', 'localhost', 'invalid', 'email.invalid',
    ];
    if ($domain === '' || in_array($domain, $blocked, true)) {
        return 'Temporary / fake email addresses are not allowed. Use a real email.';
    }
    $local = strstr($email, '@', true) ?: '';
    if (preg_match('/^(test|fake|asdf|qwerty|xxx|noreply|no-reply|dummy)(\+|$)/i', $local)) {
        return 'This email looks invalid. Please use a real address.';
    }

    return null;
}

function souq_team_device_label(?string $ua): string
{
    $ua = (string) $ua;
    $os = 'Unknown device';
    if (stripos($ua, 'Android') !== false) {
        $os = 'Android';
    } elseif (stripos($ua, 'iPhone') !== false || stripos($ua, 'iPad') !== false) {
        $os = 'iPhone / iPad';
    } elseif (stripos($ua, 'Windows') !== false) {
        $os = 'Windows';
    } elseif (stripos($ua, 'Mac OS') !== false || stripos($ua, 'Macintosh') !== false) {
        $os = 'Mac';
    } elseif (stripos($ua, 'Linux') !== false) {
        $os = 'Linux';
    }
    $browser = 'Browser';
    if (stripos($ua, 'Edg/') !== false) {
        $browser = 'Edge';
    } elseif (stripos($ua, 'Chrome/') !== false) {
        $browser = 'Chrome';
    } elseif (stripos($ua, 'Firefox/') !== false) {
        $browser = 'Firefox';
    } elseif (stripos($ua, 'Safari/') !== false) {
        $browser = 'Safari';
    }

    return $os . ' · ' . $browser;
}

function souq_team_default_matrix(string $role): array
{
    $role = souq_team_normalize_role($role);
    $out = [];
    foreach (souq_team_module_ids() as $id) {
        $out[$id] = souq_team_empty_cell();
    }
    $owner = in_array($role, ['admin', 'super_admin'], true);
    $manager = $role === 'manager';
    foreach (souq_team_module_ids() as $id) {
        $view = true;
        $write = $owner || $manager;
        if ($role === 'content') {
            $view = in_array($id, ['dashboard', 'products', 'media', 'categories', 'brands', 'inventory', 'themes', 'seo', 'canva', 'pages'], true);
            $write = in_array($id, ['products', 'media', 'categories', 'brands', 'inventory', 'themes', 'canva', 'pages'], true);
        } elseif ($role === 'sales') {
            $view = in_array($id, ['dashboard', 'orders', 'invoices', 'customers', 'payments', 'shipping', 'products'], true);
            $write = in_array($id, ['orders', 'invoices', 'customers'], true);
        } elseif ($role === 'marketing') {
            $view = in_array($id, ['dashboard', 'marketing', 'coupons', 'loyalty', 'campaigns', 'social', 'whatsapp', 'blog', 'reports', 'analytics', 'products', 'customers'], true);
            $write = in_array($id, ['marketing', 'coupons', 'loyalty', 'campaigns', 'social', 'whatsapp', 'blog'], true);
        } elseif ($role === 'seo') {
            $view = in_array($id, ['dashboard', 'seo', 'blog', 'pages', 'analytics', 'reports', 'products'], true);
            $write = in_array($id, ['seo', 'blog', 'pages'], true);
        } elseif ($role === 'developer') {
            $view = in_array($id, ['dashboard', 'themes', 'pages', 'seo', 'settings', 'hosting', 'appstore', 'canva', 'media'], true);
            $write = in_array($id, ['themes', 'pages', 'seo', 'settings', 'canva', 'media'], true);
        } elseif ($role === 'support') {
            $view = in_array($id, ['dashboard', 'orders', 'customers', 'whatsapp', 'notifications', 'products'], true);
            $write = in_array($id, ['orders', 'customers', 'whatsapp'], true);
        }
        if (in_array($id, ['employees', 'roles-permissions'], true) && !$owner) {
            $view = $manager;
            $write = false;
        }
        $readOnly = in_array($id, ['dashboard', 'reports', 'analytics', 'growth-advisor'], true);
        $out[$id] = [
            'view' => $owner ? true : $view,
            'create' => $owner ? !$readOnly : $write,
            'edit' => $owner ? !$readOnly : $write,
            'delete' => $owner && !$readOnly,
        ];
    }
    if (!$owner) {
        foreach ($out as $id => $cell) {
            $out[$id]['delete'] = false;
            if ($manager && in_array($id, ['employees', 'roles-permissions', 'kyc', 'hosting', 'settings'], true)) {
                $out[$id]['create'] = false;
                $out[$id]['edit'] = false;
            }
        }
    }

    return $out;
}

function souq_team_normalize_matrix($raw, string $role): array
{
    $base = souq_team_default_matrix($role);
    if (!is_array($raw) || $raw === []) {
        return $base;
    }
    foreach (souq_team_module_ids() as $id) {
        $cell = is_array($raw[$id] ?? null) ? $raw[$id] : [];
        $base[$id] = [
            'view' => (bool) ($cell['view'] ?? $base[$id]['view']),
            'create' => (bool) ($cell['create'] ?? $base[$id]['create']),
            'edit' => (bool) ($cell['edit'] ?? $base[$id]['edit']),
            'delete' => (bool) ($cell['delete'] ?? $base[$id]['delete']),
        ];
        if (!$base[$id]['view']) {
            $base[$id]['create'] = false;
            $base[$id]['edit'] = false;
            $base[$id]['delete'] = false;
        }
    }
    $role = souq_team_normalize_role($role);
    if (!in_array($role, ['admin', 'super_admin'], true)) {
        foreach ($base as $id => $cell) {
            $base[$id]['delete'] = false;
            if ($role === 'manager' && in_array($id, ['employees', 'roles-permissions', 'kyc', 'hosting', 'settings'], true)) {
                $base[$id]['create'] = false;
                $base[$id]['edit'] = false;
            }
        }
    }

    return $base;
}

function souq_team_abilities_from_matrix(array $matrix): array
{
    $map = [
        'products' => 'products', 'media' => 'products', 'categories' => 'products', 'brands' => 'products', 'inventory' => 'products',
        'orders' => 'orders', 'invoices' => 'orders', 'customers' => 'customers',
        'customer-engagement' => 'customers', 'customer-questions' => 'customers', 'customer-reviews' => 'customers',
        'marketing' => 'coupons', 'coupons' => 'coupons', 'loyalty' => 'coupons', 'campaigns' => 'coupons',
        'shipping' => 'shipping', 'seo' => 'seo', 'blog' => 'seo',
        'themes' => 'themes', 'canva' => 'themes', 'appstore' => 'themes', 'ai-media' => 'themes', 'mobile-app' => 'settings', 'pages' => 'themes',
        'settings' => 'settings', 'payments' => 'settings', 'hosting' => 'settings', 'kyc' => 'settings', 'whatsapp' => 'settings', 'notifications' => 'settings',
        'employees' => 'team', 'roles-permissions' => 'team',
        'reports' => 'analytics', 'analytics' => 'analytics', 'dashboard' => 'analytics', 'growth-advisor' => 'analytics', 'social' => 'analytics',
    ];
    $out = [];
    foreach ($matrix as $id => $cell) {
        $mod = $map[$id] ?? null;
        if (!$mod) {
            continue;
        }
        if (!empty($cell['view'])) {
            $out[] = $mod . '.read';
        }
        if (!empty($cell['create']) || !empty($cell['edit'])) {
            $out[] = $mod . '.write';
        }
    }

    return array_values(array_unique($out));
}

function souq_team_ensure_schema(PDO $pdo): void
{
    static $done = [];
    $pdoKey = spl_object_id($pdo);
    if (!empty($done[$pdoKey])) {
        return;
    }
    $isSqlite = strtolower((string) $pdo->getAttribute(PDO::ATTR_DRIVER_NAME)) === 'sqlite';
    $marker = __DIR__ . '/data/.team_schema_v1';
    if (!$isSqlite && is_file($marker)) {
        $done[$pdoKey] = true;

        return;
    }
    try {
        $pdo->exec("ALTER TABLE `store_users` ADD COLUMN `permissions` JSON NULL");
    } catch (Throwable) {
    }
    try {
        $pdo->exec("ALTER TABLE `store_users` ADD COLUMN `approved_at` TIMESTAMP NULL");
    } catch (Throwable) {
    }
    try {
        $pdo->exec("ALTER TABLE `store_users` ADD COLUMN `approved_by` VARCHAR(190) NULL");
    } catch (Throwable) {
    }
    try {
        $pdo->exec("CREATE TABLE IF NOT EXISTS `store_role_permissions` (
            `id` VARCHAR(64) NOT NULL PRIMARY KEY,
            `store_id` VARCHAR(64) NOT NULL,
            `role` VARCHAR(64) NOT NULL,
            `permissions` JSON NOT NULL,
            `created_at` TIMESTAMP NULL,
            `updated_at` TIMESTAMP NULL,
            UNIQUE KEY `srp_store_role` (`store_id`, `role`)
        )");
    } catch (Throwable) {
    }
    try {
        $pdo->exec("CREATE TABLE IF NOT EXISTS `store_portal_sessions` (
            `id` VARCHAR(64) NOT NULL PRIMARY KEY,
            `token_hash` CHAR(64) NOT NULL,
            `store_id` VARCHAR(64) NOT NULL,
            `user_id` VARCHAR(64) NULL,
            `email` VARCHAR(190) NOT NULL,
            `role` VARCHAR(64) NOT NULL,
            `revoked_at` TIMESTAMP NULL,
            `created_at` TIMESTAMP NULL,
            `updated_at` TIMESTAMP NULL,
            UNIQUE KEY `sps_token_hash` (`token_hash`),
            KEY `sps_store_email` (`store_id`, `email`)
        )");
    } catch (Throwable) {
    }
    try {
        $pdo->exec("CREATE TABLE IF NOT EXISTS `store_team_activity` (
            `id` VARCHAR(64) NOT NULL PRIMARY KEY,
            `store_id` VARCHAR(64) NOT NULL,
            `user_id` VARCHAR(64) NULL,
            `email` VARCHAR(190) NULL,
            `name` VARCHAR(120) NULL,
            `event` VARCHAR(64) NOT NULL,
            `ip` VARCHAR(64) NULL,
            `device` VARCHAR(190) NULL,
            `location` VARCHAR(190) NULL,
            `user_agent` TEXT NULL,
            `meta` JSON NULL,
            `created_at` TIMESTAMP NULL,
            `updated_at` TIMESTAMP NULL,
            KEY `sta_store_created` (`store_id`, `created_at`)
        )");
    } catch (Throwable) {
    }
    if (!$isSqlite) {
        if (!is_dir(__DIR__ . '/data')) {
            @mkdir(__DIR__ . '/data', 0775, true);
        }
        @file_put_contents($marker, (string) time());
    }
    $done[$pdoKey] = true;
}

function souq_team_role_permissions(PDO $pdo, string $storeId, string $role): array
{
    $role = souq_team_normalize_role($role);
    try {
        $st = $pdo->prepare('SELECT permissions FROM store_role_permissions WHERE store_id = ? AND role = ? LIMIT 1');
        $st->execute([$storeId, $role]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        if ($row) {
            $decoded = json_decode((string) $row['permissions'], true);

            return souq_team_normalize_matrix(is_array($decoded) ? $decoded : null, $role);
        }
    } catch (Throwable) {
    }

    return souq_team_default_matrix($role);
}

function souq_team_record_activity(PDO $pdo, string $storeId, ?string $userId, string $email, string $name, string $event, array $input = []): void
{
    souq_team_ensure_schema($pdo);
    $ua = (string) ($_SERVER['HTTP_USER_AGENT'] ?? '');
    $tz = trim((string) ($input['timezone'] ?? $_SERVER['HTTP_X_CLIENT_TIMEZONE'] ?? ''));
    $country = trim((string) ($_SERVER['HTTP_CF_IPCOUNTRY'] ?? ''));
    $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
    $loc = array_values(array_filter([
        ($country !== '' && $country !== 'XX') ? $country : null,
        $tz !== '' ? $tz : null,
    ]));
    if ($loc === [] && $ip !== '') {
        $loc[] = $ip;
    }
    try {
        $pdo->prepare(
            'INSERT INTO store_team_activity (id, store_id, user_id, email, name, event, ip, device, location, user_agent, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )->execute([
            souq_team_new_id('sta'),
            $storeId,
            $userId,
            $email,
            $name,
            $event,
            $ip !== '' ? $ip : null,
            souq_team_device_label($ua),
            $loc !== [] ? implode(' · ', $loc) : null,
            $ua !== '' ? substr($ua, 0, 500) : null,
            date('Y-m-d H:i:s'),
            date('Y-m-d H:i:s'),
        ]);
    } catch (Throwable) {
    }
}

function souq_team_notify_merchant(PDO $pdo, string $storeId, string $event, string $preview): void
{
    try {
        if (function_exists('souq_ensure_notification_deliveries_table')) {
            souq_ensure_notification_deliveries_table($pdo);
        }
        $pdo->prepare(
            'INSERT INTO notification_deliveries (id, store_id, event, channel, audience, recipient, status, provider, preview, merchant_read, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)'
        )->execute([
            souq_team_new_id('nd'),
            $storeId,
            $event,
            'in_app',
            'merchant',
            'store-admin',
            'recorded',
            'store_team',
            $preview,
            date('Y-m-d H:i:s'),
            date('Y-m-d H:i:s'),
        ]);
    } catch (Throwable) {
    }
}

function souq_team_find_membership_by_email(PDO $pdo, string $email, string $storeId = ''): ?array
{
    $email = strtolower(trim($email));
    if ($email === '') {
        return null;
    }
    try {
        $sql = 'SELECT su.*, u.name AS user_name, u.email AS user_email
                FROM store_users su
                INNER JOIN users u ON u.id = su.user_id
                WHERE LOWER(u.email) = ?';
        $params = [$email];
        if ($storeId !== '') {
            $sql .= ' AND su.store_id = ?';
            $params[] = $storeId;
        }
        $sql .= ' ORDER BY su.created_at ASC LIMIT 1';
        $st = $pdo->prepare($sql);
        $st->execute($params);
        $row = $st->fetch(PDO::FETCH_ASSOC);

        return $row ?: null;
    } catch (Throwable) {
        return null;
    }
}

function souq_store_session_token_from_request(): string
{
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
    if (!preg_match('/^Bearer\s+(\S+)/i', $auth, $m)) {
        return '';
    }

    return trim((string) $m[1]);
}

function souq_store_session_register(PDO $pdo, string $token, string $storeId, ?string $userId, string $email, string $role): void
{
    $token = trim($token);
    $storeId = trim($storeId);
    $email = strtolower(trim($email));
    if ($token === '' || $storeId === '' || $email === '') {
        return;
    }
    souq_team_ensure_schema($pdo);
    $now = date('Y-m-d H:i:s');
    try {
        $pdo->prepare(
            'INSERT INTO store_portal_sessions (id, token_hash, store_id, user_id, email, role, revoked_at, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?)'
        )->execute([
            'sps_' . bin2hex(random_bytes(8)),
            hash('sha256', $token),
            $storeId,
            $userId,
            $email,
            $role,
            $now,
            $now,
        ]);
    } catch (Throwable) {
    }
}

/** @return array<string, mixed>|null */
function souq_store_session_lookup(PDO $pdo, string $token): ?array
{
    $token = trim($token);
    if ($token === '' || str_starts_with($token, 'mock-') || str_starts_with($token, 'sf|')) {
        return null;
    }
    souq_team_ensure_schema($pdo);
    try {
        $st = $pdo->prepare('SELECT * FROM store_portal_sessions WHERE token_hash = ? AND revoked_at IS NULL LIMIT 1');
        $st->execute([hash('sha256', $token)]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            // Fallback: authenticate verified Laravel Sanctum personal_access_tokens (`{id}|{secret}`)
            if (str_contains($token, '|')) {
                [$patId, $patSecret] = explode('|', $token, 2);
                if (ctype_digit($patId) && trim($patSecret) !== '') {
                    try {
                        $stPat = $pdo->prepare('SELECT id, tokenable_id, name, token, abilities, expires_at FROM personal_access_tokens WHERE id = ? LIMIT 1');
                        $stPat->execute([(int) $patId]);
                        $pat = $stPat->fetch(PDO::FETCH_ASSOC);
                        if (is_array($pat)) {
                            $exp = (string) ($pat['expires_at'] ?? '');
                            $notExpired = $exp === '' || strtotime($exp) > time();
                            $expectedHash = (string) ($pat['token'] ?? '');
                            if ($notExpired && $expectedHash !== '' && hash_equals($expectedHash, hash('sha256', $patSecret))) {
                                $abilities = json_decode((string) ($pat['abilities'] ?? '[]'), true);
                                $abilities = is_array($abilities) ? array_map('strval', $abilities) : [];
                                $boundStore = '';
                                $isMaster = false;
                                foreach ($abilities as $ab) {
                                    if ($ab === 'portal:master' || $ab === 'master:*') {
                                        $isMaster = true;
                                    } elseif (str_starts_with($ab, 'store:')) {
                                        $boundStore = substr($ab, 6);
                                    }
                                }
                                $userId = (string) ($pat['tokenable_id'] ?? '');
                                $userEmail = '';
                                $userName = '';
                                $userRole = $isMaster ? 'super_admin' : 'admin';
                                if ($userId !== '') {
                                    try {
                                        $stU = $pdo->prepare('SELECT id, name, email, role FROM users WHERE id = ? LIMIT 1');
                                        $stU->execute([$userId]);
                                        $u = $stU->fetch(PDO::FETCH_ASSOC);
                                        if (is_array($u)) {
                                            $userEmail = strtolower(trim((string) ($u['email'] ?? '')));
                                            $userName = trim((string) ($u['name'] ?? ''));
                                            $rawRole = strtolower(trim((string) ($u['role'] ?? '')));
                                            if (in_array($rawRole, ['super_admin', 'master_admin', 'superadmin'], true)) {
                                                $isMaster = true;
                                                $userRole = 'super_admin';
                                            } elseif ($rawRole !== '') {
                                                $userRole = $rawRole;
                                            }
                                        }
                                    } catch (Throwable) {
                                    }
                                }
                                if ($isMaster) {
                                    return [
                                        'id' => 'pat_' . $pat['id'],
                                        'store_id' => '',
                                        'user_id' => $userId,
                                        'email' => $userEmail,
                                        'name' => $userName,
                                        'role' => 'super_admin',
                                        'status' => 'active',
                                    ];
                                }
                                if ($boundStore !== '') {
                                    $member = $userEmail !== '' ? souq_team_find_membership_by_email($pdo, $userEmail, $boundStore) : null;
                                    $resolvedRole = $member
                                        ? strtolower(trim((string) ($member['role'] ?? $userRole)))
                                        : (in_array($userRole, ['store_owner', 'owner', 'store_admin', 'admin'], true) ? 'admin' : $userRole);
                                    return [
                                        'id' => 'pat_' . $pat['id'],
                                        'store_id' => $boundStore,
                                        'user_id' => (string) ($member['user_id'] ?? $userId),
                                        'email' => $userEmail,
                                        'name' => $userName,
                                        'role' => $resolvedRole,
                                        'status' => 'active',
                                    ];
                                }
                            }
                        }
                    } catch (Throwable) {
                    }
                }
            }

            return null;
        }
        $email = strtolower(trim((string) ($row['email'] ?? '')));
        $storeId = (string) ($row['store_id'] ?? '');
        $member = souq_team_find_membership_by_email($pdo, $email, $storeId);
        if (!$member) {
            $stStore = $pdo->prepare('SELECT email FROM stores WHERE id = ? LIMIT 1');
            $stStore->execute([$storeId]);
            $ownerEmail = strtolower(trim((string) ($stStore->fetchColumn() ?: '')));
            if ($ownerEmail === '' || $ownerEmail !== $email) {
                return null;
            }
            $row['role'] = 'admin';
            $row['status'] = 'active';

            return $row;
        }
        $role = strtolower(trim((string) ($member['role'] ?? $row['role'] ?? 'support')));
        if (in_array($role, ['admin', 'store_owner', 'owner', 'storeowner', 'store_admin'], true)) {
            $role = 'admin';
        }
        $status = strtolower((string) ($member['status'] ?? 'active'));
        if ($role !== 'admin' && in_array($status, ['pending', 'suspended'], true)) {
            return null;
        }
        $row['role'] = $role;
        $row['status'] = $status;
        $row['user_id'] = (string) ($member['user_id'] ?? $row['user_id'] ?? '');

        return $row;
    } catch (Throwable) {
        return null;
    }
}

function souq_store_request_store_id(): string
{
    $h = trim((string) ($_SERVER['HTTP_X_STORE_ID'] ?? ''));
    if ($h !== '') {
        return $h;
    }
    $q = trim((string) ($_GET['store_id'] ?? $_GET['storeId'] ?? ''));

    return $q;
}

function souq_require_bound_store_session(?PDO $pdo = null, string $storeId = ''): bool
{
    if (!$pdo instanceof PDO) {
        $pdo = $GLOBALS['souq_pdo'] ?? null;
    }
    $token = souq_store_session_token_from_request();
    if ($token === '' || !$pdo instanceof PDO) {
        http_response_code(401);
        echo json_encode(['message' => 'Merchant session required.', 'message_ar' => 'يلزم تسجيل دخول التاجر.']);

        return false;
    }
    $session = souq_store_session_lookup($pdo, $token);
    if (!$session) {
        http_response_code(401);
        echo json_encode(['message' => 'Merchant session required.', 'message_ar' => 'يلزم تسجيل دخول التاجر.']);

        return false;
    }
    $want = trim($storeId) !== '' ? trim($storeId) : souq_store_request_store_id();
    $sessionRole = strtolower(trim((string) ($session['role'] ?? '')));
    $isSuperAdmin = in_array($sessionRole, ['super_admin', 'master_admin', 'superadmin'], true);
    if (!$isSuperAdmin && $want !== '' && (string) ($session['store_id'] ?? '') !== $want) {
        http_response_code(403);
        echo json_encode(['message' => 'This session is isolated to its own store.', 'message_ar' => 'هذه الجلسة لهذا المتجر فقط.']);

        return false;
    }
    $GLOBALS['souq_store_session'] = $session;

    return true;
}
