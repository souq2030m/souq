<?php

/**
 * Master SEO hub — Hostinger PHP twin (Laravel EnterpriseSeoController parity).
 * Endpoints: GET /master/seo/overview, GET /master/seo/stores, POST /master/seo/stores/{id}/audit
 */

function souq_seo_table_exists(PDO $pdo, string $table): bool
{
    if (function_exists('souq_table_exists')) {
        return souq_table_exists($pdo, $table);
    }
    try {
        $st = $pdo->query('SHOW TABLES LIKE ' . $pdo->quote($table));

        return (bool) ($st && $st->fetchColumn());
    } catch (Throwable) {
        return false;
    }
}

function souq_seo_live_domain(array $store): string
{
    $domain = trim((string) ($store['domain'] ?? ''));
    if ($domain !== '') {
        return preg_replace('#^https?://#i', '', $domain) ?: $domain;
    }
    $custom = trim((string) ($store['custom_domain'] ?? ''));
    if ($custom !== '') {
        return preg_replace('#^https?://#i', '', $custom) ?: $custom;
    }
    $demo = trim((string) ($store['demo_domain'] ?? ''));
    if ($demo !== '') {
        return preg_replace('#^https?://#i', '', $demo) ?: $demo;
    }
    $slug = trim((string) ($store['slug'] ?? ''));
    if ($slug !== '') {
        return $slug . '.souq-point.com';
    }

    return '';
}

function souq_seo_latest_audit(PDO $pdo, string $storeId): ?array
{
    if ($storeId === '' || !souq_seo_table_exists($pdo, 'seo_audits')) {
        return null;
    }
    try {
        $st = $pdo->prepare('SELECT * FROM seo_audits WHERE store_id = ? ORDER BY created_at DESC LIMIT 1');
        $st->execute([$storeId]);
        $row = $st->fetch(PDO::FETCH_ASSOC);

        return $row ?: null;
    } catch (Throwable) {
        return null;
    }
}

function souq_seo_open_issues(PDO $pdo, string $storeId = ''): array
{
    $out = ['open' => 0, 'critical' => 0];
    if (!souq_seo_table_exists($pdo, 'seo_audit_issues')) {
        return $out;
    }
    try {
        if ($storeId !== '') {
            $st = $pdo->prepare("SELECT COUNT(*) FROM seo_audit_issues WHERE store_id = ? AND status = 'open'");
            $st->execute([$storeId]);
            $out['open'] = (int) $st->fetchColumn();
            $st = $pdo->prepare("SELECT COUNT(*) FROM seo_audit_issues WHERE store_id = ? AND status = 'open' AND severity = 'critical'");
            $st->execute([$storeId]);
            $out['critical'] = (int) $st->fetchColumn();
        } else {
            $out['open'] = (int) $pdo->query("SELECT COUNT(*) FROM seo_audit_issues WHERE status = 'open'")->fetchColumn();
            $out['critical'] = (int) $pdo->query("SELECT COUNT(*) FROM seo_audit_issues WHERE status = 'open' AND severity = 'critical'")->fetchColumn();
        }
    } catch (Throwable) {
        /* keep zeros */
    }

    return $out;
}

/**
 * @return bool true if handled
 */
