<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\StoreKycSubmission;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * Merchant KYC (KSA) — Laravel dual-path mirror of public/api/store_kyc_ops.php.
 * store_id isolated · submit → pending · Master approve only · zero Instant unlock.
 */
class StoreKycController extends Controller
{
    use ResolvesStoreId;

    public function show(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $row = StoreKycSubmission::query()->withoutStoreScope()->where('store_id', $storeId)->first();
        if (! $row) {
            return response()->json([
                'data' => null,
                'meta' => ['status' => 'not_started', 'source' => 'store_kyc_submissions'],
            ]);
        }

        return response()->json([
            'data' => $row->toApiArray(),
            'meta' => ['source' => 'store_kyc_submissions'],
        ]);
    }

    public function upsert(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $action = strtolower(trim((string) $request->input('action', 'save')));
        $forSubmit = $action === 'submit';

        $validated = $this->validatePayload($request->all(), $forSubmit);
        if (! ($validated['ok'] ?? false)) {
            return response()->json(['message' => $validated['message'] ?? 'Invalid KYC payload.'], 422);
        }

        $existing = StoreKycSubmission::query()->withoutStoreScope()->where('store_id', $storeId)->first();
        if ($forSubmit && $existing && in_array($existing->status, ['pending', 'under_review', 'approved'], true)) {
            if ($existing->status === 'approved') {
                return response()->json(['message' => 'KYC already approved. Contact Master to reopen.'], 422);
            }

            return response()->json(['message' => 'KYC already submitted and awaiting Master review.'], 422);
        }

        $hashes = is_array($request->input('doc_hashes')) ? $request->input('doc_hashes') : [];
        if ($forSubmit && is_array($hashes) && $hashes !== []) {
            $dupes = $this->findDuplicateHashes($storeId, $hashes);
            if ($dupes !== []) {
                return response()->json([
                    'message' => 'Duplicate document detected across stores.',
                    'duplicates' => $dupes,
                ], 422);
            }
        }

        $docs = $validated['data']['documents'] ?? [];
        $now = now();
        $status = $forSubmit
            ? 'pending'
            : (string) ($existing?->status ?? 'draft');
        if (! $forSubmit && in_array($status, ['rejected', 'needs_resubmit'], true)) {
            $status = 'draft';
        }

        $version = $existing ? ((int) $existing->version + ($forSubmit ? 1 : 0)) : 1;
        if ($version < 1) {
            $version = 1;
        }

        $payload = [
            'store_id' => $storeId,
            'business_type' => (string) ($validated['data']['business_type'] ?? 'establishment'),
            'status' => $status,
            'legal_name_ar' => $this->nullableStr($request->input('legal_name_ar')),
            'legal_name_en' => $this->nullableStr($request->input('legal_name_en')),
            'trade_name' => $this->nullableStr($request->input('trade_name')),
            'cr_number' => $this->nullableStr($request->input('cr_number')),
            'cr_expiry' => $this->nullableStr($request->input('cr_expiry')),
            'vat_number' => $this->nullableStr($request->input('vat_number')),
            'national_id' => $this->nullableStr($request->input('national_id')),
            'owner_name' => $this->nullableStr($request->input('owner_name')),
            'owner_phone' => $this->nullableStr($request->input('owner_phone')),
            'owner_email' => $this->nullableStr($request->input('owner_email')),
            'national_address' => $this->nullableStr($request->input('national_address')),
            'city' => $this->nullableStr($request->input('city')),
            'iban' => $this->nullableStr($request->input('iban')),
            'bank_name' => $this->nullableStr($request->input('bank_name')),
            'account_holder_name' => $this->nullableStr($request->input('account_holder_name')),
            'store_domain' => $this->nullableStr($request->input('store_domain')),
            'eauth_certificate_number' => $this->nullableStr($request->input('eauth_certificate_number')),
            'entity_identifier' => $this->nullableStr($request->input('entity_identifier')),
            'activity_description' => $this->nullableStr($request->input('activity_description')),
            'documents_json' => json_encode($docs, JSON_UNESCAPED_UNICODE),
            'doc_hashes_json' => json_encode(is_array($hashes) ? $hashes : [], JSON_UNESCAPED_UNICODE),
            'attestation_original' => (bool) $request->boolean('attestation_original'),
            'attestation_no_duplicate' => (bool) $request->boolean('attestation_no_duplicate'),
            'version' => $version,
        ];

        if ($forSubmit || $request->boolean('terms_accepted')) {
            $payload['terms_accepted_at'] = $now;
        }
        if ($forSubmit || $request->boolean('policy_accepted')) {
            $payload['policy_accepted_at'] = $now;
        }
        if ($forSubmit) {
            $payload['submitted_at'] = $now;
            $payload['reviewed_at'] = null;
            $payload['reviewed_by'] = null;
            $payload['review_reason'] = null;
        }

        if ($existing) {
            $existing->fill($payload);
            $existing->save();
            $row = $existing->fresh();
        } else {
            $payload['id'] = 'kyc-'.Str::lower(Str::random(16));
            $row = StoreKycSubmission::query()->create($payload);
        }

        return response()->json([
            'ok' => true,
            'data' => $row->toApiArray(),
            'meta' => ['source' => 'laravel_store_kyc'],
        ]);
    }

