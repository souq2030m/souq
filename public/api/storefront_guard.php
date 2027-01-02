<?php
/** Stores running a theme pack require a signed-in customer for orders, tracking, codes and reviews. */

function souq_sf_pack_store(PDO $pdo, string $storeId): bool
{
    try {
        $st = $pdo->prepare("SELECT 1 FROM store_theme_packs s JOIN theme_packs p ON p.id = s.theme_id
            WHERE s.store_id = ? AND s.active = 1 AND p.status = 'published' AND (p.price_sar = 0 OR s.unlocked = 1)
            AND (p.audience = 'all' OR s.allowed = 1 OR s.unlocked = 1) LIMIT 1");
        $st->execute([$storeId]);
        return (bool) $st->fetchColumn();
    } catch (Throwable) {
        return false; // No theme pack tables on this host.
    }
}

function souq_sf_reply(int $status, array $body): bool
{
    http_response_code($status);
    echo json_encode($body);
    return true;
}

function souq_sf_login_required(): bool
{
    return souq_sf_reply(401, ['valid' => false, 'message' => 'Customer login required.', 'message_ar' => 'يلزم تسجيل دخول العميل.', 'code' => 'login_required']);
}

/** At most $max code checks per customer in ten minutes. */
function souq_sf_limited(string $key, int $max = 30): bool
{
    $file = sys_get_temp_dir() . '/souq_sf_' . intdiv(time(), 600) . '_' . hash('sha256', $key);
    $h = @fopen($file, 'c+');
    if (!$h) {
        return false;
    }
    flock($h, LOCK_EX);
    $n = (int) stream_get_contents($h) + 1;
    ftruncate($h, 0);
    rewind($h);
    fwrite($h, (string) $n);
    flock($h, LOCK_UN);
    fclose($h);
    if ($n === 1) {
        foreach (array_slice(glob(sys_get_temp_dir() . '/souq_sf_*') ?: [], 0, 200) as $old) {
            if (@filemtime($old) < time() - 1200) {
                @unlink($old);
            }
        }
    }
    return $n > $max;
}

/** Handles the profile route and blocks guests on theme pack stores. True when a reply was sent. */
function souq_sf_guard(PDO $pdo, string $uri, string $storeId, array $in): bool
{
    if ($uri === '/storefront/customers/me') {
        $me = souq_sf_customer($pdo, $storeId, $in);
        if (!$me) {
            return souq_sf_login_required();
        }
        $text = static fn(string $k, int $max): string => is_string($in[$k] ?? null) ? mb_substr(trim(strip_tags($in[$k])), 0, $max) : '';
        if (!empty($in['save'])) {
            $name = $text('name', 120);
            $phone = $text('phone', 20);
            $city = $text('city', 80);
            $digits = strlen((string) preg_replace('/\D+/', '', $phone));
            if (mb_strlen($name) < 2 || ($phone !== '' && ($digits < 9 || $digits > 15 || !preg_match('/^[+\d\s()-]+$/', $phone)))) {
                return souq_sf_reply(422, ['message' => 'Check your name and mobile number.', 'message_ar' => 'تحقق من الاسم ورقم الجوال.']);
            }
            $me = ['name' => $name, 'phone' => $phone !== '' ? $phone : '-', 'city' => $city] + $me;
            try {
                $pdo->prepare('UPDATE customers SET name = ?, phone = ?, city = ? WHERE id = ? AND store_id = ?')
                    ->execute([$me['name'], $me['phone'], $city, $me['id'], $storeId]);
            } catch (Throwable $e) {
                error_log('storefront/customers/me: ' . $e->getMessage());
                return souq_sf_reply(422, ['message' => 'Could not save your details.', 'message_ar' => 'تعذر حفظ بياناتك.']);
            }
        }
        $phone = trim((string) ($me['phone'] ?? ''));
        return souq_sf_reply(200, ['data' => [
            'id' => (string) $me['id'], 'name' => (string) $me['name'], 'email' => (string) $me['email'],
            'phone' => $phone === '-' ? '' : $phone, 'city' => (string) ($me['city'] ?? ''),
            'points' => (int) ($me['points'] ?? 0), 'created_at' => (string) ($me['created_at'] ?? ''),
        ]]);
    }
    $codes = in_array($uri, ['/storefront/coupons/validate', '/storefront/gift-cards/balance'], true);
    if ((!$codes && $uri !== '/storefront/orders/track') || !souq_sf_pack_store($pdo, $storeId)) {
        return false;
    }
    $me = souq_sf_customer($pdo, $storeId, $in);
    if (!$me) {
        return souq_sf_login_required();
    }
    if ($codes) {
        return souq_sf_limited($storeId . '|' . $me['id'])
            && souq_sf_reply(429, ['valid' => false, 'message' => 'Too many attempts. Try again later.', 'message_ar' => 'محاولات كثيرة. حاول لاحقاً.']);
    }
    // Tracking only reaches the signed-in customer's own orders.
    $num = static fn($v): string => ltrim((string) preg_replace('/\D+/', '', (string) $v), '0');
    $want = $num(is_string($in['order_number'] ?? null) ? $in['order_number'] : '');
    $st = $pdo->prepare('SELECT * FROM orders WHERE store_id = ? AND LOWER(TRIM(customer_email)) = ? ORDER BY created_at DESC LIMIT 100');
    $st->execute([$storeId, strtolower(trim((string) $me['email']))]);
    while ($want !== '' && ($row = $st->fetch(PDO::FETCH_ASSOC))) {
        if ($num($row['order_number']) === $want) {
            return souq_sf_reply(200, ['data' => souq_sf_public_order($pdo, $row)]);
        }
    }
    return souq_sf_reply(404, ['message' => 'Order not found.']);
}
