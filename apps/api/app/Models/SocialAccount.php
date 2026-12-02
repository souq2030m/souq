<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SocialAccount extends Model
{
    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'store_id',
        'platform',
        'account_name',
        'handle',
        'followers_count',
        'page_id',
        'ig_user_id',
        'platform_user_id',
        'avatar_url',
        'granted_scopes',
        'access_token',
        'refresh_token',
        'token_expires_at',
        'refresh_expires_at',
        'is_connected',
        'connection_status',
        'last_tested_at',
        'last_error',
    ];

    protected function casts(): array
    {
        return [
            'is_connected' => 'boolean',
            'token_expires_at' => 'datetime',
            'refresh_expires_at' => 'datetime',
            'last_tested_at' => 'datetime',
        ];
    }

    protected $hidden = [
        'access_token',
        'refresh_token',
    ];

    public function store(): BelongsTo
    {
        return $this->belongsTo(Store::class);
    }
}
