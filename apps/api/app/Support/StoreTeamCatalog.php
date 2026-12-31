<?php

namespace App\Support;

/**
 * Store employees: sidebar pages + functions, hierarchy, real-email gate.
 * store_id isolated · zero mock.
 */
final class StoreTeamCatalog
{
    /** @return list<array{id: string, label: string, label_ar: string, group: string}> */
    public static function modules(): array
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

    /** @return list<string> */
    public static function moduleIds(): array
    {
        return array_map(static fn (array $m) => $m['id'], self::modules());
    }

    /** @return list<string> */
    public static function assignableRoles(): array
    {
        return ['manager', 'developer', 'seo', 'marketing', 'content', 'sales', 'support'];
    }

    public static function isOwnerRole(string $role): bool
    {
        return Roles::normalize($role) === Roles::ADMIN;
    }

    public static function isAssignableRole(string $role): bool
    {
        return in_array(Roles::normalize($role), self::assignableRoles(), true);
    }

    /** @return array{view: bool, create: bool, edit: bool, delete: bool} */
    public static function emptyCell(): array
    {
        return ['view' => false, 'create' => false, 'edit' => false, 'delete' => false];
    }

    /**
     * @param  array<string, mixed>|null  $raw
     * @return array<string, array{view: bool, create: bool, edit: bool, delete: bool}>
     */
    public static function normalizeMatrix(?array $raw, string $role): array
    {
        $base = self::defaultMatrix($role);
        if (! is_array($raw) || $raw === []) {
            return $base;
        }
        foreach (self::moduleIds() as $id) {
            $cell = is_array($raw[$id] ?? null) ? $raw[$id] : [];
            $base[$id] = [
                'view' => (bool) ($cell['view'] ?? $base[$id]['view']),
                'create' => (bool) ($cell['create'] ?? $base[$id]['create']),
                'edit' => (bool) ($cell['edit'] ?? $base[$id]['edit']),
                'delete' => (bool) ($cell['delete'] ?? $base[$id]['delete']),
            ];
            if (! $base[$id]['view']) {
                $base[$id]['create'] = false;
                $base[$id]['edit'] = false;
                $base[$id]['delete'] = false;
            }
        }

        return self::applyRoleCaps($base, $role);
    }

    /**
     * @return array<string, array{view: bool, create: bool, edit: bool, delete: bool}>
     */
    public static function defaultMatrix(string $role): array
    {
        $role = Roles::normalize($role);
        $out = [];
        foreach (self::moduleIds() as $id) {
            $out[$id] = self::emptyCell();
        }

        $allWrite = in_array($role, [Roles::ADMIN, Roles::SUPER_ADMIN], true);
        $manager = $role === Roles::MANAGER;
        $readHeavy = in_array($role, [Roles::SUPPORT, Roles::SEO, Roles::VIEWER], true);

        foreach (self::moduleIds() as $id) {
            $view = true;
            $write = $allWrite || $manager;
            if ($role === Roles::CONTENT) {
                $view = in_array($id, ['dashboard', 'products', 'media', 'categories', 'brands', 'inventory', 'themes', 'seo', 'canva', 'pages'], true);
                $write = in_array($id, ['products', 'media', 'categories', 'brands', 'inventory', 'themes', 'canva', 'pages'], true);
            } elseif ($role === Roles::SALES) {
                $view = in_array($id, ['dashboard', 'orders', 'invoices', 'customers', 'payments', 'shipping', 'products'], true);
                $write = in_array($id, ['orders', 'invoices', 'customers'], true);
            } elseif ($role === Roles::MARKETING) {
                $view = in_array($id, ['dashboard', 'marketing', 'coupons', 'loyalty', 'campaigns', 'social', 'whatsapp', 'blog', 'reports', 'analytics', 'products', 'customers'], true);
                $write = in_array($id, ['marketing', 'coupons', 'loyalty', 'campaigns', 'social', 'whatsapp', 'blog'], true);
            } elseif ($role === Roles::SEO) {
                $view = in_array($id, ['dashboard', 'seo', 'blog', 'pages', 'analytics', 'reports', 'products'], true);
                $write = in_array($id, ['seo', 'blog', 'pages'], true);
            } elseif ($role === Roles::DEVELOPER) {
                $view = in_array($id, ['dashboard', 'themes', 'pages', 'seo', 'settings', 'hosting', 'appstore', 'canva', 'media'], true);
                $write = in_array($id, ['themes', 'pages', 'seo', 'settings', 'canva', 'media'], true);
            } elseif ($role === Roles::SUPPORT) {
                $view = in_array($id, ['dashboard', 'orders', 'customers', 'whatsapp', 'notifications', 'products'], true);
                $write = in_array($id, ['orders', 'customers', 'whatsapp'], true);
            } elseif ($readHeavy) {
                $write = false;
            }

            if (in_array($id, ['employees', 'roles-permissions'], true) && $role !== Roles::ADMIN && $role !== Roles::SUPER_ADMIN) {
                $view = $role === Roles::MANAGER;
                $write = false;
            }
            if (in_array($id, ['kyc', 'hosting', 'settings'], true) && ! $allWrite && ! $manager && $role !== Roles::DEVELOPER) {
                if ($role !== Roles::DEVELOPER) {
                    $write = $write && $id === 'settings' && $role === Roles::DEVELOPER;
                }
            }

            $out[$id] = [
                'view' => $view,
                'create' => $write,
                'edit' => $write,
                'delete' => $allWrite && ! in_array($id, ['dashboard', 'reports', 'analytics'], true),
            ];
        }

        if ($allWrite) {
            foreach (self::moduleIds() as $id) {
                $readOnly = in_array($id, ['dashboard', 'reports', 'analytics', 'growth-advisor'], true);
                $out[$id] = [
                    'view' => true,
                    'create' => ! $readOnly,
                    'edit' => ! $readOnly,
                    'delete' => ! $readOnly,
                ];
            }
        }

        return self::applyRoleCaps($out, $role);
    }

