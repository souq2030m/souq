<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\StoreStudioDesign;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Str;

class StoreStudioDesignController extends Controller
{
    use ResolvesStoreId;

    public function index(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $editorType = $request->query('editor_type');
        $perPage = min(50, max(1, (int) $request->query('per_page', 10)));
        $page = max(1, (int) $request->query('page', 1));

        // CRITICAL: never SELECT full design_json here — PPTX packs can be multi‑MB and hang list/home.
        // Lean scalars only via JSON_EXTRACT; full layers via show() / GET /studio-designs/{id}.
        $q = StoreStudioDesign::query()
            ->select([
                'id',
                'store_id',
                'editor_type',
                'category',
                'title',
                'width',
                'height',
                'preview_media_id',
                'source',
                'created_at',
                'updated_at',
            ])
            ->selectRaw("JSON_UNQUOTE(JSON_EXTRACT(design_json, '$.packKey')) as pack_key")
            ->selectRaw('GREATEST(COALESCE(JSON_LENGTH(JSON_EXTRACT(design_json, \'$.layers\')), 0), COALESCE(JSON_LENGTH(JSON_EXTRACT(design_json, \'$.elements\')), 0)) as layer_count')
            ->selectRaw("CHAR_LENGTH(JSON_UNQUOTE(JSON_EXTRACT(design_json, '$.previewDataUrl'))) as preview_len")
            ->selectRaw("CHAR_LENGTH(JSON_UNQUOTE(JSON_EXTRACT(design_json, '$.imageUrl'))) as image_len")
            ->selectRaw(
                "CASE
                    WHEN JSON_UNQUOTE(JSON_EXTRACT(design_json, '$.previewDataUrl')) LIKE '/%'
                      OR JSON_UNQUOTE(JSON_EXTRACT(design_json, '$.previewDataUrl')) LIKE 'http%'
                    THEN JSON_UNQUOTE(JSON_EXTRACT(design_json, '$.previewDataUrl'))
                    WHEN JSON_UNQUOTE(JSON_EXTRACT(design_json, '$.previewDataUrl')) LIKE 'data:image%'
                      AND CHAR_LENGTH(JSON_UNQUOTE(JSON_EXTRACT(design_json, '$.previewDataUrl'))) <= 180000
                    THEN JSON_UNQUOTE(JSON_EXTRACT(design_json, '$.previewDataUrl'))
                    ELSE NULL
                 END as preview_thumb"
            )
            ->where('store_id', $storeId)
            ->orderByDesc('updated_at');

        if (is_string($editorType) && $editorType !== '') {
            $q->where('editor_type', $editorType);
        }

        $total = (clone $q)->count();
        $rows = $q->forPage($page, $perPage)->get()->map(static function (StoreStudioDesign $row) {
            $source = (string) ($row->source ?? 'studio');
            $id = (string) $row->id;
            $fromPptx = $source === 'pptx'
                || $source === 'master'
                || str_starts_with($id, 'dsd-pptx-');
            $packKey = is_string($row->pack_key ?? null) && $row->pack_key !== '' && $row->pack_key !== 'null'
                ? (string) $row->pack_key
                : null;
            $layerCount = max(0, (int) ($row->layer_count ?? 0));
            $previewThumb = is_string($row->preview_thumb ?? null) && $row->preview_thumb !== '' && $row->preview_thumb !== 'null'
                ? (string) $row->preview_thumb
                : null;
            $previewLen = max(0, (int) ($row->preview_len ?? 0));
            $imageLen = max(0, (int) ($row->image_len ?? 0));
            if ($previewThumb === null && ($previewLen > 20 || $imageLen > 20 || $layerCount > 0)) {
                $previewThumb = '/studio-designs/' . rawurlencode($id) . '/preview?store_id=' . rawurlencode((string) $row->store_id)
                    . '&v=' . rawurlencode((string) ($row->updated_at ?? ''));
            }

            return [
                'id' => $row->id,
                'store_id' => $row->store_id,
                'editor_type' => $row->editor_type,
                'category' => $row->category,
                'title' => $row->title,
                'width' => $row->width,
                'height' => $row->height,
                'pack_key' => $packKey,
                'layer_count' => $layerCount,
                'preview_thumb' => $previewThumb,
                'design_json' => [
                    'fromPptxPack' => $fromPptx,
                    'packKey' => $packKey,
                    'masterDistributed' => $source === 'master',
                    'masterLibrary' => false,
                    'category' => $row->category,
                    'source' => $source,
                    'width' => $row->width,
                    'height' => $row->height,
                    'layerCount' => $layerCount,
                    'layers' => [],
                    'needsLayersFetch' => true,
                    'previewDataUrl' => $previewThumb,
                ],
                'preview_media_id' => $row->preview_media_id,
                'source' => $row->source,
                'created_at' => $row->created_at,
                'updated_at' => $row->updated_at,
            ];
        })->values();

        return response()->json([
            'data' => $rows,
            'meta' => [
                'page' => $page,
                'per_page' => $perPage,
                'total' => $total,
                'has_more' => ($page * $perPage) < $total,
            ],
        ]);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $row = StoreStudioDesign::query()
            ->where('store_id', $storeId)
            ->where('id', $id)
            ->first();

        if (! $row) {
            return response()->json(['message' => 'Design not found.'], 404);
        }

        return response()->json(['data' => $row]);
    }

