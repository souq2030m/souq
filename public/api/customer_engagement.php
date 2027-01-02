<?php
/**
 * Customer Engagement routes — questions + reviews. Zero mock rows.
 */
declare(strict_types=1);

require_once __DIR__ . '/customer_engagement_schema.php';

function souq_ce_insert_question(PDO $pdo, string $sid, array $input): array
{
    $question = souq_ce_clip((string) ($input['question'] ?? ''), 2000);
    $name = souq_ce_clip((string) ($input['customer_name'] ?? $input['name'] ?? ''), 191);
    if ($question === '' || $name === '') {
        return ['error' => 'Name and question are required.'];
    }
    $pid = souq_ce_clip((string) ($input['product_id'] ?? ''), 64);
    if ($pid === '') {
        $pid = souq_ce_find_product_id($pdo, $sid, (string) ($input['product_name'] ?? ''));
    }
    $prod = souq_ce_product($pdo, $sid, $pid);
    $id = 'pq-' . bin2hex(random_bytes(8));
    $pdo->prepare(
        'INSERT INTO product_questions (id, store_id, question_no, product_id, product_name, product_name_ar, product_image, quantity, customer_name, customer_name_en, customer_phone, customer_email, question, status, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
    )->execute([
        $id, $sid, souq_ce_next_no($pdo, 'product_questions', 'question_no', $sid), $pid ?: null,
        $prod['name'] ?: souq_ce_clip((string) ($input['product_name'] ?? ''), 255),
        $prod['name_ar'] ?: souq_ce_clip((string) ($input['product_name_ar'] ?? ''), 255),
        $prod['image'], max(1, (int) ($input['quantity'] ?? 1)), $name,
        souq_ce_clip((string) ($input['customer_name_en'] ?? ''), 191),
        souq_ce_clip((string) ($input['customer_phone'] ?? $input['phone'] ?? ''), 64),
        souq_ce_clip((string) ($input['customer_email'] ?? $input['email'] ?? ''), 191),
        $question, 'pending', souq_ce_now(),
    ]);
    $st = $pdo->prepare('SELECT * FROM product_questions WHERE store_id = ? AND id = ?');
    $st->execute([$sid, $id]);
    return ['row' => souq_ce_format_question($st->fetch(PDO::FETCH_ASSOC) ?: [])];
}

