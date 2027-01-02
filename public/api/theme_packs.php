<?php
/**
 * Uploaded theme packs. Master publishes them; each store activates one and keeps its own copy.
 * Packs render on top of the Selia commerce engine, so store_themes.theme_id stays Selia.
 */
declare(strict_types=1);

require_once __DIR__ . '/theme_pack_validate.php';
require_once __DIR__ . '/studio_design_media.php';

const SOUQ_TP_SELIA = 'theme-souq-selia-default';
const SOUQ_TP_COLS = 'p.id, p.name, p.name_ar, p.description, p.description_ar, p.category, p.version, p.preview, p.price_sar, p.audience, p.status, p.updated_at';

function souq_tp_ensure_tables(PDO $pdo): void
{
    $my = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql';
    $tail = $my ? ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4' : '';
    $pdo->exec("CREATE TABLE IF NOT EXISTS theme_packs (
        id VARCHAR(64) NOT NULL PRIMARY KEY, name VARCHAR(120) NOT NULL, name_ar VARCHAR(120) NOT NULL,
        description VARCHAR(400) NOT NULL, description_ar VARCHAR(400) NOT NULL, category VARCHAR(32) NOT NULL,
        version VARCHAR(20) NOT NULL, preview VARCHAR(255) NOT NULL, manifest MEDIUMTEXT NOT NULL,
        price_sar INT NOT NULL DEFAULT 0, audience VARCHAR(16) NOT NULL DEFAULT 'all',
        status VARCHAR(16) NOT NULL DEFAULT 'draft', created_at VARCHAR(20) NOT NULL, updated_at VARCHAR(20) NOT NULL
    ){$tail}");
    $pdo->exec("CREATE TABLE IF NOT EXISTS store_theme_packs (
        store_id VARCHAR(64) NOT NULL, theme_id VARCHAR(64) NOT NULL,
        allowed TINYINT NOT NULL DEFAULT 0, unlocked TINYINT NOT NULL DEFAULT 0,
        requested TINYINT NOT NULL DEFAULT 0, active TINYINT NOT NULL DEFAULT 0,
        paid_sar INT NULL, granted_by VARCHAR(190) NULL, settings MEDIUMTEXT NULL, updated_at VARCHAR(20) NOT NULL,
        PRIMARY KEY (store_id, theme_id)" . ($my ? ', KEY stp_theme (theme_id)' : '') . "){$tail}");
}

function souq_tp_q(PDO $pdo, string $sql, array $args = []): PDOStatement
{
    $st = $pdo->prepare($sql);
    $st->execute($args);
    return $st;
}