    public function masterIndex(Request $request): JsonResponse
    {
        $q = StoreKycSubmission::query()->withoutStoreScope()->orderByDesc('updated_at');
        $status = trim((string) $request->query('status', ''));
        if ($status !== '' && $status !== 'all') {
            $q->where('status', $status);
        }
        $storeId = trim((string) $request->query('store_id', ''));
        if ($storeId !== '') {
            $q->where('store_id', $storeId);
        }
        $rows = $q->limit(200)->get()->map(fn (StoreKycSubmission $r) => $r->toApiArray())->values();
        $pending = StoreKycSubmission::query()->withoutStoreScope()
            ->whereIn('status', ['pending', 'under_review'])->count();

        return response()->json([
            'data' => $rows,
            'meta' => [
                'total' => $rows->count(),
                'pending' => $pending,
                'source' => 'laravel_store_kyc',
            ],
        ]);
    }

    public function masterShow(string $idOrStore): JsonResponse
    {
        $row = StoreKycSubmission::query()->withoutStoreScope()
            ->where(function ($q) use ($idOrStore) {
                $q->where('id', $idOrStore)->orWhere('store_id', $idOrStore);
            })
            ->first();
        if (! $row) {
            return response()->json(['message' => 'KYC submission not found.'], 404);
        }

        return response()->json(['data' => $row->toApiArray()]);
    }

    public function masterPatch(Request $request, string $idOrStore): JsonResponse
    {
        $data = $request->validate([
            'status' => ['required', 'in:under_review,approved,rejected,needs_resubmit'],
            'reason' => ['nullable', 'string', 'max:1000'],
        ]);
        if (in_array($data['status'], ['rejected', 'needs_resubmit'], true) && trim((string) ($data['reason'] ?? '')) === '') {
            return response()->json(['message' => 'Reason required for reject / resubmit.'], 422);
        }

        $row = StoreKycSubmission::query()->withoutStoreScope()
            ->where(function ($q) use ($idOrStore) {
                $q->where('id', $idOrStore)->orWhere('store_id', $idOrStore);
            })
            ->first();
        if (! $row) {
            return response()->json(['message' => 'KYC submission not found.'], 404);
        }

        $row->status = $data['status'];
        $row->review_reason = trim((string) ($data['reason'] ?? '')) ?: null;
        $row->reviewed_by = $request->user()?->name ?: 'master';
        $row->reviewed_at = now();
        $row->save();

        return response()->json([
            'ok' => true,
            'data' => $row->fresh()->toApiArray(),
        ]);
    }

