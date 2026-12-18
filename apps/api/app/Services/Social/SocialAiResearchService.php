<?php

namespace App\Services\Social;

use App\Models\Product;
use App\Models\Store;
use App\Services\GeminiAiMediaService;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

/**
 * Real AI social research — Gemini Google Search grounding + this store's catalog.
 * Never invent engagement KPIs. Empty search → honest empty / Waiting for Data.
 */
final class SocialAiResearchService
{
    public const AGENTS = [
        'trends',
        'analysis',
        'competitor',
        'viral_products',
        'viral_ads',
    ];

    /**
     * @return array{ok: bool, code?: string, message?: string, data?: array<string, mixed>}
     */
    public function run(Store $store, string $agentType, ?string $competitorHint = null, ?string $extraPrompt = null): array
    {
        $agentType = strtolower(trim($agentType));
        if (! in_array($agentType, self::AGENTS, true)) {
            return ['ok' => false, 'code' => 'invalid_agent', 'message' => 'Unknown social AI agent.'];
        }

        $catalog = $this->storeCatalogSnapshot($store);
        $searchQuery = $this->buildSearchQuery($store, $agentType, $competitorHint, $catalog);
        $web = $this->liveWebSearch($searchQuery, $store);

        if (! ($web['ok'] ?? false)) {
            return [
                'ok' => false,
                'code' => $web['code'] ?? 'search_failed',
                'message' => $web['message'] ?? 'Live AI web search failed.',
            ];
        }

        $sources = $web['sources'] ?? [];
        $searchText = (string) ($web['text'] ?? '');

        if (trim($searchText) === '' && empty($sources) && empty($catalog['products'])) {
            return [
                'ok' => true,
                'data' => [
                    'agent_type' => $agentType,
                    'insights' => [],
                    'sources' => [],
                    'drafts' => [],
                    'empty' => true,
                    'message' => 'Waiting for Data — no live search hits and catalog is empty.',
                ],
            ];
        }

        $structured = $this->structureWithAi($store, $agentType, $searchText, $sources, $catalog, $competitorHint, $extraPrompt);
        if (! ($structured['ok'] ?? false)) {
            return $structured;
        }

        return [
            'ok' => true,
            'data' => array_merge($structured['data'] ?? [], [
                'agent_type' => $agentType,
                'search_query' => $searchQuery,
                'sources' => $sources,
                'empty' => empty($structured['data']['drafts'] ?? []),
            ]),
        ];
    }

    /**
     * @return array{name: string, niche: string, city: string, products: list<array<string, mixed>>}
     */
    private function storeCatalogSnapshot(Store $store): array
    {
        $products = [];
        try {
            $rows = Product::query()
                ->where('store_id', $store->id)
                ->orderByDesc('updated_at')
                ->limit(24)
                ->get(['id', 'name', 'name_ar', 'price', 'image_url', 'category', 'sku']);

            foreach ($rows as $p) {
                $products[] = [
                    'id' => (string) $p->id,
                    'name' => (string) ($p->name ?: $p->name_ar ?: ''),
                    'name_ar' => (string) ($p->name_ar ?: ''),
                    'price' => $p->price,
                    'image_url' => $p->image_url ? (string) $p->image_url : null,
                    'category' => $p->category ? (string) $p->category : null,
                ];
            }
        } catch (\Throwable) {
            $products = [];
        }

        $niche = '';
        if (! empty($products[0]['category'])) {
            $niche = (string) $products[0]['category'];
        } elseif (! empty($products[0]['name'])) {
            $niche = (string) $products[0]['name'];
        }

        return [
            'name' => (string) $store->name,
            'niche' => $niche !== '' ? $niche : 'Saudi ecommerce',
            'city' => 'Saudi Arabia / KSA',
            'products' => $products,
        ];
    }

