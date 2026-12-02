/**
 * Hotfix: Gemini model order + message quota + /ai-suite/text|run|automation/ask
 * Patches both live_extensions.php and live_extensions_r2.php identically.
 */
import fs from 'fs';

const FILES = [
  'public/api/live_extensions.php',
  'public/api/live_extensions_r2.php',
];

function patchModels(s) {
  const resolveOld = `    // Retired for new users (Google 404 → migrate to 3.8 Flash).
    if ($model === '' || $model === 'gemini-2.0-flash' || $model === 'gemini-2.5-flash' || $model === 'gemini-2.5-flash-lite') {
        return 'gemini-3.8-flash';
    }`;
  const resolveNew = `    // New AI Studio keys: 2.0/2.5 → 404. Prefer flash-latest (stable).
    // gemini-3.8-flash often 503 high-demand on free tier — keep as fallback only.
    if ($model === '' || $model === 'gemini-2.0-flash' || $model === 'gemini-2.5-flash' || $model === 'gemini-2.5-flash-lite' || $model === 'gemini-3.8-flash') {
        return 'gemini-flash-latest';
    }`;
  if (!s.includes(resolveOld) && !s.includes("return 'gemini-flash-latest';")) {
    throw new Error('resolve_text_model block not found');
  }
  if (s.includes(resolveOld)) s = s.replace(resolveOld, resolveNew);

  const candOld = `    // Keep short — nginx gateway ~60s; each attempt can take ~22s + one 503 retry.
    foreach (['gemini-3.8-flash', 'gemini-flash-latest'] as $fallback) {
        if (!in_array($fallback, $out, true)) {
            $out[] = $fallback;
        }
    }`;
  const candNew = `    // flash-latest first (works on free AI Studio). 3.8 often 503 — try last.
    foreach (['gemini-flash-latest', 'gemini-3.8-flash'] as $fallback) {
        if (!in_array($fallback, $out, true)) {
            $out[] = $fallback;
        }
    }`;
  if (s.includes(candOld)) s = s.replace(candOld, candNew);
  return s;
}

function patchUsageTables(s) {
  // Ensure messages_used column bootstrap after CREATE TABLE ai_generation_usage (mysql)
  const marker = `                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
                );
            } catch (Throwable) {
                /* ignore — AI routes still work with zero-usage fallback */
            }
            return;`;
  const withMsg = `                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
                );
                try {
                    $pdo->exec('ALTER TABLE \`ai_generation_usage\` ADD COLUMN \`messages_used\` INT NOT NULL DEFAULT 0 AFTER \`videos_used\`');
                } catch (Throwable) { /* column may exist */ }
            } catch (Throwable) {
                /* ignore — AI routes still work with zero-usage fallback */
            }
            return;`;
  if (s.includes('ADD COLUMN `messages_used`') || s.includes('ADD COLUMN \\`messages_used\\`')) {
    return s;
  }
  if (!s.includes(marker)) {
    console.warn('usage table marker not found — skip ALTER bootstrap');
    return s;
  }
  return s.replace(marker, withMsg);
}

