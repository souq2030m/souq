<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SocialAiAgentDraft extends Model
{
    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'store_id',
        'agent_type',
        'status',
        'platform',
        'caption',
        'caption_ar',
        'image_url',
        'media_type',
        'research',
        'sources',
        'scheduled_for',
        'social_post_id',
        'error_message',
    ];

    protected function casts(): array
    {
        return [
            'research' => 'array',
            'sources' => 'array',
            'scheduled_for' => 'datetime',
        ];
    }

    public function store(): BelongsTo
    {
        return $this->belongsTo(Store::class);
    }
}