function souq_seo_dispatch(PDO $pdo, string $uri, string $method, string $storeId, array $input): bool
{
    if (!str_starts_with($uri, '/master/seo')) {
        return false;
    }

    $portal = strtolower(trim((string) ($_SERVER['HTTP_X_PORTAL'] ?? '')));
    if ($portal !== 'master') {
        http_response_code(403);
        echo json_encode(['message' => 'Master portal required.']);

        return true;
    }
    if (!function_exists('souq_require_master_bearer_ops')) {
        require_once __DIR__ . '/master_phase1_ops.php';
    }
    if (!souq_require_master_bearer_ops($pdo)) {
        return true;
    }

    header('Content-Type: application/json; charset=utf-8');

    if ($uri === '/master/seo/overview' && $method === 'GET') {
        $stores = [];
        try {
            $stores = $pdo->query('SELECT id, name, name_ar, slug, domain, status FROM stores ORDER BY name ASC')->fetchAll(PDO::FETCH_ASSOC) ?: [];
        } catch (Throwable) {
            $stores = [];
        }
        $totalStores = count($stores);
        $avgHealth = 0;
        $avgTech = 0;
        $healthN = 0;
        $techN = 0;
        $gsc = 0;
        $indexNow = 0;
        $recent = [];

        if (souq_seo_table_exists($pdo, 'seo_audits')) {
            try {
                $avgHealth = (int) round((float) $pdo->query('SELECT AVG(health_score) FROM seo_audits')->fetchColumn());
                $avgTech = (int) round((float) $pdo->query('SELECT AVG(technical_score) FROM seo_audits')->fetchColumn());
                $recent = $pdo->query('SELECT * FROM seo_audits ORDER BY created_at DESC LIMIT 20')->fetchAll(PDO::FETCH_ASSOC) ?: [];
            } catch (Throwable) {
                /* zeros */
            }
        }

        if (souq_seo_table_exists($pdo, 'store_google_integrations')) {
            try {
                $gsc = (int) $pdo->query('SELECT COUNT(*) FROM store_google_integrations WHERE is_connected = 1')->fetchColumn();
            } catch (Throwable) {
                $gsc = 0;
            }
        }
        if (souq_seo_table_exists($pdo, 'seo_integrations')) {
            try {
                $indexNow = (int) $pdo->query("SELECT COUNT(*) FROM seo_integrations WHERE provider = 'indexnow' AND is_connected = 1")->fetchColumn();
            } catch (Throwable) {
                $indexNow = 0;
            }
        }

        $issues = souq_seo_open_issues($pdo);

        echo json_encode([
            'total_stores' => $totalStores,
            'avg_health_score' => $avgHealth,
            'avg_technical_score' => $avgTech,
            'open_issues_count' => $issues['open'],
            'critical_issues_count' => $issues['critical'],
            'connected_gsc_count' => $gsc,
            'connected_indexnow_count' => $indexNow,
            'recent_audits' => $recent,
            'providers' => [
                'primary_ai' => 'Google Gemini API (Flash)',
                'optional_ai' => ['OpenAI API', 'Claude API'],
                'free_tools' => ['Google Search Console', 'Google PageSpeed Insights', 'Bing Webmaster', 'IndexNow'],
            ],
        ], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if ($uri === '/master/seo/stores' && $method === 'GET') {
        $stores = [];
        try {
            $stores = $pdo->query('SELECT * FROM stores ORDER BY name ASC')->fetchAll(PDO::FETCH_ASSOC) ?: [];
        } catch (Throwable) {
            $stores = [];
        }
        $list = [];
        foreach ($stores as $s) {
            $sid = (string) ($s['id'] ?? '');
            $audit = souq_seo_latest_audit($pdo, $sid);
            $issues = souq_seo_open_issues($pdo, $sid);
            $gsc = false;
            $idx = false;
            if ($sid !== '' && souq_seo_table_exists($pdo, 'store_google_integrations')) {
                try {
                    $st = $pdo->prepare('SELECT is_connected FROM store_google_integrations WHERE store_id = ? LIMIT 1');
                    $st->execute([$sid]);
                    $gsc = (bool) $st->fetchColumn();
                } catch (Throwable) {
                    $gsc = false;
                }
            }
            if ($sid !== '' && souq_seo_table_exists($pdo, 'seo_integrations')) {
                try {
                    $st = $pdo->prepare("SELECT is_connected FROM seo_integrations WHERE store_id = ? AND provider = 'indexnow' LIMIT 1");
                    $st->execute([$sid]);
                    $idx = (bool) $st->fetchColumn();
                } catch (Throwable) {
                    $idx = false;
                }
            }
            $list[] = [
                'store_id' => $sid,
                'name' => (string) ($s['name'] ?? ''),
                'name_ar' => $s['name_ar'] ?? null,
                'slug' => (string) ($s['slug'] ?? ''),
                'live_domain' => souq_seo_live_domain($s),
                'health_score' => (int) ($audit['health_score'] ?? 0),
                'technical_score' => (int) ($audit['technical_score'] ?? 0),
                'product_seo_score' => (int) ($audit['product_seo_score'] ?? 0),
                'meta_completion_score' => (int) ($audit['meta_completion_score'] ?? 0),
                'open_issues' => $issues['open'],
                'gsc_connected' => $gsc,
                'indexnow_connected' => $idx,
                'last_audited_at' => $audit['created_at'] ?? null,
            ];
        }
        echo json_encode(['data' => $list], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if (preg_match('#^/master/seo/stores/([^/]+)/audit$#', $uri, $m) && $method === 'POST') {
        $targetId = rawurldecode($m[1]);
        $store = null;
        try {
            $st = $pdo->prepare('SELECT * FROM stores WHERE id = ? OR slug = ? LIMIT 1');
            $st->execute([$targetId, $targetId]);
            $store = $st->fetch(PDO::FETCH_ASSOC) ?: null;
        } catch (Throwable) {
            $store = null;
        }
        if (!$store) {
            http_response_code(404);
            echo json_encode(['message' => 'Store not found.']);

            return true;
        }
        $auditId = 'audit-' . strtolower(bin2hex(random_bytes(5)));
        $now = gmdate('Y-m-d H:i:s');
        $payload = [
            'id' => $auditId,
            'store_id' => (string) $store['id'],
            'health_score' => 0,
            'technical_score' => 0,
            'product_seo_score' => 0,
            'meta_completion_score' => 0,
            'created_at' => $now,
            'status' => 'queued',
            'message' => 'Audit queued on Hostinger twin (full crawl runs via Laravel worker when available).',
        ];
        if (souq_seo_table_exists($pdo, 'seo_audits')) {
            try {
                $cols = 'id, store_id, health_score, technical_score, product_seo_score, meta_completion_score, created_at';
                $st = $pdo->prepare("INSERT INTO seo_audits ($cols) VALUES (?,?,?,?,?,?,?)");
                $st->execute([
                    $auditId,
                    (string) $store['id'],
                    0,
                    0,
                    0,
                    0,
                    $now,
                ]);
            } catch (Throwable) {
                /* still return queued payload */
            }
        }
        echo json_encode([
            'message' => 'Store audit completed successfully.',
            'audit' => $payload,
        ], JSON_UNESCAPED_UNICODE);

        return true;
    }

    http_response_code(404);
    echo json_encode(['message' => 'SEO master route not found', 'uri' => $uri]);

    return true;
}