function souq_tp_out(mixed $data, int $status = 200): void
{
    http_response_code($status);
    header('Cache-Control: no-store');
    echo json_encode(['success' => true, 'data' => $data], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
}

function souq_tp_err(int $status, string $en, string $ar, array $errors = []): void
{
    http_response_code($status);
    echo json_encode(['success' => false, 'message' => $en, 'message_ar' => $ar, 'errors' => $errors], JSON_UNESCAPED_UNICODE);
}

function souq_tp_row(array $r): array
{
    foreach (['price_sar', 'allowed', 'unlocked', 'requested', 'active', 'installs'] as $k) {
        if (array_key_exists($k, $r)) {
            $r[$k] = (int) $r[$k];
        }
    }
    return $r;
}

/** Insert or update one store/pack row. Column names come from code only. */
function souq_tp_set(PDO $pdo, string $sid, string $tid, array $cols): void
{
    $cols['updated_at'] = gmdate('Y-m-d H:i:s');
    $ignore = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql' ? 'INSERT IGNORE' : 'INSERT OR IGNORE';
    souq_tp_q($pdo, "{$ignore} INTO store_theme_packs (store_id, theme_id, updated_at) VALUES (?, ?, ?)", [$sid, $tid, $cols['updated_at']]);
    $set = implode(', ', array_map(static fn ($k) => "{$k} = ?", array_keys($cols)));
    souq_tp_q($pdo, "UPDATE store_theme_packs SET {$set} WHERE store_id = ? AND theme_id = ?", [...array_values($cols), $sid, $tid]);
}

/** Packs this store may see, with its access state. */
function souq_tp_visible(PDO $pdo, string $sid, string $extra = '', array $args = [], string $cols = ''): array
{
    return souq_tp_q($pdo, 'SELECT ' . SOUQ_TP_COLS . "{$cols}, COALESCE(s.unlocked,0) AS unlocked, COALESCE(s.requested,0) AS requested,
        COALESCE(s.active,0) AS active FROM theme_packs p LEFT JOIN store_theme_packs s ON s.theme_id = p.id AND s.store_id = ?
        WHERE p.status = 'published' AND (p.audience = 'all' OR s.allowed = 1 OR s.unlocked = 1) {$extra} ORDER BY p.created_at DESC LIMIT 100",
        [$sid, ...$args])->fetchAll(PDO::FETCH_ASSOC);
}

function souq_tp_usable(array $r): bool
{
    return (int) $r['price_sar'] === 0 || (int) $r['unlocked'] === 1;
}

function souq_tp_manifest(array $r): stdClass
{
    return json_decode((string) (($r['settings'] ?? '') ?: $r['manifest']));
}

function souq_tp_can_edit(PDO $pdo, string $sid): bool
{
    if (souq_gate_is_master()) {
        return true;
    }
    require_once __DIR__ . '/store_team_ops.php';
    $role = (string) ($GLOBALS['souq_gate']['role'] ?? '');
    return $role !== '' && !empty(souq_team_role_permissions($pdo, $sid, $role)['themes']['edit']);
}

function souq_tp_store(PDO $pdo, string $sid): ?array
{
    if ($sid === '') {
        return null;
    }
    $r = souq_tp_q($pdo, 'SELECT id, name, logo FROM stores WHERE id = ? LIMIT 1', [$sid])->fetch(PDO::FETCH_ASSOC);
    return $r ?: null;
}

function souq_tp_dispatch(PDO $pdo, string $uri, string $method, string $sid, array $in): void
{
    try {
        if ($uri === '/storefront/theme-pack' && $method === 'GET') {
            souq_tp_public($pdo, trim((string) ($_GET['store_id'] ?? '')));
        } elseif (str_starts_with($uri, '/master/theme-packs')) {
            require_once __DIR__ . '/master_phase1_ops.php';
            if (!souq_gate_is_master()) {
                souq_tp_err(403, 'Master session required.', 'يلزم تسجيل دخول مدير المنصة.');
            } elseif (souq_require_master_bearer_ops($pdo)) {
                souq_tp_ensure_tables($pdo);
                souq_tp_master($pdo, substr($uri, 19), $method, $in);
            }
        } elseif (str_starts_with($uri, '/theme-packs')) {
            if (empty($GLOBALS['souq_gate'])) {
                souq_tp_err(401, 'Merchant session required.', 'يلزم تسجيل دخول التاجر.');
            } elseif ($sid === '') {
                souq_tp_err(422, 'Store is required.', 'المتجر مطلوب.');
            } elseif (souq_gate_require($pdo, $sid)) {
                souq_tp_merchant($pdo, substr($uri, 12), $method, $sid, $in);
            }
        } else {
            souq_tp_err(404, 'Not found.', 'غير موجود.');
        }
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        // Tables appear with the first Master visit; until then stores simply have no packs.
        if ($method === 'GET' && !str_starts_with($uri, '/master/') && preg_match('/theme_packs/', $e->getMessage())
            && preg_match('/42S02|no such table/', $e->getMessage())) {
            souq_tp_out($uri === '/theme-packs' ? [] : null);
            return;
        }
        error_log('theme packs: ' . $e->getMessage());
        souq_tp_err(500, 'Theme request failed.', 'تعذر تنفيذ طلب القالب.');
    }
}

function souq_tp_public(PDO $pdo, string $sid): void
{
    $rows = $sid === '' ? [] : souq_tp_visible($pdo, $sid, 'AND s.active = 1', [], ', p.manifest, s.settings');
    $row = $rows[0] ?? null;
    $store = $row && souq_tp_usable($row) ? souq_tp_store($pdo, $sid) : null;
    souq_tp_out($store ? ['pack' => souq_tp_manifest($row), 'store' => $store] : null);
}

function souq_tp_merchant(PDO $pdo, string $path, string $method, string $sid, array $in): void
{
    if ($path === '' && $method === 'GET') {
        souq_tp_out(array_map('souq_tp_row', souq_tp_visible($pdo, $sid)));
        return;
    }
    if ($method !== 'GET' && !souq_tp_can_edit($pdo, $sid)) {
        souq_tp_err(403, 'You cannot change themes.', 'ليست لديك صلاحية تعديل القوالب.');
        return;
    }
    if ($path === '/deactivate' && $method === 'POST') {
        souq_tp_q($pdo, 'UPDATE store_theme_packs SET active = 0 WHERE store_id = ? AND active = 1', [$sid]);
        souq_tp_out(['active' => null]);
        return;
    }
    if (!preg_match('#^/(theme-pack-[a-z0-9-]+)(?:/(activate|request|settings|reset|image))?$#D', $path, $m)) {
        souq_tp_err(404, 'Not found.', 'غير موجود.');
        return;
    }
    [$tid, $act] = [$m[1], $m[2] ?? ''];
    $row = souq_tp_visible($pdo, $sid, 'AND p.id = ?', [$tid], ', p.manifest, s.settings')[0] ?? null;
    if (!$row) {
        souq_tp_err(404, 'Theme not found.', 'القالب غير موجود.');
        return;
    }
    if ($act === '' && $method === 'GET') {
        souq_tp_out(['pack' => souq_tp_manifest($row), 'store' => souq_tp_store($pdo, $sid), 'usable' => souq_tp_usable($row)]);
        return;
    }
    if ($method !== 'POST') {
        souq_tp_err(405, 'Method not allowed.', 'طريقة غير مسموحة.');
        return;
    }
    if ($act === 'request') {
        if (!souq_tp_usable($row)) {
            souq_tp_set($pdo, $sid, $tid, ['requested' => 1]);
        }
        souq_tp_out(['requested' => 1]);
        return;
    }
    if (!souq_tp_usable($row)) {
        souq_tp_err(402, 'This theme needs payment first.', 'هذا القالب يتطلب الدفع أولاً.');
        return;
    }
    if ($act === 'activate') {
        $now = gmdate('Y-m-d H:i:s');
        $pdo->beginTransaction();
        souq_tp_q($pdo, 'UPDATE store_theme_packs SET active = 0 WHERE store_id = ? AND active = 1', [$sid]);
        souq_tp_set($pdo, $sid, $tid, ['active' => 1]);
        if (souq_tp_q($pdo, 'SELECT 1 FROM store_themes WHERE store_id = ? LIMIT 1', [$sid])->fetchColumn()) {
            souq_tp_q($pdo, 'UPDATE store_themes SET theme_id = ?, updated_at = ? WHERE store_id = ?', [SOUQ_TP_SELIA, $now, $sid]);
        } else {
            souq_tp_q($pdo, "INSERT INTO store_themes (id, store_id, theme_id, settings, created_at, updated_at) VALUES (?, ?, ?, '{}', ?, ?)",
                ['stheme-' . bin2hex(random_bytes(8)), $sid, SOUQ_TP_SELIA, $now, $now]);
        }
        $pdo->commit();
    } elseif ($act === 'image') {
        $dir = (string) preg_replace('/[^a-zA-Z0-9_-]/', '', $sid);
        $dir === '' ? souq_tp_err(422, 'Invalid store.', 'متجر غير صالح.') : souq_tp_image($in, $dir);
        return;
    } elseif ($act === 'settings') {
        $pack = $in['pack'] ?? null;
        $errors = souq_tp_validate($pack, [$tid, (string) preg_replace('/[^a-zA-Z0-9_-]/', '', $sid)]);
        $json = $errors ? '' : souq_tp_encode($pack);
        if ($errors || $pack['id'] !== $tid || strlen($json) > 200 * 1024) {
            souq_tp_err(422, 'Some theme settings are invalid.', 'بعض إعدادات القالب غير صالحة.', $errors);
            return;
        }
        souq_tp_set($pdo, $sid, $tid, ['settings' => $json]);
    } elseif ($act === 'reset') {
        souq_tp_set($pdo, $sid, $tid, ['settings' => null]);
        souq_tp_out(['pack' => json_decode($row['manifest'])]);
        return;
    } else {
        souq_tp_err(404, 'Not found.', 'غير موجود.');
        return;
    }
    souq_tp_out(['id' => $tid]);
}

function souq_tp_image(array $in, string $dir = ''): void
{
    $tid = is_string($in['theme_id'] ?? null) ? $in['theme_id'] : '';
    $b64 = is_string($in['data'] ?? null) ? $in['data'] : '';
    $bin = strlen($b64) <= 700000 ? (string) base64_decode($b64, true) : '';
    $info = $bin !== '' && strlen($bin) <= 512000 ? @getimagesizefromstring($bin) : false;
    $ext = $info ? ([IMAGETYPE_WEBP => 'webp', IMAGETYPE_PNG => 'png', IMAGETYPE_JPEG => 'jpg'][$info[2]] ?? '') : '';
    if (($dir === '' && !preg_match('/^theme-pack-[a-z0-9-]{1,37}$/D', $tid)) || $ext === '' || max($info[0], $info[1]) > 4096) {
        souq_tp_err(422, 'Invalid image.', 'صورة غير صالحة.');
        return;
    }
    $folder = '/images/uploads/' . ($dir ?: $tid);
    $rel = "{$folder}/tp-" . substr(hash('sha256', $bin), 0, 40) . ".{$ext}";
    if ($dir !== '' && !is_file(dirname(__DIR__) . $rel) && count(glob(dirname(__DIR__) . $folder . '/tp-*') ?: []) >= 300) {
        souq_tp_err(429, 'Theme image limit reached.', 'تم بلوغ الحد الأقصى لصور القوالب.');
        return;
    }
    if (!souq_sdm_write(dirname(__DIR__) . $rel, $bin)) {
        souq_tp_err(500, 'Could not save image.', 'تعذر حفظ الصورة.');
        return;
    }
    souq_tp_out(['url' => $rel], 201);
}

function souq_tp_master(PDO $pdo, string $path, string $method, array $in): void
{
    $now = gmdate('Y-m-d H:i:s');
    if ($path === '' && $method === 'GET') {
        $rows = $pdo->query('SELECT ' . SOUQ_TP_COLS . ', (SELECT COUNT(*) FROM store_theme_packs s WHERE s.theme_id = p.id AND s.active = 1) AS installs,
            (SELECT COUNT(*) FROM store_theme_packs s WHERE s.theme_id = p.id AND s.requested = 1) AS requested
            FROM theme_packs p ORDER BY p.updated_at DESC LIMIT 200')->fetchAll(PDO::FETCH_ASSOC);
        souq_tp_out(array_map('souq_tp_row', $rows));
        return;
    }
    if ($path === '/ai-brief' && $method === 'POST') {
        require_once __DIR__ . '/theme_pack_ai.php';
        souq_tp_ai_brief($pdo, $in);
        return;
    }
    if (in_array($path, ['/auto', '/ai-theme', '/ai-image', '/ai-edit'], true)) {
        require_once __DIR__ . '/theme_pack_auto.php';
        souq_tp_auto($pdo, $path, $method, $in);
        return;
    }
    if ($path === '/import-image' && $method === 'POST') {
        require_once __DIR__ . '/theme_pack_ai.php';
        souq_tp_import_image($in);
        return;
    }
    if ($path === '/image' && $method === 'POST') {
        souq_tp_image($in);
        return;
    }
    if ($path === '' && $method === 'POST') {
        $pack = $in['pack'] ?? null;
        $tid = is_array($pack) && is_string($pack['id'] ?? null) ? $pack['id'] : '';
        $errors = souq_tp_validate($pack, [$tid]);
        $json = $errors ? '' : souq_tp_encode($pack);
        if ($errors || strlen($json) > 200 * 1024) {
            souq_tp_err(422, 'Invalid theme pack.', 'حزمة القالب غير صالحة.', $errors);
            return;
        }
        $vals = [$pack['name']['en'], $pack['name']['ar'], $pack['description']['en'], $pack['description']['ar'],
            $pack['category'], $pack['version'], $pack['preview'], $json, $now];
        $exists = (bool) souq_tp_q($pdo, 'SELECT 1 FROM theme_packs WHERE id = ?', [$tid])->fetchColumn();
        if ($exists && empty($in['replace'])) {
            souq_tp_err(409, 'A theme with this id already exists.', 'يوجد قالب بهذا المعرّف مسبقاً.');
            return;
        }
        // New themes open free to every store unless the creator chose otherwise.
        $price = $in['price_sar'] ?? 0;
        $price = is_int($price) && $price > 0 && $price <= 100000 ? $price : 0;
        $status = ($in['status'] ?? '') === 'draft' ? 'draft' : 'published';
        souq_tp_q($pdo, $exists
            ? 'UPDATE theme_packs SET name=?, name_ar=?, description=?, description_ar=?, category=?, version=?, preview=?, manifest=?, updated_at=? WHERE id=?'
            : 'INSERT INTO theme_packs (name, name_ar, description, description_ar, category, version, preview, manifest, updated_at, id, created_at, price_sar, status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
            $exists ? [...$vals, $tid] : [...$vals, $tid, $now, $price, $status]);
        souq_tp_out(['id' => $tid], $exists ? 200 : 201);
        return;
    }
    if (!preg_match('#^/(theme-pack-[a-z0-9-]+)(/grant)?$#D', $path, $m)
        || !($row = souq_tp_q($pdo, 'SELECT ' . SOUQ_TP_COLS . ', p.manifest FROM theme_packs p WHERE p.id = ?', [$m[1]])->fetch(PDO::FETCH_ASSOC))) {
        souq_tp_err(404, 'Theme not found.', 'القالب غير موجود.');
        return;
    }
    $tid = $m[1];
    if ($method === 'GET') {
        $row['pack'] = json_decode($row['manifest']);
        unset($row['manifest']);
        $row['stores'] = array_map('souq_tp_row', souq_tp_q($pdo, 'SELECT store_id, allowed, unlocked, requested, active FROM store_theme_packs
            WHERE theme_id = ? AND (allowed = 1 OR unlocked = 1 OR requested = 1 OR active = 1) LIMIT 1000', [$tid])->fetchAll(PDO::FETCH_ASSOC));
        souq_tp_out(souq_tp_row($row));
        return;
    }
    if ($method === 'DELETE' && empty($m[2])) {
        // Images stay on disk: merchants may still reference them from saved copies elsewhere.
        $pdo->beginTransaction();
        souq_tp_q($pdo, 'DELETE FROM store_theme_packs WHERE theme_id = ?', [$tid]);
        souq_tp_q($pdo, 'DELETE FROM theme_packs WHERE id = ?', [$tid]);
        $pdo->commit();
        souq_tp_out(['deleted' => $tid]);
        return;
    }
    if ($method !== 'POST') {
        souq_tp_err(405, 'Method not allowed.', 'طريقة غير مسموحة.');
        return;
    }
    if (!empty($m[2])) {
        $target = is_string($in['target'] ?? null) ? $in['target'] : '';
        if (!souq_tp_store($pdo, $target)) {
            souq_tp_err(404, 'Store not found.', 'المتجر غير موجود.');
            return;
        }
        $on = !empty($in['unlock']);
        souq_tp_set($pdo, $target, $tid, ['unlocked' => (int) $on, 'requested' => 0,
            'paid_sar' => $on ? (int) $row['price_sar'] : null, 'granted_by' => (string) ($GLOBALS['souq_gate']['email'] ?? '')]);
        souq_tp_out(['unlocked' => (int) $on]);
        return;
    }
    $price = $in['price_sar'] ?? null;
    $aud = $in['audience'] ?? '';
    $status = $in['status'] ?? '';
    $stores = is_array($in['stores'] ?? null) ? array_values(array_unique(array_filter($in['stores'], 'is_string'))) : [];
    if (!is_int($price) || $price < 0 || $price > 100000 || !in_array($aud, ['all', 'selected'], true)
        || !in_array($status, ['draft', 'published'], true) || count($stores) > 500 || ($aud === 'selected' && !$stores)) {
        souq_tp_err(422, 'Check the price and selected stores.', 'تحقق من السعر والمتاجر المختارة.');
        return;
    }
    if ($aud === 'selected') {
        $marks = implode(',', array_fill(0, count($stores), '?'));
        $stores = souq_tp_q($pdo, "SELECT id FROM stores WHERE id IN ({$marks})", $stores)->fetchAll(PDO::FETCH_COLUMN);
    }
    $pdo->beginTransaction();
    if ($price > 0 && (int) $row['price_sar'] === 0) {
        // Stores already using a free theme keep it.
        souq_tp_q($pdo, 'UPDATE store_theme_packs SET unlocked = 1 WHERE theme_id = ? AND active = 1', [$tid]);
    }
    souq_tp_q($pdo, 'UPDATE theme_packs SET price_sar = ?, audience = ?, status = ?, updated_at = ? WHERE id = ?', [$price, $aud, $status, $now, $tid]);
    souq_tp_q($pdo, 'UPDATE store_theme_packs SET allowed = 0 WHERE theme_id = ?', [$tid]);
    foreach ($aud === 'selected' ? $stores : [] as $s) {
        souq_tp_set($pdo, (string) $s, $tid, ['allowed' => 1]);
    }
    $pdo->commit();
    souq_tp_out(['id' => $tid]);
}
