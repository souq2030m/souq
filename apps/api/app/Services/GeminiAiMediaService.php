<?php

namespace App\Services;

use App\Models\AiProviderConfiguration;
use Illuminate\Support\Facades\Http;

/**
 * Real Gemini image generation only. No fake/placeholder assets.
 */
final class GeminiAiMediaService
{
    /** @var list<string> */
    public const IMAGE_MODELS = [
        'gemini-2.5-flash-image',
        'gemini-3.1-flash-lite-image',
        'gemini-3.1-flash-image',
        'gemini-3-pro-image',
    ];

    /** @var list<string> */
    public const IMAGE_SIZES = ['1K', '2K', '4K'];

    /** @var list<string> Google Nano Banana / AI Studio image aspect set */
    public const ASPECTS = [
        '1:1',
        '4:5',
        '5:4',
        '3:4',
        '4:3',
        '2:3',
        '3:2',
        '9:16',
        '16:9',
        '21:9',
    ];

    public static function resolveApiKey(): string
    {
        $apiKey = trim((string) config('services.gemini.api_key', ''));
        if ($apiKey === '' || $apiKey === 'MY_GEMINI_API_KEY') {
            try {
                $dbKey = AiProviderConfiguration::query()->where('is_enabled', true)->whereNotNull('api_key')->value('api_key');
                if (! empty($dbKey)) {
                    return trim((string) $dbKey);
                }
            } catch (\Throwable) {
                // Ignore DB errors
            }
        }
        return $apiKey;
    }

    /**
     * @return list<array{id: string, label_en: string, label_ar: string, tier: string}>
     */
    public static function modelCatalog(): array
    {
        return [
            [
                'id' => 'gemini-2.5-flash-image',
                'label_en' => 'Flash Image (fast)',
                'label_ar' => 'فلاش صورة (سريع)',
                'tier' => 'standard',
            ],
            [
                'id' => 'gemini-3.1-flash-lite-image',
                'label_en' => 'Flash Lite (fastest)',
                'label_ar' => 'فلاش لايت (الأسرع)',
                'tier' => 'standard',
            ],
            [
                'id' => 'gemini-3.1-flash-image',
                'label_en' => 'Flash Image 3.1 (balanced)',
                'label_ar' => 'فلاش صورة ٣٫١ (متوازن)',
                'tier' => 'balanced',
            ],
            [
                'id' => 'gemini-3-pro-image',
                'label_en' => 'Pro Image (highest quality)',
                'label_ar' => 'برو صورة (أعلى جودة)',
                'tier' => 'pro',
            ],
        ];
    }

    public static function resolveModel(?string $requested): string
    {
        $requested = trim((string) $requested);
        if ($requested !== '' && in_array($requested, self::IMAGE_MODELS, true)) {
            return $requested;
        }

        $configured = trim((string) config('services.gemini.image_model', 'gemini-2.5-flash-image'));
        if (in_array($configured, self::IMAGE_MODELS, true)) {
            return $configured;
        }

        // Migrate retired preview ids to a working default.
        return 'gemini-2.5-flash-image';
    }

    public static function resolveAspect(?string $aspect): string
    {
        $aspect = trim((string) $aspect);
        if (in_array($aspect, self::ASPECTS, true)) {
            return $aspect;
        }

        return '1:1';
    }

    public static function resolveImageSize(?string $size, string $model): string
    {
        $size = strtoupper(trim((string) $size));
        if (! in_array($size, self::IMAGE_SIZES, true)) {
            $size = '1K';
        }
        // 4K is reserved for pro-tier models.
        if ($size === '4K' && ! str_contains($model, 'pro')) {
            return '2K';
        }

        return $size;
    }

