<?php

/**
 * Social Media AI Agents — dual-path Hostinger gateway (router.php).
 * Live web search via Gemini Google Search + this store catalog only.
 * Zero invented KPIs. store_id required (no Flora fallback).
 */

declare(strict_types=1);

function souq_social_ai_ensure_tables(PDO $pdo): void
{
    static $done = false;
    if ($done) {
        return;
    }
    $pdo->exec("CREATE TABLE IF NOT EXISTS social_ai_agent_settings (
        id VARCHAR(64) PRIMARY KEY,
        store_id VARCHAR(64) NOT NULL UNIQUE,
        enabled TINYINT(1) NOT NULL DEFAULT 0,
        default_platform VARCHAR(32) NULL,
        competitor_hint VARCHAR(255) NULL,
        preferences JSON NULL,
        created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX (store_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

    $pdo->exec("CREATE TABLE IF NOT EXISTS social_ai_agent_drafts (
        id VARCHAR(64) PRIMARY KEY,
        store_id VARCHAR(64) NOT NULL,
        agent_type VARCHAR(48) NOT NULL,
        status VARCHAR(32) NOT NULL DEFAULT 'pending_approval',
        platform VARCHAR(32) NULL,
        caption TEXT NULL,
        caption_ar TEXT NULL,
        image_url VARCHAR(1024) NULL,
        media_type VARCHAR(16) NOT NULL DEFAULT 'text',
        research JSON NULL,
        sources JSON NULL,
        scheduled_for TIMESTAMP NULL,
        social_post_id VARCHAR(64) NULL,
        error_message TEXT NULL,
        created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX store_status (store_id, status),
        INDEX store_agent (store_id, agent_type)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $done = true;
}

function souq_social_ai_gemini_key(): string
{
    if (function_exists('souq_gemini_api_key')) {
        $key = trim((string) souq_gemini_api_key());
        if ($key !== '' && $key !== 'MY_GEMINI_API_KEY') {
            return $key;
        }
    }
    if (function_exists('souq_load_root_env')) {
        $env = souq_load_root_env();
        $key = trim((string) ($env['GEMINI_API_KEY'] ?? ''));
        if ($key !== '' && $key !== 'MY_GEMINI_API_KEY') {
            return $key;
        }
    }
    $key = trim((string) (getenv('GEMINI_API_KEY') ?: ($_ENV['GEMINI_API_KEY'] ?? '')));
    if ($key === '' || $key === 'MY_GEMINI_API_KEY') {
        foreach ([dirname(__DIR__) . '/.env', dirname(__DIR__, 2) . '/.env', __DIR__ . '/.env'] as $envFile) {
            if (!is_file($envFile)) {
                continue;
            }
            $lines = @file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [];
            foreach ($lines as $line) {
                if (str_starts_with(trim($line), 'GEMINI_API_KEY=')) {
                    $key = trim(substr(trim($line), strlen('GEMINI_API_KEY=')), " \t\"'");
                    break 2;
                }
            }
        }
    }
    if ($key === 'MY_GEMINI_API_KEY') {
        return '';
    }

    return $key;
}

function souq_social_ai_http_json(string $url, array $payload, int $timeout = 75): ?array
{
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Accept: application/json'],
        CURLOPT_POSTFIELDS => json_encode($payload, JSON_UNESCAPED_UNICODE),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => $timeout,
        CURLOPT_SSL_VERIFYPEER => false,
    ]);
    $raw = curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    if (!is_string($raw) || $code >= 400) {
        return null;
    }
    $json = json_decode($raw, true);

    return is_array($json) ? $json : null;
}

function souq_social_ai_is_bot_challenge(string $text): bool
{
    $t = strtolower($text);

    return str_contains($t, 'bots use duckduckgo')
        || str_contains($t, 'complete the following challenge')
        || str_contains($t, 'select all squares')
        || str_contains($t, 'error-lite+')
        || str_contains($t, 'anomaly-modal')
        || str_contains($t, 'captcha')
        || str_contains($t, 'please email the following code');
}

/**
 * @return array{text: string, sources: list<array{title?: string, uri?: string}>, degraded?: bool}
 */
function souq_social_ai_live_search(string $query): array
{
    $apiKey = souq_social_ai_gemini_key();
    $text = '';
    $sources = [];

    if ($apiKey !== '') {
        $prompt = 'Search the live web for this query and summarize ONLY verifiable findings for a Saudi ecommerce merchant. '
            .'Focus on Instagram, TikTok, Snapchat, and Meta trends in KSA. '
            .'Never invent likes, followers, ROAS, or ad spend. Cite source titles/URLs when available.'."\n\nQuery: ".$query;
        $models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-flash-latest', 'gemini-2.5-flash-lite'];
        foreach ($models as $model) {
            $url = 'https://generativelanguage.googleapis.com/v1beta/models/'
                .rawurlencode($model).':generateContent?key='.rawurlencode($apiKey);
            // Prefer Google Search grounding when the model supports it
            $payloads = [
                [
                    'contents' => [['parts' => [['text' => $prompt]]]],
                    'tools' => [['google_search' => new stdClass]],
                    'generationConfig' => ['temperature' => 0.35, 'maxOutputTokens' => 2048],
                ],
                [
                    'contents' => [['parts' => [['text' => $prompt]]]],
                    'generationConfig' => ['temperature' => 0.4, 'maxOutputTokens' => 2048],
                ],
            ];
            foreach ($payloads as $payload) {
                $json = souq_social_ai_http_json($url, $payload, 80);
                if (!$json) {
                    continue;
                }
                $parts = $json['candidates'][0]['content']['parts'] ?? [];
                $chunkText = '';
                if (is_array($parts)) {
                    foreach ($parts as $p) {
                        if (!empty($p['text'])) {
                            $chunkText .= (string) $p['text'];
                        }
                    }
                }
                $chunks = $json['candidates'][0]['groundingMetadata']['groundingChunks'] ?? [];
                if (is_array($chunks)) {
                    foreach ($chunks as $chunk) {
                        $web = $chunk['web'] ?? null;
                        if (!is_array($web)) {
                            continue;
                        }
                        $uri = trim((string) ($web['uri'] ?? ''));
                        $title = trim((string) ($web['title'] ?? ''));
                        if ($uri !== '' || $title !== '') {
                            $sources[] = ['title' => $title !== '' ? $title : $uri, 'uri' => $uri];
                        }
                    }
                }
                if (trim($chunkText) !== '') {
                    $text = $chunkText;
                    break 2;
                }
            }
        }
    }

    // DuckDuckGo Instant Answer JSON (no CAPTCHA HTML wall)
    if (trim($text) === '' && !$sources) {
        $iaUrl = 'https://api.duckduckgo.com/?q='.rawurlencode($query).'&format=json&no_html=1&skip_disambig=1';
        $iaRaw = @file_get_contents(
            $iaUrl,
            false,
            stream_context_create([
                'http' => [
                    'timeout' => 18,
                    'header' => "User-Agent: SouqSocialAi/1.0 (+https://mieraf-ksa.com)\r\nAccept: application/json\r\n",
                ],
                'ssl' => ['verify_peer' => false, 'verify_peer_name' => false],
            ])
        );
        if (is_string($iaRaw) && $iaRaw !== '') {
            $ia = json_decode($iaRaw, true);
            if (is_array($ia)) {
                $parts = [];
                $abs = trim((string) ($ia['AbstractText'] ?? ''));
                $absUrl = trim((string) ($ia['AbstractURL'] ?? ''));
                $heading = trim((string) ($ia['Heading'] ?? ''));
                if ($abs !== '') {
                    $parts[] = ($heading !== '' ? $heading.': ' : '').$abs;
                }
                if ($absUrl !== '' && str_starts_with($absUrl, 'http')) {
                    $sources[] = ['title' => $heading !== '' ? $heading : (parse_url($absUrl, PHP_URL_HOST) ?: $absUrl), 'uri' => $absUrl];
                }
                foreach (array_slice($ia['RelatedTopics'] ?? [], 0, 8) as $topic) {
                    if (!is_array($topic)) {
                        continue;
                    }
                    if (!empty($topic['Topics']) && is_array($topic['Topics'])) {
                        foreach (array_slice($topic['Topics'], 0, 4) as $sub) {
                            if (!is_array($sub)) {
                                continue;
                            }
                            $t = trim((string) ($sub['Text'] ?? ''));
                            $u = trim((string) ($sub['FirstURL'] ?? ''));
                            if ($t !== '') {
                                $parts[] = $t;
                            }
                            if ($u !== '' && str_starts_with($u, 'http')) {
                                $sources[] = ['title' => mb_substr($t, 0, 80) ?: (parse_url($u, PHP_URL_HOST) ?: $u), 'uri' => $u];
                            }
                        }
                        continue;
                    }
                    $t = trim((string) ($topic['Text'] ?? ''));
                    $u = trim((string) ($topic['FirstURL'] ?? ''));
                    if ($t !== '') {
                        $parts[] = $t;
                    }
                    if ($u !== '' && str_starts_with($u, 'http')) {
                        $sources[] = ['title' => mb_substr($t, 0, 80) ?: (parse_url($u, PHP_URL_HOST) ?: $u), 'uri' => $u];
                    }
                }
                if ($parts) {
                    $text = "DuckDuckGo live results for: {$query}\n".implode("\n", array_slice($parts, 0, 12));
                }
            }
        }
    }

    // HTML scrape last — reject CAPTCHA / bot walls (never show to merchant)
    if (trim($text) === '' && !$sources) {
        $ddg = @file_get_contents(
            'https://html.duckduckgo.com/html/?q='.rawurlencode($query),
            false,
            stream_context_create([
                'http' => [
                    'timeout' => 20,
                    'header' => "User-Agent: Mozilla/5.0 (compatible; SouqSocialAi/1.0; +https://mieraf-ksa.com)\r\nAccept-Language: en-US,en;q=0.9,ar;q=0.8\r\n",
                ],
                'ssl' => ['verify_peer' => false, 'verify_peer_name' => false],
            ])
        );
        if (is_string($ddg) && $ddg !== '' && !souq_social_ai_is_bot_challenge($ddg)) {
            if (preg_match_all('/uddg=([^&\"]+)/', $ddg, $m)) {
                foreach (array_slice(array_unique($m[1]), 0, 8) as $enc) {
                    $uri = urldecode($enc);
                    if (str_starts_with($uri, 'http')) {
                        $sources[] = ['title' => parse_url($uri, PHP_URL_HOST) ?: $uri, 'uri' => $uri];
                    }
                }
            }
            $plain = mb_substr(trim(preg_replace('/\s+/', ' ', strip_tags($ddg)) ?? ''), 0, 3500);
            if ($plain !== '' && !souq_social_ai_is_bot_challenge($plain)) {
                $text = $plain;
            }
        }
    }

    $degraded = false;
    if (trim($text) === '' || souq_social_ai_is_bot_challenge($text)) {
        $degraded = true;
        $text = 'Live web search unavailable or blocked. Use only the provided store catalog facts. Do not invent competitor follower counts, ROAS, or engagement metrics. Suggest honest KSA social posting angles from catalog only.';
        $sources = [];
    }

    return ['text' => trim($text), 'sources' => array_slice($sources, 0, 12), 'degraded' => $degraded];
}

/**
 * @return list<array{id: string, name: string, name_ar: string, price: mixed, image_url: ?string, category: ?string}>
 */
function souq_social_ai_catalog(PDO $pdo, string $storeId): array
{
    try {
        $st = $pdo->prepare('SELECT id, name, name_ar, price, image_url, category FROM products WHERE store_id = ? ORDER BY updated_at DESC LIMIT 24');
        $st->execute([$storeId]);
        $out = [];
        foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $p) {
            $out[] = [
                'id' => (string) $p['id'],
                'name' => (string) ($p['name'] ?: $p['name_ar'] ?: ''),
                'name_ar' => (string) ($p['name_ar'] ?: ''),
                'price' => $p['price'],
                'image_url' => !empty($p['image_url']) ? (string) $p['image_url'] : null,
                'category' => !empty($p['category']) ? (string) $p['category'] : null,
            ];
        }

        return $out;
    } catch (Throwable) {
        return [];
    }
}

