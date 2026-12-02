import fs from 'fs';

const FILES = ['public/api/live_extensions.php', 'public/api/live_extensions_r2.php'];

for (const file of FILES) {
  let s = fs.readFileSync(file, 'utf8');

  const old = `        $consume = souq_ai_consume($pdo, $storeId, 'message');
        if (empty($consume['ok'])) {
            http_response_code(429);
            echo json_encode([
                'ok' => false,
                'code' => $consume['code'] ?? 'message_quota_exhausted',
                'message' => 'Monthly AI message quota reached for this store. Buy credits or wait for reset.',
                'message_ar' => 'انتهت حصة رسائل الذكاء الاصطناعي لهذا المتجر. اشترِ رصيداً أو انتظر إعادة التعيين.',
                'payment_required' => true,
                'quota' => $consume['snapshot'] ?? null,
            ], JSON_UNESCAPED_UNICODE);
            return true;
        }
        $locale = str_starts_with(strtolower((string)($input['locale'] ?? '')), 'ar') ? 'ar' : 'en';`;

  const neu = `        // Soft pre-check only — charge wallet AFTER successful Gemini reply (avoid 504 burn).
        $pre = souq_ai_quota_snapshot($pdo, $storeId);
        if (((int)($pre['messages_remaining'] ?? 0)) <= 0) {
            http_response_code(429);
            echo json_encode([
                'ok' => false,
                'code' => 'message_quota_exhausted',
                'message' => 'Monthly AI message quota reached for this store. Buy credits or wait for reset.',
                'message_ar' => 'انتهت حصة رسائل الذكاء الاصطناعي لهذا المتجر. اشترِ رصيداً أو انتظر إعادة التعيين.',
                'payment_required' => true,
                'quota' => $pre,
            ], JSON_UNESCAPED_UNICODE);
            return true;
        }
        $locale = str_starts_with(strtolower((string)($input['locale'] ?? '')), 'ar') ? 'ar' : 'en';`;

  if (s.includes(old)) {
    s = s.replace(old, neu);
    console.log(file, 'precheck');
  } else if (s.includes('Soft pre-check only')) {
    console.log(file, 'precheck already');
  } else {
    console.warn(file, 'precheck block not found');
  }

  s = s.replace(`], 28, souq_gemini_api_key());`, `], 12, souq_gemini_api_key());`);

  const refundBlock = `        if ($text === '') {
            // Refund one message credit on hard failure
            try {
                foreach ([souq_ai_period_key(), souq_ai_day_key()] as $pk) {
                    $st = $pdo->prepare('SELECT messages_used FROM ai_generation_usage WHERE store_id = ? AND period_key = ?');
                    $st->execute([$storeId, $pk]);
                    $used = max(0, (int)($st->fetchColumn() ?: 0) - 1);
                    $pdo->prepare('UPDATE ai_generation_usage SET messages_used = ?, updated_at = ? WHERE store_id = ? AND period_key = ?')
                        ->execute([$used, date('c'), $storeId, $pk]);
                }
            } catch (Throwable) { /* ignore */ }
            http_response_code(502);`;
  const refundNew = `        if ($text === '') {
            http_response_code(502);`;
  if (s.includes(refundBlock)) {
    s = s.replace(refundBlock, refundNew);
    console.log(file, 'refund removed');
  }

  const successOld = `        echo json_encode([
            'ok' => true,
            'module' => $module,
            'data' => [
                'content' => mb_substr($text, 0, 8000),
                'model' => $usedModel,
                'store_id' => $storeId,
            ],
            'quota' => souq_ai_quota_snapshot($pdo, $storeId),
            'message' => 'AI text generated.',
        ], JSON_UNESCAPED_UNICODE);`;
  const successNew = `        souq_ai_consume($pdo, $storeId, 'message');
        echo json_encode([
            'ok' => true,
            'module' => $module,
            'data' => [
                'content' => mb_substr($text, 0, 8000),
                'model' => $usedModel,
                'store_id' => $storeId,
            ],
            'quota' => souq_ai_quota_snapshot($pdo, $storeId),
            'message' => 'AI text generated.',
        ], JSON_UNESCAPED_UNICODE);`;
  if (s.includes(successOld) && !s.includes(`souq_ai_consume($pdo, $storeId, 'message');\n        echo json_encode([`)) {
    s = s.replace(successOld, successNew);
    console.log(file, 'consume-after-success');
  }

  fs.writeFileSync(file, s);
}
console.log('OK');