function patchUsageFunctions(s) {
  // Expand usage_for_period + bump to include messages
  const usageOld = `function souq_ai_usage_for_period(PDO $pdo, string $storeId, string $period): array
{
    try {
        $st = $pdo->prepare('SELECT images_used, videos_used FROM ai_generation_usage WHERE store_id = ? AND period_key = ?');
        $st->execute([$storeId, $period]);
        $row = $st->fetch() ?: ['images_used' => 0, 'videos_used' => 0];

        return [
            'images_used' => (int) ($row['images_used'] ?? 0),
            'videos_used' => (int) ($row['videos_used'] ?? 0),
        ];
    } catch (Throwable) {
        return ['images_used' => 0, 'videos_used' => 0];
    }
}`;
  const usageNew = `function souq_ai_usage_for_period(PDO $pdo, string $storeId, string $period): array
{
    try {
        $st = $pdo->prepare('SELECT images_used, videos_used, messages_used FROM ai_generation_usage WHERE store_id = ? AND period_key = ?');
        $st->execute([$storeId, $period]);
        $row = $st->fetch() ?: ['images_used' => 0, 'videos_used' => 0, 'messages_used' => 0];

        return [
            'images_used' => (int) ($row['images_used'] ?? 0),
            'videos_used' => (int) ($row['videos_used'] ?? 0),
            'messages_used' => (int) ($row['messages_used'] ?? 0),
        ];
    } catch (Throwable) {
        try {
            $st = $pdo->prepare('SELECT images_used, videos_used FROM ai_generation_usage WHERE store_id = ? AND period_key = ?');
            $st->execute([$storeId, $period]);
            $row = $st->fetch() ?: ['images_used' => 0, 'videos_used' => 0];
            return [
                'images_used' => (int) ($row['images_used'] ?? 0),
                'videos_used' => (int) ($row['videos_used'] ?? 0),
                'messages_used' => 0,
            ];
        } catch (Throwable) {
            return ['images_used' => 0, 'videos_used' => 0, 'messages_used' => 0];
        }
    }
}`;
  if (s.includes(usageOld)) s = s.replace(usageOld, usageNew);

  const bumpOld = `function souq_ai_bump_usage(PDO $pdo, string $storeId, string $period, string $kind): void
{
    $st = $pdo->prepare('SELECT images_used, videos_used FROM ai_generation_usage WHERE store_id = ? AND period_key = ?');
    $st->execute([$storeId, $period]);
    $row = $st->fetch();
    $images = (int) ($row['images_used'] ?? 0);
    $videos = (int) ($row['videos_used'] ?? 0);
    if ($kind === 'video') {
        $videos++;
    } else {
        $images++;
    }
    if ($row) {
        $pdo->prepare('UPDATE ai_generation_usage SET images_used = ?, videos_used = ?, updated_at = ? WHERE store_id = ? AND period_key = ?')
            ->execute([$images, $videos, date('c'), $storeId, $period]);
    } else {
        $pdo->prepare('INSERT INTO ai_generation_usage (store_id, period_key, images_used, videos_used, updated_at) VALUES (?,?,?,?,?)')
            ->execute([$storeId, $period, $images, $videos, date('c')]);
    }
}`;
  const bumpNew = `function souq_ai_bump_usage(PDO $pdo, string $storeId, string $period, string $kind): void
{
    $st = $pdo->prepare('SELECT images_used, videos_used, messages_used FROM ai_generation_usage WHERE store_id = ? AND period_key = ?');
    try {
        $st->execute([$storeId, $period]);
    } catch (Throwable) {
        $st = $pdo->prepare('SELECT images_used, videos_used FROM ai_generation_usage WHERE store_id = ? AND period_key = ?');
        $st->execute([$storeId, $period]);
    }
    $row = $st->fetch();
    $images = (int) ($row['images_used'] ?? 0);
    $videos = (int) ($row['videos_used'] ?? 0);
    $messages = (int) ($row['messages_used'] ?? 0);
    if ($kind === 'video') {
        $videos++;
    } elseif ($kind === 'message' || $kind === 'text') {
        $messages++;
    } else {
        $images++;
    }
    if ($row) {
        try {
            $pdo->prepare('UPDATE ai_generation_usage SET images_used = ?, videos_used = ?, messages_used = ?, updated_at = ? WHERE store_id = ? AND period_key = ?')
                ->execute([$images, $videos, $messages, date('c'), $storeId, $period]);
        } catch (Throwable) {
            $pdo->prepare('UPDATE ai_generation_usage SET images_used = ?, videos_used = ?, updated_at = ? WHERE store_id = ? AND period_key = ?')
                ->execute([$images, $videos, date('c'), $storeId, $period]);
        }
    } else {
        try {
            $pdo->prepare('INSERT INTO ai_generation_usage (store_id, period_key, images_used, videos_used, messages_used, updated_at) VALUES (?,?,?,?,?,?)')
                ->execute([$storeId, $period, $images, $videos, $messages, date('c')]);
        } catch (Throwable) {
            $pdo->prepare('INSERT INTO ai_generation_usage (store_id, period_key, images_used, videos_used, updated_at) VALUES (?,?,?,?,?)')
                ->execute([$storeId, $period, $images, $videos, date('c')]);
        }
    }
}`;
  if (s.includes(bumpOld)) s = s.replace(bumpOld, bumpNew);

  // Snapshot: add messages_used / remaining
  const snapNeedle = `        'messages_limit' => (int) ($limits['messages'] ?? 30),
        'upgrade_hint' => [`;
  const snapRepl = `        'messages_limit' => (int) ($limits['messages'] ?? 30),
        'messages_used' => (int) ($monthUsage['messages_used'] ?? 0),
        'messages_remaining' => max(0, (int) ($limits['messages'] ?? 30) - (int) ($monthUsage['messages_used'] ?? 0)),
        'messages_used_today' => (int) ($dayUsage['messages_used'] ?? 0),
        'upgrade_hint' => [`;
  if (s.includes(snapNeedle) && !s.includes("'messages_used' => (int) ($monthUsage['messages_used']")) {
    s = s.replace(snapNeedle, snapRepl);
  }

  // consume: support message kind
  const consumeOld = `function souq_ai_consume(PDO $pdo, string $storeId, string $kind): array
{
    $snap = souq_ai_quota_snapshot($pdo, $storeId);
    if ($kind === 'video') {
        if (($snap['videos_remaining_today'] ?? 0) <= 0) {
            return ['ok' => false, 'code' => 'video_daily_quota_exhausted', 'snapshot' => $snap];
        }
        if (($snap['videos_limit'] - $snap['videos_used']) <= 0) {
            return ['ok' => false, 'code' => 'video_quota_exhausted', 'snapshot' => $snap];
        }
    } else {
        if (($snap['images_remaining_today'] ?? 0) <= 0) {
            return ['ok' => false, 'code' => 'image_daily_quota_exhausted', 'snapshot' => $snap];
        }
        if (($snap['images_limit'] - $snap['images_used']) <= 0) {
            return ['ok' => false, 'code' => 'image_quota_exhausted', 'snapshot' => $snap];
        }
    }

    $period = $snap['period_key'];
    $day = $snap['day_key'] ?? souq_ai_day_key();
    souq_ai_bump_usage($pdo, $storeId, $period, $kind);
    souq_ai_bump_usage($pdo, $storeId, $day, $kind);

    return ['ok' => true, 'snapshot' => souq_ai_quota_snapshot($pdo, $storeId)];
}`;
  const consumeNew = `function souq_ai_consume(PDO $pdo, string $storeId, string $kind): array
{
    $snap = souq_ai_quota_snapshot($pdo, $storeId);
    if ($kind === 'video') {
        if (($snap['videos_remaining_today'] ?? 0) <= 0) {
            return ['ok' => false, 'code' => 'video_daily_quota_exhausted', 'snapshot' => $snap];
        }
        if (($snap['videos_limit'] - $snap['videos_used']) <= 0) {
            return ['ok' => false, 'code' => 'video_quota_exhausted', 'snapshot' => $snap];
        }
    } elseif ($kind === 'message' || $kind === 'text') {
        if (($snap['messages_remaining'] ?? 0) <= 0) {
            return ['ok' => false, 'code' => 'message_quota_exhausted', 'snapshot' => $snap];
        }
    } else {
        if (($snap['images_remaining_today'] ?? 0) <= 0) {
            return ['ok' => false, 'code' => 'image_daily_quota_exhausted', 'snapshot' => $snap];
        }
        if (($snap['images_limit'] - $snap['images_used']) <= 0) {
            return ['ok' => false, 'code' => 'image_quota_exhausted', 'snapshot' => $snap];
        }
    }

    $period = $snap['period_key'];
    $day = $snap['day_key'] ?? souq_ai_day_key();
    souq_ai_bump_usage($pdo, $storeId, $period, $kind);
    souq_ai_bump_usage($pdo, $storeId, $day, $kind);

    return ['ok' => true, 'snapshot' => souq_ai_quota_snapshot($pdo, $storeId)];
}`;
  if (s.includes(consumeOld)) s = s.replace(consumeOld, consumeNew);

  return s;
}

