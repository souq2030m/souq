<?php

namespace App\Models;

use App\Models\Concerns\BelongsToStore;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StoreKycSubmission extends Model
{
    use BelongsToStore;

    public $incrementing = false;
    protected $keyType = 'string';

    protected $table = 'store_kyc_submissions';

    protected $fillable = [
        'id',
        'store_id',
        'business_type',
        'status',
        'legal_name_ar',
        'legal_name_en',
        'trade_name',
        'cr_number',
        'cr_expiry',
        'vat_number',
        'national_id',
        'owner_name',
        'owner_phone',
        'owner_email',
        'national_address',
        'city',
        'iban',
        'bank_name',
        'account_holder_name',
        'store_domain',
        'eauth_certificate_number',
        'entity_identifier',
        'activity_description',
        'documents_json',
        'doc_hashes_json',
        'terms_accepted_at',
        'policy_accepted_at',
        'attestation_original',
        'attestation_no_duplicate',
        'submitted_at',
        'reviewed_at',
        'reviewed_by',
        'review_reason',
        'version',
    ];

    protected $casts = [
        'attestation_original' => 'boolean',
        'attestation_no_duplicate' => 'boolean',
        'terms_accepted_at' => 'datetime',
        'policy_accepted_at' => 'datetime',
        'submitted_at' => 'datetime',
        'reviewed_at' => 'datetime',
        'cr_expiry' => 'date',
        'version' => 'integer',
    ];

    public function store(): BelongsTo
    {
        return $this->belongsTo(Store::class);
    }

    /** @return array<string, mixed> */
    public function toApiArray(): array
    {
        $docs = [];
        if (is_string($this->documents_json) && $this->documents_json !== '') {
            $decoded = json_decode($this->documents_json, true);
            if (is_array($decoded)) {
                $docs = $decoded;
            }
        }
        $hashes = [];
        if (is_string($this->doc_hashes_json) && $this->doc_hashes_json !== '') {
            $decodedH = json_decode($this->doc_hashes_json, true);
            if (is_array($decodedH)) {
                $hashes = $decodedH;
            }
        }

        return [
            'id' => $this->id,
            'store_id' => $this->store_id,
            'business_type' => $this->business_type,
            'status' => $this->status,
            'legal_name_ar' => $this->legal_name_ar,
            'legal_name_en' => $this->legal_name_en,
            'trade_name' => $this->trade_name,
            'cr_number' => $this->cr_number,
            'cr_expiry' => optional($this->cr_expiry)?->format('Y-m-d'),
            'vat_number' => $this->vat_number,
            'national_id' => $this->national_id,
            'owner_name' => $this->owner_name,
            'owner_phone' => $this->owner_phone,
            'owner_email' => $this->owner_email,
            'national_address' => $this->national_address,
            'city' => $this->city,
            'iban' => $this->iban,
            'bank_name' => $this->bank_name,
            'account_holder_name' => $this->account_holder_name,
            'store_domain' => $this->store_domain,
            'eauth_certificate_number' => $this->eauth_certificate_number,
            'entity_identifier' => $this->entity_identifier,
            'activity_description' => $this->activity_description,
            'documents' => $docs,
            'doc_hashes' => $hashes,
            'attestation_original' => (bool) $this->attestation_original,
            'attestation_no_duplicate' => (bool) $this->attestation_no_duplicate,
            'terms_accepted_at' => optional($this->terms_accepted_at)?->toIso8601String(),
            'policy_accepted_at' => optional($this->policy_accepted_at)?->toIso8601String(),
            'submitted_at' => optional($this->submitted_at)?->toIso8601String(),
            'reviewed_at' => optional($this->reviewed_at)?->toIso8601String(),
            'reviewed_by' => $this->reviewed_by,
            'review_reason' => $this->review_reason,
            'version' => (int) $this->version,
            'created_at' => optional($this->created_at)?->toIso8601String(),
            'updated_at' => optional($this->updated_at)?->toIso8601String(),
        ];
    }
}