/** Published reviews of one product. Customer reviews wait for merchant approval. */
function souq_ce_public_reviews(PDO $pdo, string $method, string $sid, array $in): void
{
    $str = static fn($v, int $max): string => is_string($v) ? souq_ce_clip(strip_tags($v), $max) : '';
    $pid = $str($method === 'GET' ? ($_GET['product_id'] ?? '') : ($in['product_id'] ?? ''), 64);
    if ($method === 'GET') {
        $where = 'store_id = ? AND product_id = ? AND ' . souq_ce_review_status_sql($pdo, 'published');
        $sum = $pdo->prepare("SELECT COUNT(*) AS n, AVG(rating) AS a FROM reviews WHERE {$where}");
        $sum->execute([$sid, $pid]);
        $k = $sum->fetch(PDO::FETCH_ASSOC);
        $st = $pdo->prepare("SELECT id, name, name_en, rating, comment, comment_en, reply, created_at FROM reviews WHERE {$where} ORDER BY created_at DESC LIMIT 20");
        $st->execute([$sid, $pid]);
        souq_ce_json(['success' => true, 'data' => $st->fetchAll(PDO::FETCH_ASSOC), 'count' => (int) $k['n'], 'average' => round((float) $k['a'], 1)]);
        return;
    }
    if ($method !== 'POST') {
        souq_ce_json(['success' => false, 'message' => 'Method not allowed.'], 405);
        return;
    }
    if (function_exists('souq_sf_pack_store') && souq_sf_pack_store($pdo, $sid) && !souq_sf_customer($pdo, $sid, $in)) {
        souq_ce_json(['success' => false, 'message' => 'Customer login required.', 'code' => 'login_required'], 401);
        return;
    }
    $name = $str($in['name'] ?? '', 80);
    $comment = $str($in['comment'] ?? '', 1000);
    $rating = (int) ($in['rating'] ?? 0);
    $prod = souq_ce_product($pdo, $sid, $pid);
    if ($name === '' || $comment === '' || $rating < 1 || $rating > 5 || ($prod['name'] === '' && $prod['name_ar'] === '')) {
        souq_ce_json(['success' => false, 'message' => 'Invalid review.'], 422);
        return;
    }
    $recent = $pdo->prepare("SELECT COUNT(*) FROM reviews WHERE store_id = ? AND status = 'pending' AND created_at >= ?");
    $recent->execute([$sid, date('Y-m-d H:i:s', time() - 600)]);
    if ((int) $recent->fetchColumn() >= 20) {
        souq_ce_json(['success' => false, 'message' => 'Too many reviews. Try later.'], 429);
        return;
    }
    $now = souq_ce_now();
    $pdo->prepare(
        "INSERT INTO reviews (id, store_id, product_id, name, name_en, role, role_en, avatar, rating, comment, comment_en, verified, date, is_active, created_at, updated_at, customer_phone, status, review_no)
         VALUES (?,?,?,?,?,'','','',?,?,?,0,?,0,?,?,'','pending',?)"
    )->execute(['rev-' . bin2hex(random_bytes(8)), $sid, $pid, $name, $name, $rating, $comment, $comment, date('Y-m-d'), $now, $now, souq_ce_next_no($pdo, 'reviews', 'review_no', $sid)]);
    souq_ce_json(['success' => true], 201);
}

