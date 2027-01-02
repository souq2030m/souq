<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class CustomerEngagementController extends Controller
{
    use ResolvesStoreId;

    public function questions(Request $request, string $storeId): JsonResponse
    {
        $id = $this->requireStoreId($request);
        if ($id instanceof JsonResponse) {
            return $id;
        }
        $this->ensure();
        if (! Schema::hasTable('product_questions')) {
            return response()->json(['success' => true, 'data' => [], 'count' => 0, 'kpis' => $this->emptyQuestionKpis(), 'store_id' => $id]);
        }
        $q = trim((string) $request->query('q', ''));
        $status = trim((string) $request->query('status', ''));
        $page = max(1, (int) $request->query('page', 1));
        $per = min(100, max(1, (int) $request->query('per_page', 20)));
        $base = DB::table('product_questions')->where('store_id', $id);
        if ($status === 'pending' || $status === 'answered') {
            $base->where('status', $status);
        }
        if ($q !== '') {
            $like = '%'.$q.'%';
            $base->where(function ($w) use ($like) {
                $w->where('customer_name', 'like', $like)
                    ->orWhere('customer_phone', 'like', $like)
                    ->orWhere('product_name', 'like', $like)
                    ->orWhere('question', 'like', $like)
                    ->orWhere('question_no', 'like', $like);
            });
        }
        $count = (clone $base)->count();
        $rows = $base->orderByDesc('created_at')->offset(($page - 1) * $per)->limit($per)->get();
        $all = DB::table('product_questions')->where('store_id', $id)->get(['status', 'created_at', 'answered_at']);
        $answered = $all->where('status', 'answered')->count();
        $pending = $all->count() - $answered;

        return response()->json([
            'success' => true,
            'data' => $rows,
            'count' => $count,
            'kpis' => [
                'total' => $all->count(),
                'answered' => $answered,
                'pending' => $pending,
                'response_rate' => $all->count() > 0 ? (int) round(($answered / $all->count()) * 100) : 0,
                'avg_response_hours' => 0,
            ],
            'store_id' => $id,
        ]);
    }

    public function storeQuestion(Request $request, string $storeId): JsonResponse
    {
        $id = $this->requireStoreId($request);
        if ($id instanceof JsonResponse) {
            return $id;
        }
        $this->ensure();
        $data = $request->validate([
            'customer_name' => ['required', 'string', 'max:191'],
            'question' => ['required', 'string', 'max:2000'],
            'customer_phone' => ['nullable', 'string', 'max:64'],
            'product_name' => ['nullable', 'string', 'max:255'],
            'product_id' => ['nullable', 'string', 'max:64'],
        ]);
        $qid = 'pq-'.bin2hex(random_bytes(8));
        $n = DB::table('product_questions')->where('store_id', $id)->count() + 1;
        DB::table('product_questions')->insert([
            'id' => $qid,
            'store_id' => $id,
            'question_no' => '#'.str_pad((string) $n, 4, '0', STR_PAD_LEFT),
            'product_id' => $data['product_id'] ?? null,
            'product_name' => $data['product_name'] ?? '',
            'customer_name' => $data['customer_name'],
            'customer_phone' => $data['customer_phone'] ?? '',
            'question' => $data['question'],
            'status' => 'pending',
            'quantity' => 1,
            'created_at' => now(),
        ]);

        return response()->json(['success' => true, 'data' => DB::table('product_questions')->where('id', $qid)->first()], 201);
    }

    public function replyQuestion(Request $request, string $storeId, string $qid): JsonResponse
    {
        $id = $this->requireStoreId($request);
        if ($id instanceof JsonResponse) {
            return $id;
        }
        $answer = trim((string) $request->input('answer', ''));
        $updated = DB::table('product_questions')->where('store_id', $id)->where('id', $qid)->update([
            'answer' => $answer !== '' ? $answer : null,
            'status' => $answer !== '' ? 'answered' : 'pending',
            'answered_at' => $answer !== '' ? now() : null,
        ]);
        if (! $updated) {
            return response()->json(['success' => false, 'message' => 'Question not found.'], 404);
        }

        return response()->json(['success' => true, 'data' => DB::table('product_questions')->where('store_id', $id)->where('id', $qid)->first()]);
    }

    public function reviews(Request $request, string $storeId): JsonResponse
    {
        $id = $this->requireStoreId($request);
        if ($id instanceof JsonResponse) {
            return $id;
        }
        $this->ensure();
        if (! Schema::hasTable('reviews')) {
            return response()->json(['success' => true, 'data' => [], 'count' => 0, 'kpis' => ['avg_rating' => 0, 'total' => 0, 'pending' => 0, 'new_reviews' => 0], 'store_id' => $id]);
        }
        $rows = DB::table('reviews')->where('store_id', $id)->orderByDesc('created_at')->get();
        $status = trim((string) $request->query('status', ''));
        $q = trim((string) $request->query('q', ''));
        $filtered = $rows->filter(function ($row) use ($status, $q) {
            $st = $this->reviewStatus($row);
            if (in_array($status, ['pending', 'published', 'hidden'], true) && $st !== $status) {
                return false;
            }
            if ($q === '') {
                return true;
            }
            $hay = strtolower(($row->name ?? '').' '.($row->comment ?? '').' '.($row->id ?? ''));

            return str_contains($hay, strtolower($q));
        })->values();
        $page = max(1, (int) $request->query('page', 1));
        $per = min(100, max(1, (int) $request->query('per_page', 20)));
        $pending = $rows->filter(fn ($r) => $this->reviewStatus($r) === 'pending')->count();
        $avg = $rows->count() ? round((float) $rows->avg('rating'), 1) : 0;
        $newN = $rows->filter(fn ($r) => strtotime((string) ($r->created_at ?? $r->date ?? '')) >= strtotime('-30 days'))->count();

        return response()->json([
            'success' => true,
            'data' => $filtered->slice(($page - 1) * $per, $per)->values()->map(fn ($r) => $this->mapReview($r)),
            'count' => $filtered->count(),
            'kpis' => ['avg_rating' => $avg, 'total' => $rows->count(), 'pending' => $pending, 'new_reviews' => $newN],
            'store_id' => $id,
        ]);
    }

    public function storeReview(Request $request, string $storeId): JsonResponse
    {
        $id = $this->requireStoreId($request);
        if ($id instanceof JsonResponse) {
            return $id;
        }
        $this->ensure();
        $data = $request->validate([
            'customer_name' => ['required', 'string', 'max:191'],
            'comment' => ['required', 'string', 'max:2000'],
            'rating' => ['nullable', 'integer', 'min:1', 'max:5'],
            'customer_phone' => ['nullable', 'string', 'max:64'],
        ]);
        $rid = 'rev-'.bin2hex(random_bytes(8));
        DB::table('reviews')->insert([
            'id' => $rid,
            'store_id' => $id,
            'name' => $data['customer_name'],
            'name_en' => $data['customer_name'],
            'rating' => (int) ($data['rating'] ?? 5),
            'comment' => $data['comment'],
            'comment_en' => $data['comment'],
            'verified' => 0,
            'date' => now()->toDateString(),
            'is_active' => 0,
            'created_at' => now(),
            'updated_at' => now(),
            'customer_phone' => $data['customer_phone'] ?? '',
            'status' => 'pending',
        ]);

        return response()->json(['success' => true, 'data' => $this->mapReview(DB::table('reviews')->where('id', $rid)->first())], 201);
    }

    public function patchReview(Request $request, string $storeId, string $rid): JsonResponse
    {
        $id = $this->requireStoreId($request);
        if ($id instanceof JsonResponse) {
            return $id;
        }
        $row = DB::table('reviews')->where('store_id', $id)->where('id', $rid)->first();
        if (! $row) {
            return response()->json(['success' => false, 'message' => 'Review not found.'], 404);
        }
        $status = (string) $request->input('status', $this->reviewStatus($row));
        if (! in_array($status, ['pending', 'published', 'hidden'], true)) {
            $status = $this->reviewStatus($row);
        }
        $reply = $request->has('reply') ? trim((string) $request->input('reply')) : (string) ($row->reply ?? '');
        DB::table('reviews')->where('store_id', $id)->where('id', $rid)->update([
            'reply' => $reply !== '' ? $reply : null,
            'reply_at' => $reply !== '' ? now() : ($row->reply_at ?? null),
            'status' => $status,
            'is_active' => $status === 'published' ? 1 : 0,
            'updated_at' => now(),
        ]);

        return response()->json(['success' => true, 'data' => $this->mapReview(DB::table('reviews')->where('id', $rid)->first())]);
    }

    public function storefrontQuestion(Request $request): JsonResponse
    {
        $this->ensure();
        $id = trim((string) $request->input('store_id', $request->query('store_id', '')));
        if ($id === '') {
            return response()->json(['success' => false, 'message' => 'store_id is required.'], 422);
        }
        if ($request->isMethod('get')) {
            $rows = Schema::hasTable('product_questions')
                ? DB::table('product_questions')->where('store_id', $id)->where('status', 'answered')->orderByDesc('created_at')->limit(50)->get()
                : collect();

            return response()->json(['success' => true, 'data' => $rows, 'store_id' => $id]);
        }
        if (! DB::table('stores')->where('id', $id)->exists()) {
            return response()->json(['success' => false, 'message' => 'Store not found.', 'data' => []], 404);
        }
        $request->headers->set('X-Store-Id', $id);
        $request->merge(['customer_name' => $request->input('customer_name', $request->input('name'))]);

        return $this->storeQuestion($request, $id);
    }

    public function storefrontReviews(Request $request): JsonResponse
    {
        $this->ensure();
        $data = $request->validate(['store_id' => ['required', 'string', 'max:64'], 'product_id' => ['required', 'string', 'max:64']]);
        if (! Schema::hasTable('reviews') || ! Schema::hasColumn('reviews', 'product_id')) {
            return response()->json(['success' => false, 'data' => []], 404);
        }
        if ($request->isMethod('get')) {
            $base = DB::table('reviews')->where($data)->whereRaw("(status = 'published' OR ((status IS NULL OR status = '') AND COALESCE(is_active, 0) = 1))");
            $sum = (clone $base)->selectRaw('COUNT(*) AS n, AVG(rating) AS a')->first();

            return response()->json([
                'success' => true,
                'data' => $base->orderByDesc('created_at')->limit(20)->get(['id', 'name', 'name_en', 'rating', 'comment', 'comment_en', 'reply', 'created_at']),
                'count' => (int) $sum->n,
                'average' => round((float) $sum->a, 1),
            ]);
        }
        $in = $request->validate(['name' => ['required', 'string', 'max:80'], 'comment' => ['required', 'string', 'max:1000'], 'rating' => ['required', 'integer', 'min:1', 'max:5']]);
        if (! DB::table('products')->where('store_id', $data['store_id'])->where('id', $data['product_id'])->exists()) {
            return response()->json(['success' => false, 'message' => 'Invalid review.'], 422);
        }
        $name = strip_tags($in['name']);
        $comment = strip_tags($in['comment']);
        DB::table('reviews')->insert($data + [
            'id' => 'rev-'.bin2hex(random_bytes(8)), 'name' => $name, 'name_en' => $name, 'rating' => (int) $in['rating'],
            'comment' => $comment, 'comment_en' => $comment, 'verified' => 0, 'date' => now()->toDateString(), 'is_active' => 0,
            'created_at' => now(), 'updated_at' => now(), 'customer_phone' => '', 'status' => 'pending',
        ]);

        return response()->json(['success' => true], 201);
    }

    private function ensure(): void
    {
        if (! Schema::hasTable('product_questions')) {
            Schema::create('product_questions', function ($table) {
                $table->string('id', 64)->primary();
                $table->string('store_id', 64)->index();
                $table->string('question_no', 32);
                $table->string('product_id', 64)->nullable();
                $table->string('product_name', 255)->nullable();
                $table->string('product_name_ar', 255)->nullable();
                $table->string('product_image', 500)->nullable();
                $table->integer('quantity')->default(1);
                $table->string('customer_name', 191);
                $table->string('customer_name_en', 191)->nullable();
                $table->string('customer_phone', 64)->nullable();
                $table->string('customer_email', 191)->nullable();
                $table->text('question');
                $table->text('answer')->nullable();
                $table->string('status', 32)->default('pending');
                $table->dateTime('created_at')->nullable();
                $table->dateTime('answered_at')->nullable();
            });
        }
        if (Schema::hasTable('reviews')) {
            foreach (['reply' => 'text', 'reply_at' => 'dateTime', 'customer_phone' => 'string', 'status' => 'string', 'review_no' => 'string'] as $col => $type) {
                if (! Schema::hasColumn('reviews', $col)) {
                    Schema::table('reviews', function ($table) use ($col, $type) {
                        $type === 'text' ? $table->text($col)->nullable() : ($type === 'dateTime' ? $table->dateTime($col)->nullable() : $table->string($col, 64)->nullable());
                    });
                }
            }
        }
    }

    private function reviewStatus(object $row): string
    {
        $status = strtolower(trim((string) ($row->status ?? '')));
        if (in_array($status, ['pending', 'published', 'hidden'], true)) {
            return $status;
        }

        return ! empty($row->is_active) ? 'published' : 'pending';
    }

    private function mapReview(object $row): array
    {
        return [
            'id' => (string) $row->id,
            'review_no' => (string) (($row->review_no ?? '') !== '' ? $row->review_no : $row->id),
            'product_id' => (string) ($row->product_id ?? ''),
            'product_name' => '',
            'product_name_ar' => '',
            'product_image' => (string) ($row->avatar ?? ''),
            'customer_name' => (string) ($row->name ?? ''),
            'customer_name_en' => (string) ($row->name_en ?? $row->name ?? ''),
            'customer_phone' => (string) ($row->customer_phone ?? ''),
            'rating' => (float) ($row->rating ?? 0),
            'comment' => (string) ($row->comment ?? ''),
            'comment_en' => (string) ($row->comment_en ?? ''),
            'reply' => (string) ($row->reply ?? ''),
            'status' => $this->reviewStatus($row),
            'created_at' => (string) ($row->created_at ?? ''),
            'date' => (string) ($row->date ?? ''),
        ];
    }

    private function emptyQuestionKpis(): array
    {
        return ['total' => 0, 'answered' => 0, 'pending' => 0, 'response_rate' => 0, 'avg_response_hours' => 0];
    }
}