    /**
     * @param  array<string, array{view: bool, create: bool, edit: bool, delete: bool}>  $matrix
     * @return array<string, array{view: bool, create: bool, edit: bool, delete: bool}>
     */
    public static function applyRoleCaps(array $matrix, string $role): array
    {
        $role = Roles::normalize($role);
        if ($role === Roles::ADMIN || $role === Roles::SUPER_ADMIN) {
            return $matrix;
        }
        foreach ($matrix as $id => $cell) {
            $matrix[$id]['delete'] = false;
            if ($role === Roles::MANAGER && in_array($id, ['employees', 'roles-permissions', 'kyc', 'hosting', 'settings'], true)) {
                $matrix[$id]['create'] = false;
                $matrix[$id]['edit'] = false;
            }
        }

        return $matrix;
    }

    /**
     * @param  array<string, array{view: bool, create: bool, edit: bool, delete: bool}>  $matrix
     * @return list<string>
     */
    public static function abilitiesFromMatrix(array $matrix): array
    {
        $map = [
            'products' => 'products',
            'media' => 'products',
            'categories' => 'products',
            'brands' => 'products',
            'inventory' => 'products',
            'orders' => 'orders',
            'invoices' => 'orders',
            'customers' => 'customers',
            'customer-engagement' => 'customers',
            'customer-questions' => 'customers',
            'customer-reviews' => 'customers',
            'marketing' => 'coupons',
            'coupons' => 'coupons',
            'loyalty' => 'coupons',
            'campaigns' => 'coupons',
            'shipping' => 'shipping',
            'seo' => 'seo',
            'blog' => 'seo',
            'themes' => 'themes',
            'canva' => 'themes',
            'appstore' => 'themes',
            'ai-media' => 'themes',
            'mobile-app' => 'settings',
            'pages' => 'themes',
            'settings' => 'settings',
            'payments' => 'settings',
            'hosting' => 'settings',
            'kyc' => 'settings',
            'whatsapp' => 'settings',
            'employees' => 'team',
            'roles-permissions' => 'team',
            'reports' => 'analytics',
            'analytics' => 'analytics',
            'dashboard' => 'analytics',
            'growth-advisor' => 'analytics',
            'social' => 'analytics',
            'notifications' => 'settings',
        ];
        $out = [];
        foreach ($matrix as $id => $cell) {
            $mod = $map[$id] ?? null;
            if (! $mod) {
                continue;
            }
            if (! empty($cell['view'])) {
                $out[] = $mod.'.read';
            }
            if (! empty($cell['create']) || ! empty($cell['edit'])) {
                $out[] = $mod.'.write';
            }
        }
        if (! empty($matrix['dashboard']['view'])) {
            $out[] = 'analytics.read';
        }

        return array_values(array_unique($out));
    }

    /**
     * @param  array<string, array{view?: bool, create?: bool, edit?: bool, delete?: bool}>  $matrix
     */
    public static function matrixAllowsAbility(array $matrix, string $ability): bool
    {
        $abilities = self::abilitiesFromMatrix($matrix);

        return in_array($ability, $abilities, true);
    }

    public static function emailGuard(string $raw): ?string
    {
        $email = strtolower(trim(preg_replace('/[\x{200E}\x{200F}\x{202A}-\x{202E}]/u', '', $raw) ?? $raw));
        if ($email === '' || ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return 'A valid real email is required.';
        }
        $domain = strtolower((string) substr(strrchr($email, '@') ?: '', 1));
        $blocked = [
            'mailinator.com', 'guerrillamail.com', 'guerrillamail.net', 'sharklasers.com',
            'tempmail.com', 'temp-mail.org', 'temp-mail.io', '10minutemail.com', 'yopmail.com',
            'trashmail.com', 'getnada.com', 'maildrop.cc', 'dispostable.com', 'fakeinbox.com',
            'example.com', 'example.org', 'example.net', 'test.com', 'test.test', 'localhost',
            'invalid', 'email.invalid',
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

    public static function deviceLabel(?string $ua): string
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

        return $os.' · '.$browser;
    }
}