function souq_customer_engagement_dispatch(PDO $pdo, string $uri, string $method, string $storeId, array $input): bool
{
    $admin = preg_match('#^/stores/([^/]+)/engagement/(reviews|questions)(?:/([^/]+))?$#', $uri, $m);
    $public = $uri === '/storefront/questions' || $uri === '/storefront/product-reviews';
    if (!$admin && !$public) {
        return false;
    }
    souq_ce_ensure($pdo);

    if ($public) {
        $sid = souq_ce_clip((string) ($input['store_id'] ?? $_GET['store_id'] ?? $storeId), 64);
        if ($sid === '') {
            souq_ce_json(['success' => false, 'message' => 'store_id is required.', 'data' => []], 422);
            return true;
        }
        if (function_exists('souq_lite_find_store_by_id') && !souq_lite_find_store_by_id($pdo, $sid)) {
            souq_ce_json(['success' => false, 'message' => 'Store not found.', 'data' => []], 404);
            return true;
        }
        if ($uri === '/storefront/product-reviews') {
            souq_ce_public_reviews($pdo, $method, $sid, $input);
            return true;
        }
        if ($method === 'GET') {
            $pid = souq_ce_clip((string) ($_GET['product_id'] ?? ''), 64);
            $sql = "SELECT * FROM product_questions WHERE store_id = ? AND status = 'answered'";
            $args = [$sid];
            if ($pid !== '') {
                $sql .= ' AND product_id = ?';
                $args[] = $pid;
            }
            $st = $pdo->prepare($sql . ' ORDER BY created_at DESC LIMIT 50');
            $st->execute($args);
            souq_ce_json(['success' => true, 'data' => array_map('souq_ce_format_question', $st->fetchAll(PDO::FETCH_ASSOC)), 'store_id' => $sid]);
            return true;
        }
        if ($method !== 'POST') {
            souq_ce_json(['success' => false, 'message' => 'Method not allowed.'], 405);
            return true;
        }
        $saved = souq_ce_insert_question($pdo, $sid, $input);
        if (isset($saved['error'])) {
            souq_ce_json(['success' => false, 'message' => $saved['error']], 422);
            return true;
        }
        souq_ce_json(['success' => true, 'data' => $saved['row'], 'store_id' => $sid], 201);
        return true;
    }

    $sid = (string) $m[1];
    $kind = (string) $m[2];
    $rowId = (string) ($m[3] ?? '');
    if (function_exists('souq_gate_require') && !souq_gate_require($pdo, $sid)) {
        return true;
    }

    if ($kind === 'questions') {
        if ($method === 'GET' && $rowId === '') {
            [$page, $per, $off] = souq_ce_page();
            $where = 'store_id = ?';
            $args = [$sid];
            $q = souq_ce_clip((string) ($_GET['q'] ?? ''), 120);
            $status = souq_ce_clip((string) ($_GET['status'] ?? ''), 32);
            if ($status === 'pending' || $status === 'answered') {
                $where .= ' AND status = ?';
                $args[] = $status;
            }
            if ($q !== '') {
                $where .= ' AND (customer_name LIKE ? OR customer_phone LIKE ? OR product_name LIKE ? OR question LIKE ? OR question_no LIKE ?)';
                $like = '%' . $q . '%';
                array_push($args, $like, $like, $like, $like, $like);
            }
            $cnt = $pdo->prepare("SELECT COUNT(*) FROM product_questions WHERE {$where}");
            $cnt->execute($args);
            $st = $pdo->prepare("SELECT * FROM product_questions WHERE {$where} ORDER BY created_at DESC LIMIT {$per} OFFSET {$off}");
            $st->execute($args);
            $kpi = $pdo->prepare("SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'answered' THEN 1 ELSE 0 END) AS answered FROM product_questions WHERE store_id = ?");
            $kpi->execute([$sid]);
            $k = $kpi->fetch(PDO::FETCH_ASSOC) ?: [];
            $n = (int) ($k['total'] ?? 0);
            $answered = (int) ($k['answered'] ?? 0);
            $avgSql = souq_ce_mysql($pdo)
                ? "SELECT AVG(TIMESTAMPDIFF(SECOND, created_at, answered_at)) FROM product_questions WHERE store_id = ? AND status = 'answered' AND answered_at IS NOT NULL AND created_at IS NOT NULL"
                : "SELECT AVG((julianday(answered_at) - julianday(created_at)) * 86400) FROM product_questions WHERE store_id = ? AND status = 'answered' AND answered_at IS NOT NULL AND created_at IS NOT NULL";
            $avgSt = $pdo->prepare($avgSql);
            $avgSt->execute([$sid]);
            $avgSec = (float) ($avgSt->fetchColumn() ?: 0);
            souq_ce_json([
                'success' => true,
                'data' => array_map('souq_ce_format_question', $st->fetchAll(PDO::FETCH_ASSOC)),
                'count' => (int) $cnt->fetchColumn(),
                'page' => $page,
                'per_page' => $per,
                'kpis' => [
                    'total' => $n,
                    'answered' => $answered,
                    'pending' => max(0, $n - $answered),
                    'response_rate' => $n > 0 ? round(($answered / $n) * 100) : 0,
                    'avg_response_hours' => $avgSec > 0 ? round($avgSec / 3600, 1) : 0,
                ],
                'store_id' => $sid,
            ]);
            return true;
        }
        if ($method === 'POST' && $rowId === '') {
            $saved = souq_ce_insert_question($pdo, $sid, $input);
            if (isset($saved['error'])) {
                souq_ce_json(['success' => false, 'message' => $saved['error']], 422);
                return true;
            }
            souq_ce_json(['success' => true, 'data' => $saved['row']], 201);
            return true;
        }
        if (($method === 'PATCH' || $method === 'PUT') && $rowId !== '') {
            $st = $pdo->prepare('SELECT * FROM product_questions WHERE store_id = ? AND id = ?');
            $st->execute([$sid, $rowId]);
            $row = $st->fetch(PDO::FETCH_ASSOC);
            if (!$row) {
                souq_ce_json(['success' => false, 'message' => 'Question not found.'], 404);
                return true;
            }
            $answer = array_key_exists('answer', $input) ? souq_ce_clip((string) $input['answer'], 4000) : (string) ($row['answer'] ?? '');
            $status = $answer !== '' ? 'answered' : 'pending';
            $pdo->prepare('UPDATE product_questions SET answer = ?, status = ?, answered_at = ? WHERE store_id = ? AND id = ?')
                ->execute([$answer !== '' ? $answer : null, $status, $answer !== '' ? souq_ce_now() : null, $sid, $rowId]);
            $st->execute([$sid, $rowId]);
            souq_ce_json(['success' => true, 'data' => souq_ce_format_question($st->fetch(PDO::FETCH_ASSOC) ?: [])]);
            return true;
        }
    }

    if ($kind === 'reviews') {
        if ($method === 'GET' && $rowId === '') {
            [$page, $per, $off] = souq_ce_page();
            $where = 'store_id = ?';
            $args = [$sid];
            $q = souq_ce_clip((string) ($_GET['q'] ?? ''), 120);
            $status = souq_ce_clip((string) ($_GET['status'] ?? ''), 32);
            $rating = (int) ($_GET['rating'] ?? 0);
            if ($q !== '') {
                $extra = '';
                if (souq_ce_has_col($pdo, 'reviews', 'customer_phone')) {
                    $extra .= ' OR customer_phone LIKE ?';
                }
                if (souq_ce_has_col($pdo, 'reviews', 'review_no')) {
                    $extra .= ' OR review_no LIKE ?';
                }
                $where .= ' AND (name LIKE ? OR name_en LIKE ? OR comment LIKE ? OR comment_en LIKE ? OR id LIKE ?' . $extra
                    . ' OR EXISTS (SELECT 1 FROM products p WHERE p.store_id = reviews.store_id AND p.id = reviews.product_id AND (p.name LIKE ? OR p.name_ar LIKE ?)))';
                $like = '%' . $q . '%';
                array_push($args, $like, $like, $like, $like, $like);
                if (souq_ce_has_col($pdo, 'reviews', 'customer_phone')) {
                    $args[] = $like;
                }
                if (souq_ce_has_col($pdo, 'reviews', 'review_no')) {
                    $args[] = $like;
                }
                array_push($args, $like, $like);
            }
            if ($rating >= 1 && $rating <= 5) {
                $where .= ' AND rating = ?';
                $args[] = $rating;
            }
            if (in_array($status, ['pending', 'published', 'hidden'], true)) {
                $where .= ' AND ' . souq_ce_review_status_sql($pdo, $status);
            }
            $cnt = $pdo->prepare("SELECT COUNT(*) FROM reviews WHERE {$where}");
            $cnt->execute($args);
            $st = $pdo->prepare("SELECT * FROM reviews WHERE {$where} ORDER BY created_at DESC, id DESC LIMIT {$per} OFFSET {$off}");
            $st->execute($args);
            $pendingSql = souq_ce_review_status_sql($pdo, 'pending');
            $cutExpr = souq_ce_mysql($pdo) ? 'DATE_SUB(NOW(), INTERVAL 30 DAY)' : "datetime('now', '-30 days')";
            $kpi = $pdo->prepare("SELECT COUNT(*) AS total, AVG(rating) AS avg_rating, SUM(CASE WHEN {$pendingSql} THEN 1 ELSE 0 END) AS pending, SUM(CASE WHEN COALESCE(created_at, date) >= {$cutExpr} THEN 1 ELSE 0 END) AS new_reviews FROM reviews WHERE store_id = ?");
            $kpi->execute([$sid]);
            $k = $kpi->fetch(PDO::FETCH_ASSOC) ?: [];
            $fmt = [];
            foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
                $fmt[] = souq_ce_format_review($pdo, $r);
            }
            souq_ce_json([
                'success' => true,
                'data' => $fmt,
                'count' => (int) $cnt->fetchColumn(),
                'page' => $page,
                'per_page' => $per,
                'kpis' => [
                    'avg_rating' => round((float) ($k['avg_rating'] ?? 0), 1),
                    'total' => (int) ($k['total'] ?? 0),
                    'pending' => (int) ($k['pending'] ?? 0),
                    'new_reviews' => (int) ($k['new_reviews'] ?? 0),
                ],
                'store_id' => $sid,
            ]);
            return true;
        }
        if ($method === 'POST' && $rowId === '') {
            $name = souq_ce_clip((string) ($input['customer_name'] ?? $input['name'] ?? ''), 191);
            $comment = souq_ce_clip((string) ($input['comment'] ?? ''), 2000);
            if ($name === '' || $comment === '') {
                souq_ce_json(['success' => false, 'message' => 'Name and comment are required.'], 422);
                return true;
            }
            $id = 'rev-' . bin2hex(random_bytes(8));
            $pid = souq_ce_clip((string) ($input['product_id'] ?? ''), 64);
            if ($pid === '') {
                $pid = souq_ce_find_product_id($pdo, $sid, (string) ($input['product_name'] ?? ''));
            }
            $rating = min(5, max(1, (int) ($input['rating'] ?? 5)));
            $pdo->prepare(
                'INSERT INTO reviews (id, store_id, product_id, name, name_en, role, role_en, avatar, rating, comment, comment_en, verified, date, is_active, created_at, updated_at, customer_phone, status, review_no)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
            )->execute([
                $id, $sid, $pid ?: null, $name, souq_ce_clip((string) ($input['customer_name_en'] ?? $name), 191),
                souq_ce_clip((string) ($input['city'] ?? ''), 120), souq_ce_clip((string) ($input['city_en'] ?? ''), 120),
                '', $rating, $comment, souq_ce_clip((string) ($input['comment_en'] ?? $comment), 2000),
                0, date('Y-m-d'), 0, souq_ce_now(), souq_ce_now(),
                souq_ce_clip((string) ($input['customer_phone'] ?? ''), 64), 'pending',
                souq_ce_next_no($pdo, 'reviews', 'review_no', $sid),
            ]);
            $st = $pdo->prepare('SELECT * FROM reviews WHERE store_id = ? AND id = ?');
            $st->execute([$sid, $id]);
            souq_ce_json(['success' => true, 'data' => souq_ce_format_review($pdo, $st->fetch(PDO::FETCH_ASSOC) ?: [])], 201);
            return true;
        }
        if (($method === 'PATCH' || $method === 'PUT') && $rowId !== '') {
            $st = $pdo->prepare('SELECT * FROM reviews WHERE store_id = ? AND id = ?');
            $st->execute([$sid, $rowId]);
            $row = $st->fetch(PDO::FETCH_ASSOC);
            if (!$row) {
                souq_ce_json(['success' => false, 'message' => 'Review not found.'], 404);
                return true;
            }
            $reply = array_key_exists('reply', $input) ? souq_ce_clip((string) $input['reply'], 4000) : (string) ($row['reply'] ?? '');
            $status = souq_ce_clip((string) ($input['status'] ?? souq_ce_review_status($row)), 32);
            if (!in_array($status, ['pending', 'published', 'hidden'], true)) {
                $status = souq_ce_review_status($row);
            }
            $pdo->prepare('UPDATE reviews SET reply = ?, reply_at = ?, status = ?, is_active = ?, updated_at = ? WHERE store_id = ? AND id = ?')
                ->execute([$reply !== '' ? $reply : null, $reply !== '' ? souq_ce_now() : ($row['reply_at'] ?? null), $status, $status === 'published' ? 1 : 0, souq_ce_now(), $sid, $rowId]);
            $st->execute([$sid, $rowId]);
            souq_ce_json(['success' => true, 'data' => souq_ce_format_review($pdo, $st->fetch(PDO::FETCH_ASSOC) ?: [])]);
            return true;
        }
    }

    souq_ce_json(['success' => false, 'message' => 'Method not allowed.'], 405);
    return true;
}