    /**
     * @param  array{
     *   model?: string|null,
     *   aspect?: string|null,
     *   image_size?: string|null,
     *   style?: string|null,
     *   negative_prompt?: string|null,
     *   brand_locked?: bool,
     *   product_image?: array{mime: string, base64: string}|null,
     *   style_reference_images?: list<array{mime: string, base64: string}>|null
     * }  $options
     * @return array{ok: true, mime: string, base64: string, model: string}|array{ok: false, code: string, message: string}
     */
    public function generateImage(string $prompt, array $options = []): array
    {
        $apiKey = self::resolveApiKey();
        if ($apiKey === '' || $apiKey === 'MY_GEMINI_API_KEY') {
            return [
                'ok' => false,
                'code' => 'provider_not_connected',
                'message' => 'AI image provider is not connected. Set GEMINI_API_KEY on the API server.',
            ];
        }

        $model = self::resolveModel($options['model'] ?? null);
        $aspect = self::resolveAspect($options['aspect'] ?? null);
        $imageSize = self::resolveImageSize($options['image_size'] ?? null, $model);
        $style = trim((string) ($options['style'] ?? ''));
        $negative = trim((string) ($options['negative_prompt'] ?? ''));
        $brandLocked = (bool) ($options['brand_locked'] ?? false);

        $url = 'https://generativelanguage.googleapis.com/v1beta/models/'
            .rawurlencode($model)
            .':generateContent?key='.rawurlencode($apiKey);

        $styleHint = match ($style) {
            'studio' => 'Professional product studio photography, softbox lighting, clean background.',
            'lifestyle' => 'Lifestyle commercial photography, natural light, authentic Saudi market feel.',
            'flat' => 'Clean flat illustration, bold shapes, modern e-commerce graphic.',
            'cinematic' => 'Cinematic lighting, shallow depth of field, premium campaign look.',
            'minimal' => 'Minimalist composition, generous negative space, elegant branding aesthetic.',
            default => 'High-quality commercial marketing visual.',
        };

        $safePrompt = trim($prompt);
        $text = 'Create a high-quality Saudi e-commerce marketing visual. '
            .'No watermarks, no logos of other brands, suitable for store social posts. '
            .$styleHint.' '
            .'Composition aspect '.$aspect.'. ';
        if ($brandLocked) {
            $text .= 'Brand Lock is ON: strictly honor the brand colors, persona, and style cues in the prompt; do not invent off-brand palettes. ';
        }
        $text .= 'Prompt: '.$safePrompt;
        if ($negative !== '') {
            $text .= ' Avoid: '.$negative.'.';
        }

        /** @var list<array<string, mixed>> $parts */
        $parts = [];

        $product = $options['product_image'] ?? null;
        if (is_array($product) && ! empty($product['base64'])) {
            $parts[] = [
                'inline_data' => [
                    'mime_type' => (string) ($product['mime'] ?? 'image/png'),
                    'data' => (string) $product['base64'],
                ],
            ];
            $text .= ' The first attached image is the REAL product photo: cut out / place this exact product into a brand-consistent professional scene; preserve product identity, labels, and proportions.';
        }

        $styleRefs = $options['style_reference_images'] ?? null;
        if (is_array($styleRefs)) {
            $added = 0;
            foreach ($styleRefs as $ref) {
                if (! is_array($ref) || empty($ref['base64']) || $added >= 4) {
                    continue;
                }
                $parts[] = [
                    'inline_data' => [
                        'mime_type' => (string) ($ref['mime'] ?? 'image/jpeg'),
                        'data' => (string) $ref['base64'],
                    ],
                ];
                $added++;
            }
            if ($added > 0) {
                $text .= ' Additional attached images are this store\'s style references — match their visual soul, materials, and aesthetic (not copy their products).';
            }
        }

        $parts[] = ['text' => $text];

        $imageConfig = [
            'aspectRatio' => $aspect,
        ];
        // Newer Nano Banana models honor imageSize (1K/2K/4K).
        if (in_array($imageSize, self::IMAGE_SIZES, true)) {
            $imageConfig['imageSize'] = $imageSize;
        }

        $temperature = $brandLocked ? 0.55 : 0.85;

        // Progressive payloads: some keys / models / free-tier keys reject
        // responseModalities or imageSize; strip and retry before failing.
        $attempts = [
            [
                'generationConfig' => [
                    'responseModalities' => ['TEXT', 'IMAGE'],
                    'temperature' => $temperature,
                    'imageConfig' => $imageConfig,
                ],
            ],
            [
                'generationConfig' => [
                    'responseModalities' => ['IMAGE'],
                    'temperature' => $temperature,
                    'imageConfig' => ['aspectRatio' => $aspect],
                ],
            ],
            [
                'generationConfig' => [
                    'temperature' => $temperature,
                    'imageConfig' => ['aspectRatio' => $aspect],
                ],
            ],
            [
                'generationConfig' => [
                    'temperature' => $temperature,
                ],
            ],
        ];

        $attempt = [
            'ok' => false,
            'code' => 'provider_error',
            'message' => 'AI image provider returned an error.',
        ];

        foreach ($attempts as $cfg) {
            $body = [
                'contents' => [
                    ['parts' => $parts],
                ],
                'generationConfig' => $cfg['generationConfig'],
            ];
            $attempt = $this->postGenerate($url, $body, $model);
            if ($attempt['ok']) {
                return $attempt;
            }
            // Quota / safety are terminal — do not keep retrying the same key.
            if (in_array($attempt['code'] ?? '', ['provider_quota_exceeded', 'safety_blocked'], true)) {
                return $attempt;
            }
        }

        // Drop attached reference/product images once — huge payloads often 400.
        $textOnlyParts = [];
        foreach ($parts as $part) {
            if (isset($part['text'])) {
                $textOnlyParts[] = $part;
            }
        }
        if (count($textOnlyParts) > 0 && count($textOnlyParts) < count($parts)) {
            $body = [
                'contents' => [['parts' => $textOnlyParts]],
                'generationConfig' => [
                    'temperature' => $temperature,
                    'imageConfig' => ['aspectRatio' => $aspect],
                ],
            ];
            $stripped = $this->postGenerate($url, $body, $model);
            if ($stripped['ok']) {
                return $stripped;
            }
            if (in_array($stripped['code'] ?? '', ['provider_quota_exceeded', 'safety_blocked'], true)) {
                return $stripped;
            }
            $attempt = $stripped;
        }

        // Fallback chain when the selected model is unavailable for this API key.
        $fallbacks = array_values(array_filter(
            ['gemini-3.1-flash-lite-image', 'gemini-2.5-flash-image', 'gemini-3.1-flash-image'],
            static fn (string $id): bool => $id !== $model
        ));
        foreach ($fallbacks as $fallbackModel) {
            $fallbackUrl = 'https://generativelanguage.googleapis.com/v1beta/models/'
                .rawurlencode($fallbackModel)
                .':generateContent?key='.rawurlencode($apiKey);
            $body = [
                'contents' => [['parts' => $textOnlyParts !== [] ? $textOnlyParts : $parts]],
                'generationConfig' => [
                    'temperature' => $temperature,
                    'imageConfig' => ['aspectRatio' => $aspect],
                ],
            ];
            $fallback = $this->postGenerate($fallbackUrl, $body, $fallbackModel);
            if ($fallback['ok']) {
                return $fallback;
            }
            if (in_array($fallback['code'] ?? '', ['provider_quota_exceeded', 'safety_blocked'], true)) {
                return $fallback;
            }
            $attempt = $fallback;
        }

        return $attempt;
    }