    public function preview(Request $request, string $id): Response|JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $row = StoreStudioDesign::query()
            ->where('store_id', $storeId)
            ->where('id', $id)
            ->first();

        if (! $row) {
            return response()->json(['message' => 'Design not found.'], 404);
        }

        $dj = is_array($row->design_json) ? $row->design_json : [];
        $src = $this->pickPreviewSrc($dj);

        if (preg_match('#^data:(image/(?:jpeg|jpg|png|webp|gif));base64,(.+)$#s', $src, $match)) {
            $bin = base64_decode($match[2], true);
            if (is_string($bin) && $bin !== '') {
                $mime = $match[1] === 'image/jpg' ? 'image/jpeg' : $match[1];

                return response($bin, 200, [
                    'Content-Type' => $mime,
                    'Cache-Control' => 'private, max-age=120',
                    'X-Content-Type-Options' => 'nosniff',
                ]);
            }
        }

        if (preg_match('#^https?://#i', $src)) {
            return redirect()->away($src);
        }
        if (isset($src[0]) && $src[0] === '/' && ! str_starts_with($src, '//')) {
            return redirect($src);
        }

        return response()->json(['message' => 'Preview not found.'], 404);
    }

    /** @param  array<string, mixed>  $dj */
    private function pickPreviewSrc(array $dj): string
    {
        $cands = [];
        foreach (['previewDataUrl', 'imageUrl', 'previewUrl'] as $key) {
            if (isset($dj[$key]) && is_string($dj[$key]) && $dj[$key] !== '' && $dj[$key] !== 'null') {
                $cands[] = $dj[$key];
            }
        }
        $page0 = isset($dj['pages'][0]) && is_array($dj['pages'][0]) ? $dj['pages'][0] : null;
        if (is_array($page0)) {
            foreach (['previewDataUrl', 'imageUrl', 'previewUrl'] as $key) {
                if (isset($page0[$key]) && is_string($page0[$key]) && $page0[$key] !== '') {
                    $cands[] = $page0[$key];
                }
            }
        }
        $layers = [];
        if (isset($dj['layers']) && is_array($dj['layers'])) {
            $layers = $dj['layers'];
        } elseif (is_array($page0) && isset($page0['layers']) && is_array($page0['layers'])) {
            $layers = $page0['layers'];
        } elseif (isset($dj['elements']) && is_array($dj['elements'])) {
            $layers = $dj['elements'];
        }
        $best = '';
        $bestArea = -1;
        foreach ($layers as $layer) {
            if (! is_array($layer)) {
                continue;
            }
            $u = '';
            if (isset($layer['imageUrl']) && is_string($layer['imageUrl'])) {
                $u = $layer['imageUrl'];
            } elseif (isset($layer['src']) && is_string($layer['src'])) {
                $u = $layer['src'];
            }
            if ($u === '' || ! $this->isRasterPreviewSrc($u)) {
                continue;
            }
            $area = max(0, (int) ($layer['width'] ?? 0)) * max(0, (int) ($layer['height'] ?? 0));
            if ($area >= $bestArea) {
                $bestArea = $area;
                $best = $u;
            }
        }
        foreach ($cands as $cand) {
            $tiny = str_starts_with($cand, 'data:image') && strlen($cand) < 12000;
            if ($tiny && $best !== '' && $cand !== $best) {
                continue;
            }

            return $cand;
        }

        return $best;
    }

    private function isRasterPreviewSrc(string $u): bool
    {
        if (str_starts_with(strtolower($u), 'data:image/svg')) {
            return false;
        }
        if (preg_match('#^data:image/(?:jpeg|jpg|png|webp|gif);#i', $u)) {
            return true;
        }
        if (preg_match('#^https?://#i', $u)) {
            return true;
        }

        return isset($u[0]) && $u[0] === '/' && ! str_starts_with($u, '//');
    }

    public function store(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $data = $request->validate([
            'id' => ['nullable', 'string', 'max:120'],
            'editor_type' => ['required', 'in:banner,logo,product_card'],
            'category' => ['nullable', 'string', 'max:32'],
            'title' => ['required', 'string', 'max:255'],
            'width' => ['required', 'integer', 'min:64', 'max:4096'],
            'height' => ['required', 'integer', 'min:64', 'max:4096'],
            'design_json' => ['required', 'array'],
            'preview_media_id' => ['nullable', 'string', 'max:64'],
            'source' => ['nullable', 'string', 'max:16'],
        ]);

        $customId = isset($data['id']) ? trim((string) $data['id']) : '';
        $payload = [
            'store_id' => $storeId,
            'editor_type' => $data['editor_type'],
            'category' => $data['category'] ?? ($data['editor_type'] === 'logo' ? 'logo' : 'banner'),
            'title' => $data['title'],
            'width' => (int) $data['width'],
            'height' => (int) $data['height'],
            'design_json' => $data['design_json'],
            'preview_media_id' => $data['preview_media_id'] ?? null,
            'source' => $data['source'] ?? 'studio',
        ];
        if ($customId !== '') {
            $existing = StoreStudioDesign::query()
                ->where('store_id', $storeId)
                ->where('id', $customId)
                ->first();
            if ($existing) {
                $existing->fill($payload);
                $existing->save();
                return response()->json([
                    'data' => $existing,
                    'message' => 'Design saved.',
                ]);
            }
        }
        $row = StoreStudioDesign::query()->create([
            'id' => $customId !== '' ? $customId : 'dsd-'.Str::random(12),
            ...$payload,
        ]);

        return response()->json([
            'data' => $row,
            'message' => 'Design saved.',
        ], 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $row = StoreStudioDesign::query()
            ->where('store_id', $storeId)
            ->where('id', $id)
            ->first();

        if (! $row) {
            return response()->json(['message' => 'Design not found.'], 404);
        }

        $data = $request->validate([
            'title' => ['sometimes', 'string', 'max:255'],
            'width' => ['sometimes', 'integer', 'min:64', 'max:4096'],
            'height' => ['sometimes', 'integer', 'min:64', 'max:4096'],
            'design_json' => ['sometimes', 'array'],
            'preview_media_id' => ['nullable', 'string', 'max:64'],
        ]);

        $row->fill($data);
        $row->save();

        return response()->json([
            'data' => $row,
            'message' => 'Design updated.',
        ]);
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $deleted = StoreStudioDesign::query()
            ->where('store_id', $storeId)
            ->where('id', $id)
            ->delete();

        if (! $deleted) {
            return response()->json(['message' => 'Design not found.'], 404);
        }

        return response()->json(['message' => 'Design deleted.']);
    }
}