function souq_social_ai_store_name(PDO $pdo, string $storeId): string
{
    try {
        $st = $pdo->prepare('SELECT name FROM stores WHERE id = ? LIMIT 1');
        $st->execute([$storeId]);
        $n = $st->fetchColumn();

        return $n ? (string) $n : $storeId;
    } catch (Throwable) {
        return $storeId;
    }
}

/**
 * @param list<array<string,mixed>> $products
 * @param list<array{title?:string,uri?:string}> $sources
 * @return array{insights: list<array<string,string>>, drafts: list<array<string,mixed>>}
 */
function souq_social_ai_structure(string $agent, string $storeName, string $niche, array $products, string $searchText, array $sources, string $hint): array
{
    $apiKey = souq_social_ai_gemini_key();
    $productLines = [];
    foreach (array_slice($products, 0, 16) as $p) {
        $productLines[] = '- '.$p['id'].' | '.$p['name'].($p['name_ar'] ? ' / '.$p['name_ar'] : '').' | SAR '.($p['price'] ?? '?').' | img='.($p['image_url'] ?: 'none');
    }
    $sourceLines = [];
    foreach (array_slice($sources, 0, 10) as $s) {
        $sourceLines[] = '- '.($s['title'] ?? 'source').' → '.($s['uri'] ?? '');
    }

    $system = 'Return STRICT JSON only with keys insights[] and drafts[]. '
        .'insights items: title, summary, title_ar, summary_ar. '
        .'drafts items: platform (instagram|facebook|tiktok|snapchat), caption, caption_ar, media_type, image_url (catalog only or empty), hook, hook_ar. '
        .'Never invent likes/followers/ROAS. Max 4 insights, max 3 drafts. Saudi ecommerce focus.';

    $user = "Agent: {$agent}\nStore: {$storeName}\nNiche: {$niche}\nCompetitor hint: ".($hint !== '' ? $hint : 'none')
        ."\n\nCATALOG:\n".(implode("\n", $productLines) ?: '(empty)')
        ."\n\nSOURCES:\n".(implode("\n", $sourceLines) ?: '(none)')
        ."\n\nLIVE SEARCH NOTES:\n".mb_substr($searchText, 0, 6000);

    $raw = '';
    if ($apiKey !== '') {
        $url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key='.rawurlencode($apiKey);
        $json = souq_social_ai_http_json($url, [
            'systemInstruction' => ['parts' => [['text' => $system]]],
            'contents' => [['parts' => [['text' => $user]]]],
            'generationConfig' => [
                'temperature' => 0.4,
                'maxOutputTokens' => 2500,
                'responseMimeType' => 'application/json',
            ],
        ], 90);
        $parts = $json['candidates'][0]['content']['parts'] ?? [];
        if (is_array($parts)) {
            foreach ($parts as $p) {
                if (!empty($p['text'])) {
                    $raw .= (string) $p['text'];
                }
            }
        }
    }

    $parsed = json_decode(trim($raw), true);
    if (!is_array($parsed) && preg_match('/\{.*\}/s', $raw, $m)) {
        $parsed = json_decode($m[0], true);
    }
    if (!is_array($parsed)) {
        return ['insights' => [], 'drafts' => []];
    }

    $insights = [];
    foreach (($parsed['insights'] ?? []) as $row) {
        if (!is_array($row)) {
            continue;
        }
        $title = trim((string) ($row['title'] ?? ''));
        $summary = trim((string) ($row['summary'] ?? ''));
        if ($title === '' && $summary === '') {
            continue;
        }
        $insights[] = [
            'title' => $title,
            'summary' => $summary,
            'title_ar' => trim((string) ($row['title_ar'] ?? '')),
            'summary_ar' => trim((string) ($row['summary_ar'] ?? '')),
        ];
    }

    $catalogImages = [];
    foreach ($products as $p) {
        if (!empty($p['image_url'])) {
            $catalogImages[] = (string) $p['image_url'];
        }
    }

    $drafts = [];
    $allowed = ['instagram', 'facebook', 'tiktok', 'snapchat'];
    foreach (($parsed['drafts'] ?? []) as $row) {
        if (!is_array($row)) {
            continue;
        }
        $caption = trim((string) ($row['caption'] ?? ''));
        $captionAr = trim((string) ($row['caption_ar'] ?? ''));
        if ($caption === '' && $captionAr === '') {
            continue;
        }
        $platform = strtolower(trim((string) ($row['platform'] ?? 'instagram')));
        if (!in_array($platform, $allowed, true)) {
            $platform = 'instagram';
        }
        $imageUrl = trim((string) ($row['image_url'] ?? ''));
        if ($imageUrl !== '' && !in_array($imageUrl, $catalogImages, true)) {
            $imageUrl = $catalogImages[0] ?? '';
        }
        if ($imageUrl === '' && $platform !== 'facebook' && $catalogImages) {
            $imageUrl = $catalogImages[0];
        }
        $drafts[] = [
            'platform' => $platform,
            'caption' => $caption !== '' ? $caption : $captionAr,
            'caption_ar' => $captionAr !== '' ? $captionAr : $caption,
            'media_type' => $imageUrl !== '' ? 'image' : 'text',
            'image_url' => $imageUrl,
            'hook' => trim((string) ($row['hook'] ?? '')),
            'hook_ar' => trim((string) ($row['hook_ar'] ?? '')),
        ];
    }

    return [
        'insights' => array_slice($insights, 0, 4),
        'drafts' => array_slice($drafts, 0, 3),
    ];
}