    /**
     * @param  array{name: string, niche: string, city: string, products: list<array<string, mixed>>}  $catalog
     */
    private function buildSearchQuery(Store $store, string $agentType, ?string $competitorHint, array $catalog): string
    {
        $niche = $catalog['niche'];
        $name = $catalog['name'] ?: $store->name;
        $hint = trim((string) $competitorHint);

        return match ($agentType) {
            'trends' => "Saudi Arabia KSA 2026 social media marketing trends {$niche} Instagram TikTok Snapchat viral hashtags",
            'analysis' => "how to analyze Instagram TikTok performance for {$niche} ecommerce stores in Saudi Arabia best posting times content mix",
            'competitor' => $hint !== ''
                ? "competitor analysis {$hint} Saudi ecommerce social media strategy Instagram TikTok ads"
                : "top {$niche} ecommerce brands Saudi Arabia Instagram TikTok competitors social strategy",
            'viral_products' => "most viral products {$niche} Saudi Arabia ecommerce TikTok Instagram 2025 2026 trending bestsellers",
            'viral_ads' => $hint !== ''
                ? "viral Meta Ads Library TikTok ads examples {$hint} Saudi Arabia {$niche}"
                : "viral Meta Facebook Instagram ads {$niche} Saudi Arabia Ad Library creative examples TikTok ads",
            default => "{$name} {$niche} social media Saudi Arabia",
        };
    }

    /**
     * Live web search via Gemini Google Search grounding (real), with DuckDuckGo HTML fallback.
     *
     * @return array{ok: bool, text?: string, sources?: list<array{title?: string, uri?: string}>, code?: string, message?: string}
     */
    private function liveWebSearch(string $query, Store $store): array
    {
        $gemini = $this->geminiGroundedSearch($query);
        if ($gemini['ok'] ?? false) {
            return $gemini;
        }

        $ddg = $this->duckDuckGoSearch($query);
        if ($ddg['ok'] ?? false) {
            return $ddg;
        }

        // Last resort: still allow structured AI over catalog-only (honest label).
        return [
            'ok' => true,
            'text' => 'Live web search unavailable. Use only the provided store catalog facts. Do not invent competitor follower counts, ROAS, or engagement metrics.',
            'sources' => [],
            'code' => 'search_degraded',
            'message' => $gemini['message'] ?? $ddg['message'] ?? 'Web search degraded to catalog-only.',
        ];
    }

    /**
     * @return array{ok: bool, text?: string, sources?: list<array{title?: string, uri?: string}>, code?: string, message?: string}
     */
    private function geminiGroundedSearch(string $query): array
    {
        $apiKey = GeminiAiMediaService::resolveApiKey();
        if ($apiKey === '' || $apiKey === 'MY_GEMINI_API_KEY') {
            return ['ok' => false, 'code' => 'key_missing', 'message' => 'Gemini API key not configured for live search.'];
        }

        $models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-3.8-flash', 'gemini-flash-latest'];
        $prompt = "Search the live web for this query and summarize ONLY verifiable findings for a Saudi ecommerce merchant. "
            .'Focus on Instagram, TikTok, Snapchat, and Meta social trends in KSA. '
            ."Never invent likes, followers, ROAS, or ad spend. Cite source titles/URLs when available.\n\nQuery: {$query}";

        foreach ($models as $model) {
            $url = 'https://generativelanguage.googleapis.com/v1beta/models/'
                .rawurlencode($model)
                .':generateContent?key='.rawurlencode($apiKey);

            try {
                $response = Http::withoutVerifying()
                    ->timeout(75)
                    ->acceptJson()
                    ->asJson()
                    ->post($url, [
                        'contents' => [
                            ['parts' => [['text' => $prompt]]],
                        ],
                        'tools' => [
                            ['google_search' => new \stdClass],
                        ],
                        'generationConfig' => [
                            'temperature' => 0.35,
                            'maxOutputTokens' => 2048,
                        ],
                    ]);

                if (! $response->successful()) {
                    continue;
                }

                $text = '';
                $parts = $response->json('candidates.0.content.parts') ?? [];
                if (is_array($parts)) {
                    foreach ($parts as $p) {
                        if (! empty($p['text'])) {
                            $text .= (string) $p['text'];
                        }
                    }
                }

                $sources = [];
                $chunks = $response->json('candidates.0.groundingMetadata.groundingChunks') ?? [];
                if (is_array($chunks)) {
                    foreach ($chunks as $chunk) {
                        $web = $chunk['web'] ?? null;
                        if (! is_array($web)) {
                            continue;
                        }
                        $uri = trim((string) ($web['uri'] ?? ''));
                        $title = trim((string) ($web['title'] ?? ''));
                        if ($uri !== '' || $title !== '') {
                            $sources[] = ['title' => $title !== '' ? $title : $uri, 'uri' => $uri];
                        }
                    }
                }

                if (trim($text) === '' && empty($sources)) {
                    continue;
                }

                return [
                    'ok' => true,
                    'text' => trim($text),
                    'sources' => array_slice($sources, 0, 12),
                ];
            } catch (\Throwable) {
                continue;
            }
        }

        return ['ok' => false, 'code' => 'provider_error', 'message' => 'Gemini grounded search failed on all models.'];
    }