    /**
     * Prefer env GEMINI_TEXT_MODEL.
     * New AI Studio keys: 2.5 → 404; flash-latest / 3.8 / 3.5 often 503 → use 3.5-flash-lite.
     */
    public static function resolveTextModel(?string $configured = null): string
    {
        $model = trim((string) ($configured ?? config('services.gemini.text_model', 'gemini-3.5-flash-lite')));
        $overloadedOrRetired = [
            '',
            'gemini-2.0-flash',
            'gemini-2.5-flash',
            'gemini-2.5-flash-lite',
            'gemini-3.8-flash',
            'gemini-flash-latest',
            'gemini-3.5-flash',
            'gemini-3.6-flash',
            'gemini-3.7-flash',
        ];
        if (in_array($model, $overloadedOrRetired, true)) {
            return 'gemini-3.5-flash-lite';
        }

        return $model;
    }

    /**
     * @return list<string>
     */
    public static function textModelCandidates(?string $preferred = null): array
    {
        $primary = self::resolveTextModel($preferred);
        $out = [$primary];
        foreach (['gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-3-flash-preview'] as $fallback) {
            if (! in_array($fallback, $out, true)) {
                $out[] = $fallback;
            }
        }

        return $out;
    }

    /**
     * @param  array<string, mixed>  $base
     * @return array<string, mixed>
     */
    public static function textGenerationConfig(string $model, array $base): array
    {
        if (str_starts_with($model, 'gemini-3')) {
            $base['thinkingConfig'] = ['thinkingLevel' => 'LOW'];
        }

        return $base;
    }