    /**
     * @param  array<string, mixed>  $input
     * @return array{ok: bool, message?: string, data?: array<string, mixed>}
     */
    private function validatePayload(array $input, bool $forSubmit): array
    {
        $businessType = trim((string) ($input['business_type'] ?? 'establishment'));
        $allowedTypes = ['establishment', 'company', 'freelancer', 'nonprofit'];
        if (! in_array($businessType, $allowedTypes, true)) {
            return ['ok' => false, 'message' => 'Invalid business_type.'];
        }
        $docs = is_array($input['documents'] ?? null) ? $input['documents'] : [];
        if (! $forSubmit) {
            return ['ok' => true, 'data' => ['business_type' => $businessType, 'documents' => $docs]];
        }

        foreach (['legal_name_ar', 'owner_name', 'owner_phone', 'owner_email', 'city', 'national_id', 'iban', 'bank_name', 'account_holder_name'] as $field) {
            if (trim((string) ($input[$field] ?? '')) === '') {
                return ['ok' => false, 'message' => "Missing required field: {$field}"];
            }
        }
        if (in_array($businessType, ['establishment', 'company'], true) && trim((string) ($input['cr_number'] ?? '')) === '') {
            return ['ok' => false, 'message' => 'Commercial registration number is required for establishments and companies.'];
        }
        if (empty($input['attestation_original']) || empty($input['attestation_no_duplicate'])) {
            return ['ok' => false, 'message' => 'Original and non-duplicate attestations are required.'];
        }
        if (empty($input['terms_accepted']) || empty($input['policy_accepted'])) {
            return ['ok' => false, 'message' => 'Terms and regulation policy must be accepted.'];
        }

        $requiredDocs = match ($businessType) {
            'company' => ['commercial_registration', 'national_id_front', 'articles_of_association', 'chamber_of_commerce_letter', 'iban_certificate', 'national_address'],
            'freelancer' => ['freelance_certificate', 'national_id_front', 'iban_certificate', 'national_address'],
            'nonprofit' => ['association_license', 'national_id_front', 'iban_certificate', 'national_address', 'board_decision'],
            default => ['commercial_registration', 'national_id_front', 'iban_certificate', 'national_address'],
        };
        foreach ($requiredDocs as $docKey) {
            $url = trim((string) (is_array($docs[$docKey] ?? null) ? ($docs[$docKey]['url'] ?? '') : ($docs[$docKey] ?? '')));
            if ($url === '') {
                return ['ok' => false, 'message' => "Missing required document: {$docKey}"];
            }
        }

        return ['ok' => true, 'data' => ['business_type' => $businessType, 'documents' => $docs]];
    }

    /**
     * @param  array<string, string>  $hashes
     * @return list<string>
     */
    private function findDuplicateHashes(string $storeId, array $hashes): array
    {
        $clean = [];
        foreach ($hashes as $key => $hash) {
            $h = strtolower(trim((string) $hash));
            if ($h !== '' && preg_match('/^[a-f0-9]{32,128}$/', $h)) {
                $clean[(string) $key] = $h;
            }
        }
        if ($clean === []) {
            return [];
        }

        $dupes = [];
        $others = StoreKycSubmission::query()->withoutStoreScope()
            ->where('store_id', '!=', $storeId)
            ->whereNotNull('doc_hashes_json')
            ->get(['store_id', 'doc_hashes_json']);
        foreach ($others as $other) {
            $decoded = json_decode((string) $other->doc_hashes_json, true);
            if (! is_array($decoded)) {
                continue;
            }
            foreach ($clean as $key => $h) {
                foreach ($decoded as $oh) {
                    if (strtolower(trim((string) $oh)) === $h) {
                        $dupes[] = $other->store_id.':'.$key;
                    }
                }
            }
        }

        return array_values(array_unique($dupes));
    }

    private function nullableStr(mixed $v): ?string
    {
        $s = trim((string) ($v ?? ''));

        return $s === '' ? null : $s;
    }
}