    /**
     * True when HTML/plain text is a bot/CAPTCHA challenge (never show to merchant).
     */
    private function isBotChallengeText(string $text): bool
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
     * Live search fallback: DuckDuckGo Instant Answer JSON first (no CAPTCHA HTML),
     * then HTML scrape only if it is real results — never return bot-challenge text.
     *
     * @return array{ok: bool, text?: string, sources?: list<array{title?: string, uri?: string}>, code?: string, message?: string}
     */
    private function duckDuckGoSearch(string $query): array
    {
        try {
            // 1) Instant Answer API — JSON, rarely challenges bots
            $ia = Http::withoutVerifying()
                ->timeout(20)
                ->withHeaders([
                    'User-Agent' => 'SouqSocialAiResearch/1.0 (+https://mieraf-ksa.com)',
                    'Accept' => 'application/json',
                ])
                ->get('https://api.duckduckgo.com/', [
                    'q' => $query,
                    'format' => 'json',
                    'no_html' => '1',
                    'skip_disambig' => '1',
                ]);

            if ($ia->successful()) {
                $json = $ia->json();
                if (is_array($json)) {
                    $parts = [];
                    $sources = [];
                    $abs = trim((string) ($json['AbstractText'] ?? ''));
                    $absUrl = trim((string) ($json['AbstractURL'] ?? ''));
                    $heading = trim((string) ($json['Heading'] ?? ''));
                    if ($abs !== '') {
                        $parts[] = ($heading !== '' ? $heading.': ' : '').$abs;
                    }
                    if ($absUrl !== '' && str_starts_with($absUrl, 'http')) {
                        $sources[] = ['title' => $heading !== '' ? $heading : (parse_url($absUrl, PHP_URL_HOST) ?: $absUrl), 'uri' => $absUrl];
                    }
                    foreach (array_slice($json['RelatedTopics'] ?? [], 0, 8) as $topic) {
                        if (! is_array($topic)) {
                            continue;
                        }
                        if (! empty($topic['Topics']) && is_array($topic['Topics'])) {
                            foreach (array_slice($topic['Topics'], 0, 4) as $sub) {
                                if (! is_array($sub)) {
                                    continue;
                                }
                                $text = trim((string) ($sub['Text'] ?? ''));
                                $uri = trim((string) ($sub['FirstURL'] ?? ''));
                                if ($text !== '') {
                                    $parts[] = $text;
                                }
                                if ($uri !== '' && str_starts_with($uri, 'http')) {
                                    $sources[] = ['title' => mb_substr($text, 0, 80) ?: (parse_url($uri, PHP_URL_HOST) ?: $uri), 'uri' => $uri];
                                }
                            }
                            continue;
                        }
                        $text = trim((string) ($topic['Text'] ?? ''));
                        $uri = trim((string) ($topic['FirstURL'] ?? ''));
                        if ($text !== '') {
                            $parts[] = $text;
                        }
                        if ($uri !== '' && str_starts_with($uri, 'http')) {
                            $sources[] = ['title' => mb_substr($text, 0, 80) ?: (parse_url($uri, PHP_URL_HOST) ?: $uri), 'uri' => $uri];
                        }
                    }
                    $plain = trim(implode("\n", array_slice($parts, 0, 12)));
                    if ($plain !== '' || ! empty($sources)) {
                        return [
                            'ok' => true,
                            'text' => "DuckDuckGo live results for: {$query}\n".$plain,
                            'sources' => array_slice($sources, 0, 10),
                        ];
                    }
                }
            }

            // 2) HTML scrape — reject CAPTCHA / bot walls
            $response = Http::withoutVerifying()
                ->timeout(25)
                ->withHeaders([
                    'User-Agent' => 'Mozilla/5.0 (compatible; SouqSocialAiResearch/1.0; +https://mieraf-ksa.com)',
                    'Accept' => 'text/html,application/xhtml+xml',
                    'Accept-Language' => 'en-US,en;q=0.9,ar;q=0.8',
                ])
                ->get('https://html.duckduckgo.com/html/', [
                    'q' => $query,
                ]);

            if (! $response->successful()) {
                return ['ok' => false, 'code' => 'ddg_http', 'message' => 'DuckDuckGo search HTTP failed.'];
            }

            $html = (string) $response->body();
            if ($this->isBotChallengeText($html)) {
                return ['ok' => false, 'code' => 'ddg_captcha', 'message' => 'Live search provider blocked the request (CAPTCHA).'];
            }

            $sources = [];
            if (preg_match_all('/uddg=([^&"]+)/', $html, $m)) {
                foreach (array_slice(array_unique($m[1]), 0, 8) as $enc) {
                    $uri = urldecode($enc);
                    if (! str_starts_with($uri, 'http')) {
                        continue;
                    }
                    $sources[] = ['title' => parse_url($uri, PHP_URL_HOST) ?: $uri, 'uri' => $uri];
                }
            }

            $plain = trim(preg_replace('/\s+/', ' ', strip_tags($html)) ?? '');
            $plain = mb_substr($plain, 0, 3500);
            if ($this->isBotChallengeText($plain)) {
                return ['ok' => false, 'code' => 'ddg_captcha', 'message' => 'Live search provider blocked the request (CAPTCHA).'];
            }

            if (empty($sources) && $plain === '') {
                return ['ok' => false, 'code' => 'ddg_empty', 'message' => 'DuckDuckGo returned no results.'];
            }

            return [
                'ok' => true,
                'text' => "DuckDuckGo live results for: {$query}\n".$plain,
                'sources' => $sources,
            ];
        } catch (\Throwable $e) {
            return ['ok' => false, 'code' => 'ddg_error', 'message' => $e->getMessage()];
        }
    }