    /**
     * Expand a short / multilingual merchant note into a detailed image prompt.
     *
     * @return array{ok: true, prompt: string, model: string}|array{ok: false, code: string, message: string}
     */
    public function enhancePrompt(string $rawPrompt, string $locale = 'en', ?string $aspect = null, ?string $style = null): array
    {
        $apiKey = self::resolveApiKey();
        if ($apiKey === '' || $apiKey === 'MY_GEMINI_API_KEY') {
            return [
                'ok' => false,
                'code' => 'provider_not_connected',
                'message' => 'AI image provider is not connected. Set GEMINI_API_KEY on the API server.',
            ];
        }

        $aspect = self::resolveAspect($aspect);
        $style = trim((string) $style);
        $wantAr = str_starts_with(strtolower($locale), 'ar');

        $instruction = $wantAr
            ? 'حسّن الوصف التالي ليصبح موجهاً تفصيلياً لتوليد صورة تسويقية لمتجر إلكتروني سعودي. أعد الموجه فقط بدون شرح، وباللغة العربية الفصحى الواضحة، مع تفاصيل الإضاءة والتكوين والخلفية والأسلوب.'
            : 'Rewrite the following into ONE detailed English image-generation prompt for a Saudi e-commerce marketing visual. Return ONLY the prompt text, no quotes or explanation. Include lighting, composition, background, camera angle, and style.';

        $instruction .= ' Target aspect ratio '.$aspect.'.';
        if ($style !== '') {
            $instruction .= ' Preferred style key: '.$style.'.';
        }
        $instruction .= "\n\nMerchant note:\n".trim($rawPrompt);

        $lastFail = [
            'ok' => false,
            'code' => 'provider_error',
            'message' => 'AI prompt enhance returned an error.',
        ];

        foreach (self::textModelCandidates() as $model) {
            $url = 'https://generativelanguage.googleapis.com/v1beta/models/'
                .rawurlencode($model)
                .':generateContent?key='.rawurlencode($apiKey);

            try {
                $response = Http::withoutVerifying()
                    ->timeout(35)
                    ->withOptions(['curl' => self::geminiCurlOpts()])
                    ->acceptJson()
                    ->asJson()
                    ->post($url, [
                        'contents' => [
                            ['parts' => [['text' => $instruction]]],
                        ],
                        'generationConfig' => self::textGenerationConfig($model, [
                            'temperature' => 0.7,
                            'maxOutputTokens' => 512,
                        ]),
                    ]);

                if (! $response->successful()) {
                    $err = $response->json('error.message') ?: $response->body();
                    $lastFail = [
                        'ok' => false,
                        'code' => 'provider_error',
                        'message' => is_string($err) && $err !== ''
                            ? $err
                            : 'AI prompt enhance returned an error.',
                    ];
                    continue;
                }

                $parts = $response->json('candidates.0.content.parts') ?? [];
                $text = '';
                if (is_array($parts)) {
                    foreach ($parts as $part) {
                        if (! empty($part['text'])) {
                            $text .= (string) $part['text'];
                        }
                    }
                }
                $text = trim(preg_replace('/^["“]|["”]$/u', '', trim($text)) ?? '');
                if (mb_strlen($text) < 12) {
                    $lastFail = [
                        'ok' => false,
                        'code' => 'empty_result',
                        'message' => 'AI prompt enhance returned empty text.',
                    ];
                    continue;
                }

                return [
                    'ok' => true,
                    'prompt' => mb_substr($text, 0, 2000),
                    'model' => $model,
                ];
            } catch (\Throwable $e) {
                $lastFail = [
                    'ok' => false,
                    'code' => 'provider_error',
                    'message' => 'AI prompt enhance failed: '.$e->getMessage(),
                ];
            }
        }

        return $lastFail;
    }

    /**
     * Video stays honest: only when explicitly enabled + provisioned.
     *
     * @return array{ok: false, code: string, message: string}
     */
    public function generateVideo(string $prompt): array
    {
        unset($prompt);

        if (! (bool) config('services.gemini.video_enabled', false)) {
            return [
                'ok' => false,
                'code' => 'video_provider_not_connected',
                'message' => 'AI video generation is not connected for this platform yet. Waiting for provider.',
            ];
        }

        $apiKey = self::resolveApiKey();
        if ($apiKey === '' || $apiKey === 'MY_GEMINI_API_KEY') {
            return [
                'ok' => false,
                'code' => 'provider_not_connected',
                'message' => 'AI video provider is not connected. Set GEMINI_API_KEY on the API server.',
            ];
        }

        // Veo long-running jobs need async polling + storage — keep locked until wired end-to-end.
        return [
            'ok' => false,
            'code' => 'video_provider_not_connected',
            'message' => 'AI video generation pipeline is not fully wired yet. Waiting for provider.',
        ];
    }

    /**
     * Hostinger shared hosting often hangs on IPv6 to Google ("0 bytes received").
     *
     * @return array<int, mixed>
     */
    private static function geminiCurlOpts(): array
    {
        $opts = [
            CURLOPT_CONNECTTIMEOUT => 12,
        ];
        if (defined('CURL_IPRESOLVE_V4')) {
            $opts[CURLOPT_IPRESOLVE] = CURL_IPRESOLVE_V4;
        }
        if (DIRECTORY_SEPARATOR === '\\' || config('app.env') !== 'production') {
            $opts[CURLOPT_SSL_VERIFYPEER] = false;
            $opts[CURLOPT_SSL_VERIFYHOST] = false;
        }

        return $opts;
    }