function souq_social_ai_settings_row(PDO $pdo, string $storeId): array
{
    $st = $pdo->prepare('SELECT * FROM social_ai_agent_settings WHERE store_id = ? LIMIT 1');
    $st->execute([$storeId]);
    $row = $st->fetch(PDO::FETCH_ASSOC);
    if ($row) {
        return $row;
    }
    $id = 'socaiset_'.bin2hex(random_bytes(6));
    $ins = $pdo->prepare('INSERT INTO social_ai_agent_settings (id, store_id, enabled, default_platform) VALUES (?, ?, 0, ?)');
    $ins->execute([$id, $storeId, 'instagram']);

    return [
        'id' => $id,
        'store_id' => $storeId,
        'enabled' => 0,
        'default_platform' => 'instagram',
        'competitor_hint' => null,
    ];
}

function souq_social_ai_serialize_draft(array $d): array
{
    $research = $d['research'] ?? null;
    if (is_string($research)) {
        $research = json_decode($research, true);
    }
    $sources = $d['sources'] ?? null;
    if (is_string($sources)) {
        $sources = json_decode($sources, true);
    }

    return [
        'id' => $d['id'],
        'store_id' => $d['store_id'],
        'agent_type' => $d['agent_type'],
        'status' => $d['status'],
        'platform' => $d['platform'],
        'caption' => $d['caption'],
        'caption_ar' => $d['caption_ar'],
        'image_url' => $d['image_url'],
        'media_type' => $d['media_type'],
        'research' => is_array($research) ? $research : null,
        'sources' => is_array($sources) ? $sources : null,
        'scheduled_for' => $d['scheduled_for'] ?? null,
        'social_post_id' => $d['social_post_id'] ?? null,
        'error_message' => $d['error_message'] ?? null,
        'created_at' => $d['created_at'] ?? null,
    ];
}