    /**
     * @param  list<array{title?: string, uri?: string}>  $sources
     * @param  array{name: string, niche: string, city: string, products: list<array<string, mixed>>}  $catalog
     * @return array{ok: bool, data?: array<string, mixed>, code?: string, message?: string}
     */
    private function structureWithAi(
        Store $store,
        string $agentType,
        string $searchText,
        array $sources,
        array $catalog,
        ?string $competitorHint,
        ?string $extraPrompt,
    ): array {
        $apiKey = GeminiAiMediaService::resolveApiKey();
        $openaiKey = trim((string) config('services.openai.api_key', ''));
        if ($openaiKey === '') {
            try {
                $dbKey = \App\Models\OpenAiGlobalConfig::query()->where('is_active', true)->whereNotNull('api_key')->value('api_key');
                if (! empty($dbKey)) {
                    $openaiKey = trim((string) $dbKey);
                }
            } catch (\Throwable) {
            }
        }

        $productLines = [];
        foreach (array_slice($catalog['products'], 0, 16) as $p) {
            $productLines[] = '- '.$p['id'].' | '.$p['name'].($p['name_ar'] ? ' / '.$p['name_ar'] : '').' | SAR '.($p['price'] ?? '?').' | img='.($p['image_url'] ?: 'none');
        }

        $sourceLines = [];
        foreach (array_slice($sources, 0, 10) as $s) {
            $sourceLines[] = '- '.($s['title'] ?? 'source').' → '.($s['uri'] ?? '');
        }

        $system = <<<SYS
You are Souq Platform Social AI for ONE Saudi store only (store_id={$store->id}).
Return STRICT JSON only (no markdown) with shape:
{
  "insights": [{"title":"","summary":"","title_ar":"","summary_ar":""}],
  "drafts": [{
    "platform":"instagram|facebook|tiktok|snapchat",
    "caption":"English caption for post",
    "caption_ar":"Arabic caption",
    "media_type":"image|text",
    "image_url":"use a real product image_url from catalog or empty string",
    "hook":"short EN",
    "hook_ar":"short AR"
  }]
}
Rules:
- Use live search notes + THIS store catalog only. Never invent follower counts, likes, ROAS, or ad spend numbers.
- If data is thin, return fewer insights/drafts (can be empty arrays) — never fabricate commerce KPIs.
- Drafts must be ready-to-post bilingual captions for KSA (AR + EN). Prefer products from catalog with real image_url when agent is viral_products.
- Max 4 insights, max 3 drafts.
SYS;

        $user = "Agent: {$agentType}\nStore: {$catalog['name']}\nNiche: {$catalog['niche']}\nCompetitor hint: ".($competitorHint ?: 'none')."\nExtra: ".($extraPrompt ?: 'none')."\n\nCATALOG:\n".(implode("\n", $productLines) ?: '(empty)')."\n\nSOURCES:\n".(implode("\n", $sourceLines) ?: '(none)')."\n\nLIVE SEARCH NOTES:\n".mb_substr($searchText, 0, 6000);

        $raw = null;
        if ($apiKey !== '' && $apiKey !== 'MY_GEMINI_API_KEY') {
            $raw = $this->geminiJson($apiKey, $system, $user);
        }
        if ($raw === null && $openaiKey !== '') {
            $raw = $this->openaiJson($openaiKey, $system, $user);
        }
        if ($raw === null) {
            return ['ok' => false, 'code' => 'key_missing', 'message' => 'No AI provider configured (Gemini/OpenAI).'];
        }

        $parsed = $this->extractJson($raw);
        if (! is_array($parsed)) {
            return ['ok' => false, 'code' => 'bad_ai_json', 'message' => 'AI returned unreadable research JSON.'];
        }

        $insights = [];
        foreach (($parsed['insights'] ?? []) as $row) {
            if (! is_array($row)) {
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

        $drafts = [];
        $allowedPlatforms = ['instagram', 'facebook', 'tiktok', 'snapchat'];
        $catalogImages = [];
        foreach ($catalog['products'] as $p) {
            if (! empty($p['image_url'])) {
                $catalogImages[] = (string) $p['image_url'];
            }
        }

        foreach (($parsed['drafts'] ?? []) as $row) {
            if (! is_array($row)) {
                continue;
            }
            $caption = trim((string) ($row['caption'] ?? ''));
            $captionAr = trim((string) ($row['caption_ar'] ?? ''));
            if ($caption === '' && $captionAr === '') {
                continue;
            }
            $platform = strtolower(trim((string) ($row['platform'] ?? 'instagram')));
            if (! in_array($platform, $allowedPlatforms, true)) {
                $platform = 'instagram';
            }
            $imageUrl = trim((string) ($row['image_url'] ?? ''));
            // Only allow catalog image URLs (or empty) — never external invent URLs as product truth
            if ($imageUrl !== '' && ! in_array($imageUrl, $catalogImages, true)) {
                $imageUrl = $catalogImages[0] ?? '';
            }
            $mediaType = $imageUrl !== '' ? 'image' : 'text';
            if ($platform !== 'facebook' && $mediaType === 'text') {
                // Non-FB need image for schedule API — keep draft as image with empty and UI will ask media, OR pick first product image
                foreach ($catalog['products'] as $p) {
                    if (! empty($p['image_url'])) {
                        $imageUrl = (string) $p['image_url'];
                        $mediaType = 'image';
                        break;
                    }
                }
            }

            $drafts[] = [
                'platform' => $platform,
                'caption' => $caption !== '' ? $caption : $captionAr,
                'caption_ar' => $captionAr !== '' ? $captionAr : $caption,
                'media_type' => $mediaType,
                'image_url' => $imageUrl,
                'hook' => trim((string) ($row['hook'] ?? '')),
                'hook_ar' => trim((string) ($row['hook_ar'] ?? '')),
            ];
        }

        return [
            'ok' => true,
            'data' => [
                'insights' => array_slice($insights, 0, 4),
                'drafts' => array_slice($drafts, 0, 3),
            ],
        ];
    }

    private function geminiJson(string $apiKey, string $system, string $user): ?string
    {
        $url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key='.rawurlencode($apiKey);
        try {
            $response = Http::withoutVerifying()
                ->timeout(90)
                ->acceptJson()
                ->asJson()
                ->post($url, [
                    'systemInstruction' => ['parts' => [['text' => $system]]],
                    'contents' => [
                        ['parts' => [['text' => $user]]],
                    ],
                    'generationConfig' => [
                        'temperature' => 0.4,
                        'maxOutputTokens' => 2500,
                        'responseMimeType' => 'application/json',
                    ],
                ]);
            if (! $response->successful()) {
                return null;
            }
            $parts = $response->json('candidates.0.content.parts') ?? [];
            $content = '';
            if (is_array($parts)) {
                foreach ($parts as $p) {
                    if (! empty($p['text'])) {
                        $content .= (string) $p['text'];
                    }
                }
            }

            return trim($content) !== '' ? $content : null;
        } catch (\Throwable) {
            return null;
        }
    }

    private function openaiJson(string $apiKey, string $system, string $user): ?string
    {
        try {
            $response = Http::withoutVerifying()
                ->timeout(90)
                ->withToken($apiKey)
                ->acceptJson()
                ->asJson()
                ->post('https://api.openai.com/v1/chat/completions', [
                    'model' => trim((string) config('services.openai.text_model', 'gpt-4o-mini')),
                    'messages' => [
                        ['role' => 'system', 'content' => $system],
                        ['role' => 'user', 'content' => $user],
                    ],
                    'response_format' => ['type' => 'json_object'],
                    'max_completion_tokens' => 2000,
                ]);
            if (! $response->successful()) {
                return null;
            }
            $content = (string) ($response->json('choices.0.message.content') ?? '');

            return trim($content) !== '' ? $content : null;
        } catch (\Throwable) {
            return null;
        }
    }

    /**
     * @return array<string, mixed>|null
     */
    private function extractJson(string $raw): ?array
    {
        $raw = trim($raw);
        if (str_starts_with($raw, '```')) {
            $raw = preg_replace('/^```(?:json)?\s*/i', '', $raw) ?? $raw;
            $raw = preg_replace('/\s*```$/', '', $raw) ?? $raw;
        }
        $decoded = json_decode($raw, true);
        if (is_array($decoded)) {
            return $decoded;
        }
        if (preg_match('/\{.*\}/s', $raw, $m)) {
            $decoded = json_decode($m[0], true);

            return is_array($decoded) ? $decoded : null;
        }

        return null;
    }
}