const AI_SUITE_TEXT_BLOCK = `
    // ── AI Suite text / automation (Gemini Free Tier · store_id wallet) ──
    if (($uri === '/ai-suite/text' || $uri === '/ai-suite/automation/ask' || $uri === '/ai-suite/run') && $method === 'POST') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['ok' => false, 'message' => 'store_id is required.']);
            return true;
        }
        $prompt = trim((string)($input['prompt'] ?? $input['question'] ?? $input['message'] ?? ''));
        $module = trim((string)($input['module'] ?? ($uri === '/ai-suite/automation/ask' ? 'automation' : 'text')));
        if ($prompt === '') {
            http_response_code(422);
            echo json_encode(['ok' => false, 'code' => 'empty_prompt', 'message' => 'Prompt is required.']);
            return true;
        }
        $consume = souq_ai_consume($pdo, $storeId, 'message');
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
        $locale = str_starts_with(strtolower((string)($input['locale'] ?? '')), 'ar') ? 'ar' : 'en';
        $system = $locale === 'ar'
            ? 'أنت مساعد متجر إلكتروني سعودي لمنصة سوق. أجب باختصار ووضوح بالعربية الفصحى فقط. لا تخترع أرقاماً أو طلبات أو مخزوناً.'
            : 'You are a Saudi e-commerce store assistant for Souq Platform. Reply briefly in English only. Never invent metrics, orders, or stock.';
        if ($module === 'seo_assistant' || $module === 'seo') {
            $system .= $locale === 'ar'
                ? ' ركّز على عناوين ووصف سيو بدون ادعاء ترتيب مزيف.'
                : ' Focus on SEO titles/descriptions. Never invent rankings.';
        }
        $instruction = $system . "\\n\\nMerchant request:\\n" . $prompt;
        $text = '';
        $usedModel = '';
        $lastErr = 'AI text provider returned an error.';
        foreach (souq_gemini_text_model_candidates() as $model) {
            $url = 'https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode($model) . ':generateContent';
            $res = souq_gemini_curl_json_retry($url, [
                'contents' => [['parts' => [['text' => $instruction]]]],
                'generationConfig' => souq_gemini_text_generation_config($model, [
                    'temperature' => 0.5,
                    'maxOutputTokens' => 1024,
                ]),
            ], 28, souq_gemini_api_key());
            if ($res['raw'] === false || $res['status'] < 200 || $res['status'] >= 300) {
                $decoded = json_decode((string)$res['raw'], true);
                $lastErr = (string)($decoded['error']['message'] ?? ($res['err'] !== '' ? $res['err'] : $lastErr));
                continue;
            }
            $json = json_decode((string)$res['raw'], true);
            foreach (($json['candidates'][0]['content']['parts'] ?? []) as $part) {
                if (!empty($part['text'])) {
                    $text .= (string)$part['text'];
                }
            }
            $text = trim($text);
            if (mb_strlen($text) >= 2) {
                $usedModel = $model;
                break;
            }
            $lastErr = 'AI returned empty text.';
        }
        if ($text === '') {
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
            http_response_code(502);
            echo json_encode([
                'ok' => false,
                'code' => 'provider_error',
                'message' => mb_substr($lastErr, 0, 280),
            ], JSON_UNESCAPED_UNICODE);
            return true;
        }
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
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

`;

