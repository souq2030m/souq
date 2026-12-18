<?php

namespace App\Models;

use App\Support\AiApiPackageCatalog;
use Illuminate\Database\Eloquent\Model;

class AiApiPackage extends Model
{
    protected $table = 'ai_api_packages';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'id',
        'code',
        'sort_order',
        'label_en',
        'label_ar',
        'includes_en',
        'includes_ar',
        'list_price_sar',
        'price_sar',
        'offer_enabled',
        'offer_ends_at',
        'billing',
        'currency',
        'is_enabled',
        'payment_enabled',
        'sales_enabled',
        'chat_messages',
        'image_quota',
        'video_quota',
        'text_tokens',
        'auto_questions',
        'calling_minutes',
        'credits',
        'text_model',
        'image_model',
        'video_model',
        'feat_chat',
        'feat_customer_support',
        'feat_images',
        'feat_video',
        'feat_voice',
        'feat_video_coming_soon',
        'feat_voice_coming_soon',
        'feat_fix_assistant',
        'feat_automation',
        'feat_product_copy',
        'expiry_days',
    ];

    protected $casts = [
        'list_price_sar' => 'float',
        'price_sar' => 'float',
        'offer_enabled' => 'boolean',
        'offer_ends_at' => 'datetime',
        'is_enabled' => 'boolean',
        'payment_enabled' => 'boolean',
        'sales_enabled' => 'boolean',
        'feat_chat' => 'boolean',
        'feat_customer_support' => 'boolean',
        'feat_images' => 'boolean',
        'feat_video' => 'boolean',
        'feat_voice' => 'boolean',
        'feat_video_coming_soon' => 'boolean',
        'feat_voice_coming_soon' => 'boolean',
        'feat_fix_assistant' => 'boolean',
        'feat_automation' => 'boolean',
        'feat_product_copy' => 'boolean',
        'chat_messages' => 'integer',
        'image_quota' => 'integer',
        'video_quota' => 'integer',
        'text_tokens' => 'integer',
        'auto_questions' => 'integer',
        'calling_minutes' => 'integer',
        'credits' => 'integer',
        'expiry_days' => 'integer',
        'sort_order' => 'integer',
    ];

    /**
     * @return array<string, mixed>
     */
    public function toSuiteArray(): array
    {
        $base = [
            'id' => $this->id,
            'code' => $this->code,
            'level' => $this->code === 'basic' ? 'low' : ($this->code === 'ultra' ? 'high' : 'medium'),
            'label_en' => $this->label_en,
            'label_ar' => $this->label_ar,
            'includes_en' => $this->includes_en,
            'includes_ar' => $this->includes_ar,
            'list_price_sar' => (float) ($this->list_price_sar ?? $this->price_sar),
            'price_sar' => (float) $this->price_sar,
            'offer_enabled' => (bool) ($this->offer_enabled ?? true),
            'offer_ends_at' => $this->offer_ends_at?->toIso8601String(),
            'billing' => $this->billing,
            'currency' => $this->currency,
            'is_enabled' => (bool) $this->is_enabled,
            'payment_enabled' => (bool) ($this->payment_enabled ?? true),
            'sales_enabled' => (bool) ($this->sales_enabled ?? true),
            'chat_messages' => (int) $this->chat_messages,
            'image_quota' => (int) $this->image_quota,
            'video_quota' => (int) $this->video_quota,
            'text_tokens' => (int) $this->text_tokens,
            'auto_questions' => (int) $this->auto_questions,
            'calling_minutes' => (int) $this->calling_minutes,
            'credits' => (int) $this->credits,
            'text_model' => $this->text_model,
            'image_model' => $this->image_model,
            'video_model' => $this->video_model,
            'expiry_days' => (int) $this->expiry_days,
            'feat_chat' => (bool) $this->feat_chat,
            'feat_customer_support' => (bool) $this->feat_customer_support,
            'feat_images' => (bool) $this->feat_images,
            'feat_video' => (bool) $this->feat_video,
            'feat_voice' => (bool) $this->feat_voice,
            'feat_video_coming_soon' => (bool) ($this->feat_video_coming_soon ?? true),
            'feat_voice_coming_soon' => (bool) ($this->feat_voice_coming_soon ?? true),
            'feat_fix_assistant' => (bool) $this->feat_fix_assistant,
            'feat_automation' => (bool) $this->feat_automation,
            'feat_product_copy' => (bool) $this->feat_product_copy,
            'features' => [
                'chat' => (bool) $this->feat_chat,
                'customer_support' => (bool) $this->feat_customer_support,
                'images' => (bool) $this->feat_images,
                'video' => (bool) $this->feat_video,
                'voice' => (bool) $this->feat_voice,
                'fix_assistant' => (bool) $this->feat_fix_assistant,
                'automation' => (bool) $this->feat_automation,
                'product_copy' => (bool) $this->feat_product_copy,
            ],
            'coming_soon' => [
                'video' => (bool) ($this->feat_video_coming_soon ?? true),
                'voice' => (bool) ($this->feat_voice_coming_soon ?? true),
                'more' => true,
            ],
            'sort_order' => (int) $this->sort_order,
        ];
        $base['effective_price_sar'] = AiApiPackageCatalog::effectivePriceSar($base);
        $base['offer_active'] = $base['effective_price_sar'] < (float) $base['list_price_sar']
            && ! empty($base['offer_enabled']);

        return $base;
    }
}