    /**
     * @param  array<string, mixed>  $body
     * @return array{ok: true, mime: string, base64: string, model: string}|array{ok: false, code: string, message: string}
     */
    private function postGenerate(string $url, array $body, string $model): array
    {
        try {
            $response = Http::withoutVerifying()
                ->timeout(120)
                ->withOptions(['curl' => self::geminiCurlOpts()])
                ->acceptJson()
                ->asJson()
                ->post($url, $body);

            if (! $response->successful()) {
                $err = $response->json('error.message') ?: $response->body();
                $msg = is_string($err) && $err !== ''
                    ? $err
                    : 'AI image provider returned an error.';

                // Soften common model-not-found / quota noise for merchants.
                if (stripos($msg, 'not found') !== false || stripos($msg, 'is not supported') !== false) {
                    $msg = 'Selected AI image model is unavailable. Try Flash Lite or Flash Image and retry.';
                }
                $code = 'provider_error';
                if (
                    stripos($msg, 'quota') !== false
                    || stripos($msg, 'rate limit') !== false
                    || stripos($msg, 'RESOURCE_EXHAUSTED') !== false
                    || stripos($msg, 'limit: 0') !== false
                    || stripos($msg, 'billing') !== false
                    || $response->status() === 429
                ) {
                    $code = 'provider_quota_exceeded';
                    $msg = 'Google AI free quota is exhausted for now. Wait for reset or enable billing in Google AI Studio, then retry.';
                } elseif (
                    stripos($msg, 'response modalities') !== false
                    || stripos($msg, 'responseModalities') !== false
                    || stripos($msg, 'Unknown name') !== false
                ) {
                    $msg = 'AI image request format was rejected by the provider. Retrying with a simpler payload.';
                }

                return [
                    'ok' => false,
                    'code' => $code,
                    'message' => mb_substr($msg, 0, 280),
                ];
            }

            $blockReason = $response->json('promptFeedback.blockReason')
                ?: $response->json('candidates.0.finishReason');
            if (is_string($blockReason) && in_array(strtoupper($blockReason), ['SAFETY', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'IMAGE_SAFETY'], true)) {
                return [
                    'ok' => false,
                    'code' => 'safety_blocked',
                    'message' => 'Prompt was blocked by safety filters. Soften the description and try again.',
                ];
            }

            $parts = $response->json('candidates.0.content.parts') ?? [];
            if (! is_array($parts)) {
                return [
                    'ok' => false,
                    'code' => 'empty_result',
                    'message' => 'AI image provider returned no image data.',
                ];
            }

            foreach ($parts as $part) {
                $inline = $part['inlineData'] ?? $part['inline_data'] ?? null;
                if (! is_array($inline)) {
                    continue;
                }
                $mime = (string) ($inline['mimeType'] ?? $inline['mime_type'] ?? 'image/png');
                $data = (string) ($inline['data'] ?? '');
                if ($data === '') {
                    continue;
                }

                return [
                    'ok' => true,
                    'mime' => $mime !== '' ? $mime : 'image/png',
                    'base64' => $data,
                    'model' => $model,
                ];
            }

            return [
                'ok' => false,
                'code' => 'empty_result',
                'message' => 'AI image provider returned text only — no image bytes.',
            ];
        } catch (\Throwable $e) {
            return [
                'ok' => false,
                'code' => 'provider_error',
                'message' => 'AI image request failed: '.$e->getMessage(),
            ];
        }
    }