function patchAiSuiteRoutes(s) {
  if (s.includes("'/ai-suite/text'") && s.includes('souq_ai_consume($pdo, $storeId, \'message\')')) {
    return s;
  }
  const anchor = `    if ($uri === '/ai-suite/status' && $method === 'GET') {`;
  if (!s.includes(anchor)) throw new Error('ai-suite/status anchor missing');
  return s.replace(anchor, AI_SUITE_TEXT_BLOCK + anchor);
}

function shortenEnhanceTimeout(s) {
  // Reduce per-model enhance timeout from 22 → 18 so fallbacks fit under gateway
  return s.replace(
    `        ], 22, $apiKey);

        if ($res['raw'] === false || $res['status'] < 200 || $res['status'] >= 300) {
            $msg = $res['err'] !== '' ? $res['err'] : 'AI prompt enhance returned an error.';`,
    `        ], 18, $apiKey);

        if ($res['raw'] === false || $res['status'] < 200 || $res['status'] >= 300) {
            $msg = $res['err'] !== '' ? $res['err'] : 'AI prompt enhance returned an error.';`,
  );
}

for (const file of FILES) {
  let s = fs.readFileSync(file, 'utf8');
  s = patchModels(s);
  s = patchUsageTables(s);
  s = patchUsageFunctions(s);
  s = patchAiSuiteRoutes(s);
  s = shortenEnhanceTimeout(s);
  fs.writeFileSync(file, s);
  console.log('patched', file, 'bytes', s.length);
}
console.log('OK');