/**
 * Dispatch /social/ai-agents/* — returns true if handled.
 */
function souq_social_ai_agents_dispatch(PDO $pdo, string $uri, string $method, ?string $storeId, array $input): bool
{
    if (!str_starts_with($uri, '/social/ai-agents')) {
        return false;
    }

    // Reuse platform Gemini key loader when available
    if (!function_exists('souq_gemini_api_key')) {
        $ext = __DIR__ . '/live_extensions.php';
        if (is_file($ext)) {
            require_once $ext;
        }
    }

    souq_social_ai_ensure_tables($pdo);
    $resolved = trim((string) ($storeId ?: ($input['store_id'] ?? ($_GET['store_id'] ?? ''))));
    if ($resolved === '') {
        http_response_code(422);
        echo json_encode(['message' => 'store_id is required.']);

        return true;
    }

    $agents = ['trends', 'analysis', 'competitor', 'viral_products', 'viral_ads'];

    // GET settings
    if ($uri === '/social/ai-agents/settings' && $method === 'GET') {
        $row = souq_social_ai_settings_row($pdo, $resolved);
        echo json_encode([
            'data' => [
                'store_id' => $resolved,
                'enabled' => (bool) ($row['enabled'] ?? false),
                'default_platform' => $row['default_platform'] ?: 'instagram',
                'competitor_hint' => $row['competitor_hint'] ?? null,
                'tables_ready' => true,
                'agents' => $agents,
            ],
        ]);

        return true;
    }

    // PUT settings
    if ($uri === '/social/ai-agents/settings' && ($method === 'PUT' || $method === 'POST')) {
        $row = souq_social_ai_settings_row($pdo, $resolved);
        $enabled = array_key_exists('enabled', $input) ? (!empty($input['enabled']) ? 1 : 0) : (int) ($row['enabled'] ?? 0);
        $platform = array_key_exists('default_platform', $input)
            ? trim((string) $input['default_platform'])
            : (string) ($row['default_platform'] ?? 'instagram');
        if (!in_array($platform, ['instagram', 'facebook', 'tiktok', 'snapchat'], true)) {
            $platform = 'instagram';
        }
        $hint = array_key_exists('competitor_hint', $input)
            ? trim((string) $input['competitor_hint'])
            : ($row['competitor_hint'] ?? null);
        if ($hint === '') {
            $hint = null;
        }
        $st = $pdo->prepare('UPDATE social_ai_agent_settings SET enabled = ?, default_platform = ?, competitor_hint = ?, updated_at = CURRENT_TIMESTAMP WHERE store_id = ?');
        $st->execute([$enabled, $platform, $hint, $resolved]);
        echo json_encode([
            'data' => [
                'store_id' => $resolved,
                'enabled' => (bool) $enabled,
                'default_platform' => $platform,
                'competitor_hint' => $hint,
                'tables_ready' => true,
            ],
        ]);

        return true;
    }

    // POST run
    if ($uri === '/social/ai-agents/run' && $method === 'POST') {
        $row = souq_social_ai_settings_row($pdo, $resolved);
        if (empty($row['enabled'])) {
            http_response_code(422);
            echo json_encode([
                'message' => 'Enable Social AI Agents toggle first.',
                'message_ar' => 'فعّل مفتاح وكلاء الذكاء الاصطناعي أولاً.',
            ]);

            return true;
        }
        $agent = strtolower(trim((string) ($input['agent_type'] ?? '')));
        if (!in_array($agent, $agents, true)) {
            http_response_code(422);
            echo json_encode(['message' => 'Unknown social AI agent.']);

            return true;
        }
        $hint = trim((string) ($input['competitor_hint'] ?? $row['competitor_hint'] ?? ''));
        $products = souq_social_ai_catalog($pdo, $resolved);
        $storeName = souq_social_ai_store_name($pdo, $resolved);
        $niche = !empty($products[0]['category']) ? (string) $products[0]['category'] : (!empty($products[0]['name']) ? (string) $products[0]['name'] : 'Saudi ecommerce');

        $query = match ($agent) {
            'trends' => "Saudi Arabia KSA 2026 social media marketing trends {$niche} Instagram TikTok Snapchat viral hashtags",
            'analysis' => "how to analyze Instagram TikTok performance for {$niche} ecommerce stores in Saudi Arabia best posting times content mix",
            'competitor' => $hint !== ''
                ? "competitor analysis {$hint} Saudi ecommerce social media strategy Instagram TikTok ads"
                : "top {$niche} ecommerce brands Saudi Arabia Instagram TikTok competitors social strategy",
            'viral_products' => "most viral products {$niche} Saudi Arabia ecommerce TikTok Instagram 2025 2026 trending bestsellers",
            'viral_ads' => $hint !== ''
                ? "viral Meta Ads Library TikTok ads examples {$hint} Saudi Arabia {$niche}"
                : "viral Meta Facebook Instagram ads {$niche} Saudi Arabia Ad Library creative examples TikTok ads",
            default => "{$storeName} {$niche} social media Saudi Arabia",
        };

        $keyPresent = souq_social_ai_gemini_key() !== '';
        $web = souq_social_ai_live_search($query);
        $structured = souq_social_ai_structure($agent, $storeName, $niche, $products, $web['text'], $web['sources'], $hint);

        // If JSON structuring failed but live notes exist, keep honest insight (no fake KPIs / no CAPTCHA dump)
        $noteRaw = trim((string) ($web['text'] ?? ''));
        if (empty($structured['insights']) && $noteRaw !== '' && !souq_social_ai_is_bot_challenge($noteRaw)) {
            $isDegraded = !empty($web['degraded']);
            $note = mb_substr($noteRaw, 0, 900);
            $structured['insights'][] = [
                'title' => $isDegraded ? 'Catalog-only research' : 'Live research notes',
                'summary' => $isDegraded
                    ? 'Live web search was blocked or empty. Insights below use this store catalog only — no invented engagement metrics.'
                    : $note,
                'title_ar' => $isDegraded ? 'بحث من الكتالوج فقط' : 'ملاحظات البحث الحي',
                'summary_ar' => $isDegraded
                    ? 'البحث الحي على الويب غير متاح أو محظور. النتائج من كتالوج هذا المتجر فقط — بدون أرقام تفاعل وهمية.'
                    : $note,
            ];
        }
        // Catalog-backed draft when AI drafts empty but products exist
        if (empty($structured['drafts']) && !empty($products)) {
            $p = $products[0];
            $img = (string) ($p['image_url'] ?? '');
            $name = (string) ($p['name'] ?: $p['name_ar'] ?: 'Product');
            $nameAr = (string) ($p['name_ar'] ?: $p['name'] ?: 'منتج');
            $structured['drafts'][] = [
                'platform' => $row['default_platform'] ?: 'instagram',
                'caption' => "Discover {$name} — crafted for Saudi shoppers. Shop now.",
                'caption_ar' => "اكتشف {$nameAr} — مناسب للمتسوقين في السعودية. تسوّق الآن.",
                'media_type' => $img !== '' ? 'image' : 'text',
                'image_url' => $img,
                'hook' => $name,
                'hook_ar' => $nameAr,
            ];
        }

        $saveDrafts = !array_key_exists('save_drafts', $input) || !empty($input['save_drafts']);
        $saved = [];
        if ($saveDrafts) {
            foreach ($structured['drafts'] as $draft) {
                $id = 'socai_'.bin2hex(random_bytes(6));
                $research = json_encode([
                    'insights' => $structured['insights'],
                    'hook' => $draft['hook'] ?? null,
                    'hook_ar' => $draft['hook_ar'] ?? null,
                    'search_query' => $query,
                ], JSON_UNESCAPED_UNICODE);
                $sourcesJson = json_encode($web['sources'], JSON_UNESCAPED_UNICODE);
                $ins = $pdo->prepare('INSERT INTO social_ai_agent_drafts (id, store_id, agent_type, status, platform, caption, caption_ar, image_url, media_type, research, sources, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)');
                $ins->execute([
                    $id,
                    $resolved,
                    $agent,
                    'pending_approval',
                    $draft['platform'] ?? ($row['default_platform'] ?: 'instagram'),
                    $draft['caption'] ?? null,
                    $draft['caption_ar'] ?? null,
                    $draft['image_url'] ?? null,
                    $draft['media_type'] ?? 'text',
                    $research,
                    $sourcesJson,
                ]);
                $st = $pdo->prepare('SELECT * FROM social_ai_agent_drafts WHERE id = ? LIMIT 1');
                $st->execute([$id]);
                $saved[] = souq_social_ai_serialize_draft($st->fetch(PDO::FETCH_ASSOC) ?: ['id' => $id, 'store_id' => $resolved, 'agent_type' => $agent, 'status' => 'pending_approval'] + $draft);
            }
        }

        $empty = empty($structured['drafts']) && empty($structured['insights']);
        $message = null;
        if ($empty) {
            $message = !$keyPresent
                ? 'AI key not configured on API server (GEMINI_API_KEY). Waiting for Data.'
                : 'Waiting for Data — no live search hits and/or catalog thin.';
        }
        echo json_encode([
            'ok' => true,
            'data' => [
                'agent_type' => $agent,
                'insights' => $structured['insights'],
                'sources' => $web['sources'],
                'search_query' => $query,
                'empty' => $empty,
                'ai_key_present' => $keyPresent,
                'search_note_chars' => mb_strlen((string) ($web['text'] ?? '')),
                'message' => $message,
                'drafts' => $saved !== [] ? $saved : $structured['drafts'],
            ],
        ]);

        return true;
    }

    // GET drafts
    if ($uri === '/social/ai-agents/drafts' && $method === 'GET') {
        $q = 'SELECT * FROM social_ai_agent_drafts WHERE store_id = ?';
        $params = [$resolved];
        if (!empty($_GET['status'])) {
            $q .= ' AND status = ?';
            $params[] = (string) $_GET['status'];
        }
        $q .= ' ORDER BY created_at DESC LIMIT 50';
        $st = $pdo->prepare($q);
        $st->execute($params);
        $rows = [];
        foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $d) {
            $rows[] = souq_social_ai_serialize_draft($d);
        }
        echo json_encode(['data' => $rows, 'store_id' => $resolved]);

        return true;
    }

    // POST reject
    if (preg_match('#^/social/ai-agents/drafts/([^/]+)/reject$#', $uri, $m) && $method === 'POST') {
        $id = $m[1];
        $st = $pdo->prepare("SELECT * FROM social_ai_agent_drafts WHERE store_id = ? AND id = ? LIMIT 1");
        $st->execute([$resolved, $id]);
        $draft = $st->fetch(PDO::FETCH_ASSOC);
        if (!$draft) {
            http_response_code(404);
            echo json_encode(['message' => 'Draft not found.']);

            return true;
        }
        if (($draft['status'] ?? '') !== 'pending_approval') {
            http_response_code(422);
            echo json_encode(['message' => 'Only pending drafts can be rejected.']);

            return true;
        }
        $pdo->prepare("UPDATE social_ai_agent_drafts SET status = 'rejected', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND store_id = ?")->execute([$id, $resolved]);
        $draft['status'] = 'rejected';
        echo json_encode(['data' => souq_social_ai_serialize_draft($draft)]);

        return true;
    }

    // POST approve → schedule/publish into social_posts
    if (preg_match('#^/social/ai-agents/drafts/([^/]+)/approve$#', $uri, $m) && $method === 'POST') {
        if (function_exists('souq_ensure_social_tables')) {
            souq_ensure_social_tables($pdo);
        }
        $id = $m[1];
        $st = $pdo->prepare("SELECT * FROM social_ai_agent_drafts WHERE store_id = ? AND id = ? LIMIT 1");
        $st->execute([$resolved, $id]);
        $draft = $st->fetch(PDO::FETCH_ASSOC);
        if (!$draft) {
            http_response_code(404);
            echo json_encode(['message' => 'Draft not found.']);

            return true;
        }
        if (($draft['status'] ?? '') !== 'pending_approval') {
            http_response_code(422);
            echo json_encode(['message' => 'Only pending drafts can be approved.']);

            return true;
        }

        $platform = trim((string) ($input['platform'] ?? $draft['platform'] ?? 'instagram'));
        $locale = trim((string) ($input['locale'] ?? 'ar'));
        $caption = array_key_exists('caption', $input)
            ? trim((string) $input['caption'])
            : ($locale === 'ar'
                ? trim((string) ($draft['caption_ar'] ?: $draft['caption']))
                : trim((string) ($draft['caption'] ?: $draft['caption_ar'])));
        $imageUrl = array_key_exists('image_url', $input)
            ? trim((string) $input['image_url'])
            : trim((string) ($draft['image_url'] ?? ''));
        $mediaType = $imageUrl !== '' ? 'image' : 'text';
        $publishNow = !empty($input['publish_now']);
        $schedFor = !empty($input['scheduled_for']) ? (string) $input['scheduled_for'] : null;

        if ($mediaType === 'text' && $platform !== 'facebook') {
            http_response_code(422);
            echo json_encode([
                'message' => 'Image required for this platform — attach a product/media image before approve.',
                'message_ar' => 'هذه المنصة تحتاج صورة — أرفق صورة منتج قبل الموافقة.',
            ]);

            return true;
        }
        if (!$publishNow && (!$schedFor || strtotime($schedFor) === false || strtotime($schedFor) < time())) {
            http_response_code(422);
            echo json_encode(['message' => 'scheduled_for must be a future time, or set publish_now=true.']);

            return true;
        }

        $acc = $pdo->prepare('SELECT id FROM social_accounts WHERE store_id = ? AND platform = ? AND is_connected = 1 LIMIT 1');
        $acc->execute([$resolved, $platform]);
        if (!$acc->fetchColumn()) {
            http_response_code(422);
            echo json_encode([
                'message' => 'Not Connected — connect this platform for this store first.',
                'message_ar' => 'غير متصل — اربط هذه المنصة لهذا المتجر أولاً.',
            ]);

            return true;
        }

        $postId = 'socpost_'.bin2hex(random_bytes(6));
        $status = $publishNow ? 'published' : 'scheduled';
        $pubAt = $publishNow ? date('Y-m-d H:i:s') : null;
        $ins = $pdo->prepare('INSERT INTO social_posts (id, store_id, platform, media_type, image_url, caption, scheduled_for, status, published_at, likes_count, comments_count, reach_count, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,0,0,0,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)');
        $ins->execute([
            $postId,
            $resolved,
            $platform,
            $mediaType,
            $mediaType === 'text' ? null : $imageUrl,
            $caption,
            $publishNow ? date('Y-m-d H:i:s') : $schedFor,
            $status,
            $pubAt,
        ]);

        $draftStatus = $publishNow ? 'published' : 'scheduled';
        $pdo->prepare('UPDATE social_ai_agent_drafts SET status = ?, platform = ?, caption = ?, image_url = ?, media_type = ?, scheduled_for = ?, social_post_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND store_id = ?')
            ->execute([$draftStatus, $platform, $caption, $imageUrl ?: null, $mediaType, $publishNow ? null : $schedFor, $postId, $id, $resolved]);

        $st2 = $pdo->prepare('SELECT * FROM social_ai_agent_drafts WHERE id = ? LIMIT 1');
        $st2->execute([$id]);
        $fresh = $st2->fetch(PDO::FETCH_ASSOC) ?: $draft;
        $st3 = $pdo->prepare('SELECT * FROM social_posts WHERE id = ? LIMIT 1');
        $st3->execute([$postId]);
        $post = $st3->fetch(PDO::FETCH_ASSOC);

        echo json_encode([
            'data' => [
                'draft' => souq_social_ai_serialize_draft($fresh),
                'post' => $post,
            ],
        ]);

        return true;
    }

    http_response_code(404);
    echo json_encode(['message' => 'API Endpoint not found: '.$uri]);

    return true;
}