    /**
     * Suggest product title + description for the merchant form (KSA bilingual store).
     * Returns suggestion only — never writes catalog rows.
     *
     * @param  array{name?: string, category?: string, brand?: string, product_type?: string, store_name?: string, locale?: string, seed?: string}  $input
     * @return array{ok: true, title: string, description: string, subtitle: string, model: string}|array{ok: false, code: string, message: string}
     */
    public function suggestProductCopy(array $input): array
    {
        $apiKey = self::resolveApiKey();
        if ($apiKey === '' || $apiKey === 'MY_GEMINI_API_KEY') {
            return [
                'ok' => false,
                'code' => 'provider_not_connected',
                'message' => 'AI text provider is not connected. Set GEMINI_API_KEY on the API server.',
            ];
        }

        $locale = strtolower(trim((string) ($input['locale'] ?? 'en')));
        $wantAr = str_starts_with($locale, 'ar');
        $name = trim((string) ($input['name'] ?? ''));
        $category = trim((string) ($input['category'] ?? ''));
        $brand = trim((string) ($input['brand'] ?? ''));
        $productType = trim((string) ($input['product_type'] ?? ''));
        $storeName = trim((string) ($input['store_name'] ?? ''));
        $seed = trim((string) ($input['seed'] ?? ''));
        $imageUrl = trim((string) ($input['image_url'] ?? ''));
        $availableCategories = [];
        if (is_array($input['available_categories'] ?? null)) {
            foreach ($input['available_categories'] as $c) {
                $c = trim((string) $c);
                if ($c !== '' && mb_strlen($c) <= 120) {
                    $availableCategories[] = $c;
                }
                if (count($availableCategories) >= 80) {
                    break;
                }
            }
        }
        $availableBrands = [];
        if (is_array($input['available_brands'] ?? null)) {
            foreach ($input['available_brands'] as $b) {
                $b = trim((string) $b);
                if ($b !== '' && mb_strlen($b) <= 80) {
                    $availableBrands[] = $b;
                }
                if (count($availableBrands) >= 60) {
                    break;
                }
            }
        }
        $catalogSamples = [];
        if (is_array($input['catalog_samples'] ?? null)) {
            foreach ($input['catalog_samples'] as $row) {
                if (! is_array($row)) {
                    continue;
                }
                $sampleName = trim((string) ($row['name'] ?? ''));
                $sampleNameAr = trim((string) ($row['name_ar'] ?? ''));
                if ($sampleName === '' && $sampleNameAr === '') {
                    continue;
                }
                $sample = [
                    'name' => mb_substr($sampleName, 0, 120),
                    'name_ar' => mb_substr($sampleNameAr, 0, 120),
                    'brand' => mb_substr(trim((string) ($row['brand'] ?? '')), 0, 80),
                    'category' => mb_substr(trim((string) ($row['category'] ?? '')), 0, 120),
                    'sku' => mb_substr(trim((string) ($row['sku'] ?? '')), 0, 60),
                ];
                if (isset($row['price']) && $row['price'] !== null && $row['price'] !== '') {
                    $p = (float) $row['price'];
                    if ($p > 0 && $p < 500000) {
                        $sample['price_sar'] = round($p, 2);
                    }
                }
                $tags = [];
                if (is_array($row['tags'] ?? null)) {
                    foreach ($row['tags'] as $tag) {
                        $t = trim((string) $tag);
                        if ($t !== '' && mb_strlen($t) <= 40) {
                            $tags[] = $t;
                        }
                        if (count($tags) >= 6) {
                            break;
                        }
                    }
                }
                if ($tags !== []) {
                    $sample['tags'] = $tags;
                }
                $catalogSamples[] = $sample;
                if (count($catalogSamples) >= 12) {
                    break;
                }
            }
        }

        $inline = null;
        if ($imageUrl !== '' && preg_match('#^https?://#i', $imageUrl)) {
            try {
                $imgRes = Http::timeout(18)
                    ->withHeaders(['Accept' => 'image/*,*/*;q=0.8', 'User-Agent' => 'SouqProductAI/1.0'])
                    ->get($imageUrl);
                if ($imgRes->successful()) {
                    $bin = $imgRes->body();
                    $len = strlen($bin);
                    if ($len >= 64 && $len <= 3500000) {
                        $mime = strtolower(explode(';', (string) $imgRes->header('Content-Type'))[0] ?? '');
                        if (! str_starts_with($mime, 'image/')) {
                            $finfo = new \finfo(FILEINFO_MIME_TYPE);
                            $mime = (string) $finfo->buffer($bin);
                        }
                        if ($mime === 'image/jpg') {
                            $mime = 'image/jpeg';
                        }
                        if (in_array($mime, ['image/jpeg', 'image/png', 'image/webp', 'image/gif'], true)) {
                            $inline = ['mime' => $mime, 'base64' => base64_encode($bin)];
                        }
                    }
                }
            } catch (\Throwable) {
                $inline = null;
            }
        }

        if (mb_strlen($name) < 2 && $inline === null) {
            return [
                'ok' => false,
                'code' => 'missing_context',
                'message' => 'Add a product image or enter a product name so AI can fetch real product details.',
            ];
        }

        $facts = [];
        if (mb_strlen($name) >= 2) {
            $facts[] = 'Product name: '.$name;
        } else {
            $facts[] = 'Product name not set yet — derive title/model from the attached photo and catalog samples.';
        }
        if ($category !== '') {
            $facts[] = 'Current category: '.$category;
        }
        if ($brand !== '') {
            $facts[] = 'Current brand: '.$brand;
        }
        if ($productType !== '') {
            $facts[] = 'Product type: '.$productType;
        }
        if ($storeName !== '') {
            $facts[] = 'Store: '.$storeName;
        }
        if ($seed !== '') {
            $facts[] = 'Merchant notes: '.$seed;
        }
        if ($availableCategories !== []) {
            $facts[] = 'Store category options (prefer exact matches only): '.implode(' | ', $availableCategories);
        }
        if ($availableBrands !== []) {
            $facts[] = 'Store brand options (prefer exact matches when possible): '.implode(' | ', $availableBrands);
        }
        if ($catalogSamples !== []) {
            $facts[] = 'Previous real products in THIS store catalog (use as reference for brand/category/tags/price band when the same or very similar model appears — never invent fake products): '
                .json_encode($catalogSamples, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        }
        if ($inline) {
            $facts[] = 'A real product photo is attached — read brand/logo, model text, labels, visible specs, and any printed SAR price from the image.';
        }

        $langLine = $wantAr
            ? 'Write title/subtitle/description/seo_title/seo_description/tags in clear formal Arabic only (no English words inside those values). Brand names and model codes may stay as printed on the product.'
            : 'Write title/subtitle/description/seo_title/seo_description/tags in clear English only (no Arabic words inside those values). Brand names and model codes may stay as printed on the product.';

        $instruction = implode("\n", [
            'You enrich Saudi e-commerce product catalog fields from the REAL product photo and/or name, using prior store catalog rows as reference.',
            $langLine,
            'Return ONLY valid JSON with keys: title, subtitle, description, seo_title, seo_description, tags, brand, categories, price_sar, price_source, google_taxonomy, barcode, weight_kg.',
            'title = accurate product display name from the given name/image, max 80 chars.',
            'subtitle = one short factual marketing line, max 120 chars.',
            'description = 2-4 short HTML <p> paragraphs based on identifiable product facts from name/image/catalog. No invented reviews, ratings, or competitor claims.',
            'seo_title max 60 chars; seo_description max 155 chars — honest Saudi shopper SEO.',
            'tags = 3-6 short catalog tags. Prefer tags style from prior catalog samples when similar. No fake sales numbers.',
            'brand = real brand if identifiable from name, image logo/text, or matching catalog sample; else empty string. Prefer a store brand option when it matches.',
            'categories = JSON array of 1-3 labels chosen ONLY from the store category options list when provided; if no good match, return []. Never invent unrelated categories.',
            'price_sar = number in Saudi Riyal ONLY if (1) clearly printed on the image, (2) highly certain official list price for this exact model, OR (3) a catalog sample is clearly the same/very similar model — then reuse that sample price. Otherwise null. NEVER guess a random price.',
            'price_source = "image" | "known_model" | "catalog_match" | null matching price_sar.',
            'google_taxonomy = short Google product category path if confidently known, else empty string.',
            'barcode = only if clearly readable on the image, else empty string.',
            'weight_kg = only if clearly printed on packaging/image, else null.',
            'Do NOT invent stock, SKU, ratings, fake engagement, or dummy commerce metrics.',
            'Facts:',
            implode("\n", $facts),
        ]);

        $contentParts = [];
        if ($inline) {
            $contentParts[] = [
                'inline_data' => [
                    'mime_type' => $inline['mime'],
                    'data' => $inline['base64'],
                ],
            ];
        }
        $contentParts[] = ['text' => $instruction];

        $lastFail = [
            'ok' => false,
            'code' => 'provider_error',
            'message' => 'AI product copy returned an error.',
        ];

        foreach (self::textModelCandidates() as $model) {
            $url = 'https://generativelanguage.googleapis.com/v1beta/models/'
                .rawurlencode($model)
                .':generateContent?key='.rawurlencode($apiKey);

            try {
                $response = Http::timeout($inline ? 55 : 35)
                    ->withOptions(['curl' => self::geminiCurlOpts()])
                    ->acceptJson()
                    ->asJson()
                    ->post($url, [
                        'contents' => [
                            ['parts' => $contentParts],
                        ],
                        'generationConfig' => self::textGenerationConfig($model, [
                            'temperature' => 0.35,
                            'maxOutputTokens' => 2048,
                            'responseMimeType' => 'application/json',
                        ]),
                    ]);

                if (! $response->successful()) {
                    $err = $response->json('error.message') ?: $response->body();
                    $lastFail = [
                        'ok' => false,
                        'code' => 'provider_error',
                        'message' => is_string($err) && $err !== ''
                            ? $err
                            : 'AI product copy returned an error.',
                    ];
                    continue;
                }

                $parts = $response->json('candidates.0.content.parts') ?? [];
                $text = '';
                if (is_array($parts)) {
                    foreach ($parts as $part) {
                        if (! empty($part['text'])) {
                            $text .= (string) $part['text'];
                        }
                    }
                }
                $text = trim($text);
                $text = preg_replace('/^```(?:json)?\s*|\s*```$/u', '', $text) ?? $text;
                $decoded = json_decode($text, true);
                if (! is_array($decoded)) {
                    $lastFail = [
                        'ok' => false,
                        'code' => 'empty_result',
                        'message' => 'AI product copy returned invalid JSON.',
                    ];
                    continue;
                }

                $title = trim((string) ($decoded['title'] ?? ''));
                $subtitle = trim((string) ($decoded['subtitle'] ?? ''));
                $description = trim((string) ($decoded['description'] ?? ''));
                $seoTitle = trim((string) ($decoded['seo_title'] ?? ''));
                $seoDescription = trim((string) ($decoded['seo_description'] ?? ''));
                $outBrand = trim((string) ($decoded['brand'] ?? ''));
                $googleTaxonomy = trim((string) ($decoded['google_taxonomy'] ?? ''));
                $tagsRaw = $decoded['tags'] ?? [];
                $tags = [];
                if (is_array($tagsRaw)) {
                    foreach ($tagsRaw as $tag) {
                        $t = trim((string) $tag);
                        if ($t === '' || mb_strlen($t) > 40) {
                            continue;
                        }
                        $tags[] = $t;
                        if (count($tags) >= 8) {
                            break;
                        }
                    }
                }
                $catsRaw = $decoded['categories'] ?? [];
                $categoriesOut = [];
                if (is_array($catsRaw)) {
                    foreach ($catsRaw as $c) {
                        $c = trim((string) $c);
                        if ($c === '' || mb_strlen($c) > 120) {
                            continue;
                        }
                        if ($availableCategories !== []) {
                            $hit = null;
                            foreach ($availableCategories as $opt) {
                                if (mb_strtolower($opt) === mb_strtolower($c)) {
                                    $hit = $opt;
                                    break;
                                }
                            }
                            if ($hit === null) {
                                foreach ($availableCategories as $opt) {
                                    $ol = mb_strtolower($opt);
                                    $cl = mb_strtolower($c);
                                    if (str_contains($ol, $cl) || str_contains($cl, $ol)) {
                                        $hit = $opt;
                                        break;
                                    }
                                }
                            }
                            if ($hit === null) {
                                continue;
                            }
                            $c = $hit;
                        }
                        if (! in_array($c, $categoriesOut, true)) {
                            $categoriesOut[] = $c;
                        }
                        if (count($categoriesOut) >= 3) {
                            break;
                        }
                    }
                }
                $priceSar = null;
                $priceSource = null;
                if (array_key_exists('price_sar', $decoded) && $decoded['price_sar'] !== null && $decoded['price_sar'] !== '') {
                    $p = (float) $decoded['price_sar'];
                    $src = strtolower(trim((string) ($decoded['price_source'] ?? '')));
                    if ($p > 0 && $p < 500000 && ($src === 'image' || $src === 'known_model' || $src === 'catalog_match')) {
                        $priceSar = round($p, 2);
                        $priceSource = $src;
                    }
                }
                $weightKg = null;
                if (array_key_exists('weight_kg', $decoded) && $decoded['weight_kg'] !== null && $decoded['weight_kg'] !== '') {
                    $w = (float) $decoded['weight_kg'];
                    if ($w > 0 && $w < 500) {
                        $weightKg = round($w, 3);
                    }
                }
                if (mb_strlen($title) < 2 && mb_strlen($description) < 8) {
                    $lastFail = [
                        'ok' => false,
                        'code' => 'empty_result',
                        'message' => 'AI product copy returned empty text.',
                    ];
                    continue;
                }
                if ($title === '') {
                    $title = $name;
                }
                if ($seoTitle === '' && $title !== '') {
                    $seoTitle = mb_substr($title, 0, 60);
                }
                if ($seoDescription === '' && $description !== '') {
                    $plain = trim(preg_replace('/\s+/u', ' ', strip_tags($description)) ?? '');
                    $seoDescription = mb_substr($plain, 0, 155);
                }
                if ($outBrand !== '' && $availableBrands !== []) {
                    foreach ($availableBrands as $ob) {
                        if (mb_strtolower($ob) === mb_strtolower($outBrand)) {
                            $outBrand = $ob;
                            break;
                        }
                    }
                }

                return [
                    'ok' => true,
                    'title' => mb_substr($title, 0, 120),
                    'subtitle' => mb_substr($subtitle, 0, 200),
                    'description' => mb_substr($description, 0, 8000),
                    'seo_title' => mb_substr($seoTitle, 0, 70),
                    'seo_description' => mb_substr($seoDescription, 0, 160),
                    'tags' => $tags,
                    'brand' => mb_substr($outBrand, 0, 80),
                    'categories' => $categoriesOut,
                    'price_sar' => $priceSar,
                    'price_source' => $priceSource,
                    'google_taxonomy' => mb_substr($googleTaxonomy, 0, 160),
                    'barcode' => '',
                    'weight_kg' => $weightKg,
                    'used_image' => $inline !== null,
                    'model' => $model,
                ];
            } catch (\Throwable $e) {
                $lastFail = [
                    'ok' => false,
                    'code' => 'provider_error',
                    'message' => 'AI product copy failed: '.$e->getMessage(),
                ];
            }
        }

        return $lastFail;
    }
}
