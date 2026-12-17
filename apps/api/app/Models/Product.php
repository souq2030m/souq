<?php

namespace App\Models;

use App\Models\Concerns\BelongsToStore;
use App\Support\CoffeeGroupedProducts;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Product extends Model
{
    use BelongsToStore;

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'store_id',
        'category_id',
        'name',
        'name_ar',
        'slug',
        'description',
        'subtitle',
        'subtitle_ar',
        'price',
        'weight_kg',
        'shipping_mode',
        'shipping_method_id',
        'delivery_fee',
        'estimated_delivery_text',
        'requires_own_driver',
        'allow_own_delivery',
        'allow_shipping_company',
        'shipping_rate_mode',
        'shipping_per_kg_rate',
        'shipping_per_km_rate',
        'shipping_payment_options',
        'original_price',
        'cost_price',
        'sku',
        'stock',
        'category',
        'category_ar',
        'category_list',
        'brand',
        'product_type',
        'google_taxonomy',
        'sales_channels',
        'image_url',
        'image_version',
        'gallery_urls',
        'video_url',
        'tags',
        'product_options',
        'custom_fields',
        'conditional_rules',
        'badge',
        'badge_en',
        'seo_title',
        'seo_description',
        'seo_keywords',
        'status',
        'published_at',
        'is_active',
        'is_featured',
        'discount_start_at',
        'discount_end_at',
    ];

    protected function casts(): array
    {
        return [
            'price' => 'decimal:2',
            'weight_kg' => 'decimal:3',
            'delivery_fee' => 'decimal:2',
            'original_price' => 'decimal:2',
            'cost_price' => 'decimal:2',
            'stock' => 'integer',
            'is_active' => 'boolean',
            'is_featured' => 'boolean',
            'requires_own_driver' => 'boolean',
            'allow_own_delivery' => 'boolean',
            'allow_shipping_company' => 'boolean',
            'shipping_per_kg_rate' => 'decimal:2',
            'shipping_per_km_rate' => 'decimal:2',
            'shipping_payment_options' => 'array',
            'gallery_urls' => 'array',
            'tags' => 'array',
            'sales_channels' => 'array',
            'product_options' => 'array',
            'custom_fields' => 'array',
            'conditional_rules' => 'array',
            'category_list' => 'array',
            'published_at' => 'datetime',
            'discount_start_at' => 'datetime',
            'discount_end_at' => 'datetime',
            'data' => 'array',
        ];
    }

    public function store(): BelongsTo
    {
        return $this->belongsTo(Store::class);
    }

    public function categoryRelation(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'category_id');
    }

    public function variations(): HasMany
    {
        return $this->hasMany(ProductVariation::class);
    }

    /** Parent → membership rows (ordered by sort_order). */
    public function groupMembers(): HasMany
    {
        return $this->hasMany(ProductGroupMember::class, 'parent_product_id')
            ->orderBy('sort_order');
    }

    /** Child → which parent group it belongs to (at most one). */
    public function groupParentMembership(): HasOne
    {
        return $this->hasOne(ProductGroupMember::class, 'child_product_id');
    }

    public function isGrouped(): bool
    {
        return CoffeeGroupedProducts::isGroupedType($this->product_type ?? null);
    }
}
