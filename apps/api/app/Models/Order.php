<?php

namespace App\Models;

use App\Models\Concerns\BelongsToStore;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Order extends Model
{
    use BelongsToStore;

    public $incrementing = false;

    protected $keyType = 'string';

    /** Canonical order statuses (Souq dashboard — حالة الطلب). */
    public const STATUSES = [
        'draft',
        'deleted',
        'pending',
        'partially_paid',
        'pending_review',
        'approved',
        'processing',
        'preparing',
        'shipped',
        'out_for_delivery',
        'delivered',
        'completed',
        'cancellation_requested',
        'cancelled',
        'returned',
        'return_in_progress',
        'rfq',
        'refunded',
    ];

    protected $fillable = [
        'id',
        'store_id',
        'order_number',
        'customer_id',
        'customer_name',
        'customer_email',
        'customer_phone',
        'items_count',
        'items_summary',
        'total_amount',
        'currency',
        'source',
        'source_details',
        'medium',
        'campaign',
        'utm_term',
        'utm_content',
        'first_touch_source',
        'first_touch_medium',
        'first_touch_campaign',
        'first_touch_utm_term',
        'first_touch_utm_content',
        'landing_page',
        'referral_host',
        'delivery_location',
        'status',
        'shipping_status',
        'payment_method',
        'payment_status',
        'payment_transaction_id',
        'shipping_method_id',
        'shipping_zone_id',
        'courier_code',
        'awb_number',
        'tracking_number',
        'shipping_cost',
        'delivery_mode',
        'driver_id',
        'bank_account_id',
        'payment_plan',
        'amount_paid',
        'remaining_balance',
        'estimated_delivery_at',
        'cod_status',
        'cod_collected_at',
        'cod_remitted_at',
        'cod_notes',
        'refund_status',
        'refund_amount',
        'return_reason',
        'return_notes',
        'customer_notes',
        'internal_notes',
        'returned_at',
        'restocked_at',
        'order_date',
        'is_archived',
        'archived_at',
    ];

    protected function casts(): array
    {
        return [
            'items_count' => 'integer',
            'total_amount' => 'decimal:2',
            'shipping_cost' => 'decimal:2',
            'amount_paid' => 'decimal:2',
            'remaining_balance' => 'decimal:2',
            'refund_amount' => 'decimal:2',
            'order_date' => 'datetime',
            'estimated_delivery_at' => 'datetime',
            'cod_collected_at' => 'datetime',
            'cod_remitted_at' => 'datetime',
            'returned_at' => 'datetime',
            'restocked_at' => 'datetime',
            'is_archived' => 'boolean',
            'archived_at' => 'datetime',
        ];
    }

    public function store(): BelongsTo
    {
        return $this->belongsTo(Store::class);
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    public function shipments(): HasMany
    {
        return $this->hasMany(Shipment::class);
    }

    public function transactions(): HasMany
    {
        return $this->hasMany(PaymentTransaction::class);
    }

    public function returns(): HasMany
    {
        return $this->hasMany(OrderReturn::class);
    }

    public function installments(): HasMany
    {
        return $this->hasMany(OrderInstallment::class);
    }

    public function driver(): BelongsTo
    {
        return $this->belongsTo(DeliveryDriver::class, 'driver_id');
    }

    public function bankAccount(): BelongsTo
    {
        return $this->belongsTo(StoreBankAccount::class, 'bank_account_id');
    }
}
