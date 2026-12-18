<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Store;
use App\Services\GeminiAiMediaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class ProductImportController extends Controller
{
    use ResolvesStoreId;

    public function analyze(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }
        $store = Store::query()->find($storeId);
        if (! $store) {
            return response()->json(['message' => 'Store not found'], 404);
        }

        $data = $request->validate([
            'locale' => ['nullable', 'in:ar,en'],
            'rows' => ['required', 'array', 'max:80'],
            'rows.*.row' => ['nullable', 'integer'],
            'rows.*.name' => ['nullable', 'string', 'max:200'],
            'rows.*.sku' => ['nullable', 'string', 'max:80'],
            'rows.*.category' => ['nullable', 'string', 'max:160'],
            'rows.*.price' => ['nullable'],
            'rows.*.errors' => ['nullable', 'array'],
        ]);

        $apiKey = GeminiAiMediaService::resolveApiKey();
        if ($apiKey === '' || $apiKey === 'MY_GEMINI_API_KEY') {
            return response()->json([
                'ok' => false,
                'code' => 'provider_not_connected',
                'message' => 'Gemini is not connected on the API server.',
            ], 422);
        }

        $locale = ($data['locale'] ?? 'en') === 'ar' ? 'ar' : 'en';
        $payload = json_encode($data['rows'], JSON_UNESCAPED_UNICODE);
        $system = $locale === 'ar'
            ? 'أنت مدقق استيراد منتجات لمتجر سعودي واحد. أعد JSON فقط: {"fixes":[{"row":2,"issues":[],"name":"","nameAr":"","category":"","description":"","sku":"","note":""}]}. لا تخترع سعراً أو مخزوناً أو صوراً أو تقييمات.'
            : 'You audit product-import rows for ONE Saudi store. Return JSON only: {"fixes":[{"row":2,"issues":[],"name":"","nameAr":"","category":"","description":"","sku":"","note":""}]}. Never invent price, stock, images, or ratings.';

        $models = array_values(array_unique(array_filter([
            (string) config('services.gemini.text_model', 'gemini-3.5-flash-lite'),
            'gemini-3.5-flash-lite',
            'gemini-flash-lite-latest',
        ])));

        $content = '';
        $used = '';
        $lastErr = 'Gemini analysis failed.';
        foreach ($models as $model) {
            try {
                $url = 'https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode($model) . ':generateContent?key=' . rawurlencode($apiKey);
                $res = Http::timeout(25)->acceptJson()->asJson()->post($url, [
                    'contents' => [['parts' => [['text' => $system . "\nROWS:\n" . $payload]]]],
                    'generationConfig' => ['temperature' => 0.2, 'maxOutputTokens' => 1200],
                ]);
                if (! $res->successful()) {
                    $lastErr = (string) ($res->json('error.message') ?: $res->body());
                    continue;
                }
                $parts = $res->json('candidates.0.content.parts') ?? [];
                $text = '';
                if (is_array($parts)) {
                    foreach ($parts as $part) {
                        $text .= (string) ($part['text'] ?? '');
                    }
                }
                $text = trim($text);
                if ($text !== '') {
                    $content = $text;
                    $used = $model;
                    break;
                }
            } catch (\Throwable $e) {
                $lastErr = $e->getMessage();
            }
        }

        if ($content === '') {
            return response()->json(['ok' => false, 'code' => 'provider_error', 'message' => mb_substr($lastErr, 0, 280)], 502);
        }

        $fixes = $this->parseFixes($content);

        return response()->json([
            'ok' => true,
            'store_id' => $storeId,
            'model' => $used,
            'data' => ['fixes' => $fixes, 'model' => $used],
        ]);
    }

    public function history(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }
        $this->ensureTable();
        if (! Schema::hasTable('store_product_imports')) {
            return response()->json(['data' => [], 'store_id' => $storeId]);
        }
        $rows = DB::table('store_product_imports')
            ->where('store_id', $storeId)
            ->orderByDesc('created_at')
            ->limit(40)
            ->get();

        return response()->json(['data' => $rows, 'store_id' => $storeId]);
    }

    public function saveHistory(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }
        $data = $request->validate([
            'file_name' => ['required', 'string', 'max:190'],
            'status' => ['required', 'string', 'max:40'],
            'total_rows' => ['required', 'integer', 'min:0'],
            'imported' => ['required', 'integer', 'min:0'],
            'failed' => ['required', 'integer', 'min:0'],
            'summary' => ['nullable', 'array'],
        ]);
        $this->ensureTable();
        $id = 'imp-' . Str::lower(Str::random(12));
        DB::table('store_product_imports')->insert([
            'id' => $id,
            'store_id' => $storeId,
            'file_name' => $data['file_name'],
            'status' => $data['status'],
            'total_rows' => $data['total_rows'],
            'imported' => $data['imported'],
            'failed' => $data['failed'],
            'summary_json' => isset($data['summary']) ? json_encode($data['summary'], JSON_UNESCAPED_UNICODE) : null,
            'created_at' => now(),
        ]);

        return response()->json([
            'data' => [
                'id' => $id,
                'store_id' => $storeId,
                ...$data,
                'created_at' => now()->toIso8601String(),
            ],
        ]);
    }

    private function ensureTable(): void
    {
        if (Schema::hasTable('store_product_imports')) {
            return;
        }
        Schema::create('store_product_imports', function ($table) {
            $table->string('id', 40)->primary();
            $table->string('store_id', 80)->index();
            $table->string('file_name', 190);
            $table->string('status', 40);
            $table->unsignedInteger('total_rows')->default(0);
            $table->unsignedInteger('imported')->default(0);
            $table->unsignedInteger('failed')->default(0);
            $table->longText('summary_json')->nullable();
            $table->timestamp('created_at')->nullable();
        });
    }

    /** @return list<array<string, mixed>> */
    private function parseFixes(string $content): array
    {
        $raw = trim($content);
        if (preg_match('/```(?:json)?\s*([\s\S]*?)```/i', $raw, $m)) {
            $raw = trim($m[1]);
        }
        $start = strpos($raw, '{');
        $startArr = strpos($raw, '[');
        if ($startArr !== false && ($start === false || $startArr < $start)) {
            $start = $startArr;
        }
        if ($start === false) {
            return [];
        }
        $json = json_decode(substr($raw, $start), true);
        if (! is_array($json)) {
            return [];
        }
        $fixes = isset($json['fixes']) && is_array($json['fixes']) ? $json['fixes'] : (array_is_list($json) ? $json : []);
        $out = [];
        foreach ($fixes as $row) {
            if (is_array($row)) {
                $out[] = $row;
            }
        }

        return $out;
    }
}
