<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AiApiStoreGate extends Model
{
    protected $table = 'ai_api_store_gates';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'id',
        'store_id',
        'packages_enabled',
        'payment_enabled',
        'ai_usage_enabled',
        'disabled_reason',
        'disabled_by',
    ];

    protected $casts = [
        'packages_enabled' => 'boolean',
        'payment_enabled' => 'boolean',
        'ai_usage_enabled' => 'boolean',
    ];
}
