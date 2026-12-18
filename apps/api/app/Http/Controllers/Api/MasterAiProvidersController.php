<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Gemini\GeminiSettingsService;
use App\Services\OpenAi\OpenAiConfigService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\File;

/**
 * Master central AI provider vault overview (Gemini · OpenAI · Grok · Cursor Cloud).
 * Keys never returned raw — masked / has_key only.
 */
class MasterAiProvidersController extends Controller
{
    public function __construct(
        private readonly GeminiSettingsService $gemini,
        private readonly OpenAiConfigService $openai,
    ) {}

    private function assertMaster(Request $request): ?JsonResponse
    {
        $user = $request->user();
        if (! $user || ($user->role ?? '') !== 'super_admin') {
            return response()->json(['message' => 'Super Admin access required.'], 403);
        }

        return null;
    }

    public function overview(Request $request): JsonResponse
    {
        if ($deny = $this->assertMaster($request)) {
            return $deny;
        }

        $geminiKey = $this->gemini->getMaskedApiKey();
        $openaiKey = $this->openai->apiKeyStatus();
        $grokRaw = trim((string) config('services.grok.api_key', ''));
        $cursorRaw = trim((string) config('services.cursor_cloud.api_key', ''));

        return response()->json([
            'providers' => [
                [
                    'id' => 'gemini',
                    'name_en' => 'Google Gemini (AI Studio)',
                    'name_ar' => 'جوجل جيميني (AI Studio)',
                    'status' => ! empty($geminiKey['has_key']) ? 'configured' : 'missing',
                    'tier' => 'free_eligible',
                    'wired' => true,
                    'features' => ['chat', 'images', 'customer_support'],
                    'api_key' => $geminiKey,
                    'settings_tab' => 'gemini-settings',
                    'note_en' => 'Free tier until Google/Master free window ends. Platform key for all stores.',
                    'note_ar' => 'طبقة مجانية حتى ينتهي عرض Google/الماستر. مفتاح واحد لكل المتاجر.',
                ],
                [
                    'id' => 'openai',
                    'name_en' => 'OpenAI (ChatGPT)',
                    'name_ar' => 'OpenAI (ChatGPT)',
                    'status' => ! empty($openaiKey['configured']) ? 'configured' : 'missing',
                    'tier' => 'paid',
                    'wired' => true,
                    'features' => ['chat', 'customer_support', 'product_copy'],
                    'api_key' => [
                        'has_key' => (bool) ($openaiKey['configured'] ?? false),
                        'masked' => $openaiKey['masked'] ?? '',
                        'preview' => $openaiKey['masked'] ?? 'Not Configured',
                    ],
                    'settings_tab' => 'openai-ai',
                    'note_en' => 'Paid models — show real SAR package prices. Stores unlock via Master payment Done.',
                    'note_ar' => 'نماذج مدفوعة — أسعار ر.س الحقيقية. التفعيل بعد دفع الماستر.',
                ],
                [
                    'id' => 'grok',
                    'name_en' => 'Grok (xAI)',
                    'name_ar' => 'Grok (xAI)',
                    'status' => $grokRaw !== '' ? 'key_saved_unwired' : 'coming_soon',
                    'tier' => 'paid',
                    'wired' => false,
                    'features' => ['chat'],
                    'api_key' => [
                        'has_key' => $grokRaw !== '',
                        'masked' => $grokRaw !== '' ? $this->mask($grokRaw) : '',
                        'preview' => $grokRaw !== '' ? $this->mask($grokRaw) : 'Coming Soon',
                    ],
                    'settings_tab' => null,
                    'note_en' => 'Coming Soon — catalog + price only until adapter is live. Never fake Connected.',
                    'note_ar' => 'قريباً — الكتالوج والسعر فقط حتى يربط المحوّل. بلا اتصال وهمي.',
                ],
                [
                    'id' => 'cursor_cloud',
                    'name_en' => 'Cursor Cloud',
                    'name_ar' => 'Cursor Cloud',
                    'status' => 'coming_soon',
                    'tier' => 'paid',
                    'wired' => false,
                    'features' => ['fix_assistant'],
                    'api_key' => [
                        'has_key' => $cursorRaw !== '',
                        'masked' => $cursorRaw !== '' ? $this->mask($cursorRaw) : '',
                        'preview' => 'Coming Soon',
                    ],
                    'settings_tab' => null,
                    'note_en' => 'Coming Soon — Master vault stub only (not a merchant storefront API).',
                    'note_ar' => 'قريباً — خزنة الماستر فقط (ليست واجهة متجر للعملاء).',
                ],
            ],
            'free_gemini_active' => (bool) config('services.gemini.free_enabled', true),
            'policy_en' => 'Master holds all keys. Stores buy packages; Master marks payment Done to enable features + limits per store_id.',
            'policy_ar' => 'المفاتيح عند الماستر. المتجر يشتري الباقة؛ الماستر يؤكد الدفع لتفعيل الميزات والحدود لكل متجر.',
        ]);
    }

    /**
     * Save stub keys for coming-soon providers (Grok / Cursor) — never marks Connected/wired.
     */
    public function updateStubKey(Request $request, string $provider): JsonResponse
    {
        if ($deny = $this->assertMaster($request)) {
            return $deny;
        }

        $provider = strtolower(trim($provider));
        if (! in_array($provider, ['grok', 'cursor_cloud'], true)) {
            return response()->json(['message' => 'Provider not allowed for stub key save.'], 422);
        }

        $validated = $request->validate([
            'api_key' => ['required', 'string', 'min:8', 'max:200'],
        ]);
        $key = trim($validated['api_key']);
        $envName = $provider === 'grok' ? 'GROK_API_KEY' : 'CURSOR_CLOUD_API_KEY';
        $configPath = $provider === 'grok' ? 'services.grok.api_key' : 'services.cursor_cloud.api_key';

        $envPath = base_path('.env');
        if (File::exists($envPath)) {
            $content = File::get($envPath);
            if (preg_match('/^'.preg_quote($envName, '/').'=/m', $content)) {
                $content = preg_replace('/^'.preg_quote($envName, '/').'=.*/m', $envName.'='.$key, $content);
            } else {
                $content .= "\n{$envName}={$key}\n";
            }
            File::put($envPath, $content);
        }
        config([$configPath => $key]);

        return response()->json([
            'ok' => true,
            'message' => 'Key saved for future wiring. Provider stays Coming Soon until adapter is enabled.',
            'provider' => $provider,
            'wired' => false,
            'status' => 'coming_soon',
        ]);
    }

    private function mask(string $raw): string
    {
        $len = strlen($raw);
        if ($len <= 8) {
            return str_repeat('•', $len);
        }

        return substr($raw, 0, 4).str_repeat('•', max(6, $len - 8)).substr($raw, -4);
    }
}
