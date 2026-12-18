<?php

namespace App\Services\Growth;

use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Extra Pre / During / Post-order metrics — store_id only, zero invented numbers.
 */
class StoreLifecycleCollector
{
    /**
     * @return array<string, mixed>
     */
    public function collect(string $storeId): array
    {
        $now = Carbon::now();
        $out = [
            'missing_descriptions' => 0,
            'duplicate_name_groups' => 0,
            'invalid_prices' => 0,
            'expired_discounts' => 0,
            'below_cost_prices' => 0,
            'slow_moving_products' => 0,
            'views_without_sales' => 0,
            'views_available' => false,
            'expired_active_coupons' => 0,
            'duplicate_coupon_codes' => 0,
            'order_total_mismatches' => 0,
            'orders_missing_info' => 0,
            'possible_duplicate_orders' => 0,
            'stale_pending_payments' => 0,
            'declined_payments' => 0,
            'payment_amount_mismatches' => 0,
            'cancel_rate_pct_30d' => 0.0,
            'cancelled_orders_30d' => 0,
            'orders_30d' => 0,
            'preparing_overdue' => 0,
            'shipped_missing_tracking' => 0,
            'shipped_undelivered_overdue' => 0,
            'status_shipping_mismatches' => 0,
            'pending_returns' => 0,
            'returns_30d' => 0,
            'pending_refunds' => 0,
            'low_rating_reviews' => 0,
            'reviews_available' => false,
            'avg_rating' => null,
            'missing_product_names' => 0,
            'negative_stock' => 0,
            'abandoned_carts' => 0,
            'open_support_tickets' => 0,
            'cancel_reasons_recorded' => 0,
            'return_reasons_recorded' => 0,
            'failed_deliveries' => 0,
            'high_return_products' => 0,
            'orders_prev_30d' => 0,
            'orders_drop_pct' => 0.0,
            'net_profit_available' => false,
            'net_profit_sar' => null,
        ];

        try {
            if (Schema::hasTable('products')) {
                $out['missing_descriptions'] = (int) DB::table('products')
                    ->where('store_id', $storeId)
                    ->where(function ($q) {
                        $q->where('is_active', 1)->orWhere('status', 'active');
                    })
                    ->where(function ($q) {
                        $q->whereNull('description')->orWhere('description', '');
                    })
                    ->where(function ($q) {
                        $q->whereNull('description_ar')->orWhere('description_ar', '');
                    })
                    ->count();

                $dup = DB::table('products')
                    ->where('store_id', $storeId)
                    ->whereNotNull('name')
                    ->where('name', '!=', '')
                    ->select(DB::raw('LOWER(TRIM(name)) as n'), DB::raw('COUNT(*) as c'))
                    ->groupBy(DB::raw('LOWER(TRIM(name))'))
                    ->havingRaw('COUNT(*) > 1')
                    ->get();
                $out['duplicate_name_groups'] = $dup->count();

                $out['missing_product_names'] = (int) DB::table('products')
                    ->where('store_id', $storeId)
                    ->where(function ($q) {
                        $q->where('is_active', 1)->orWhere('status', 'active');
                    })
                    ->where(function ($q) {
                        $q->whereNull('name')->orWhere('name', '');
                    })
                    ->count();
                $out['negative_stock'] = (int) DB::table('products')
                    ->where('store_id', $storeId)
                    ->where('stock', '<', 0)
                    ->count();

                $out['invalid_prices'] = (int) DB::table('products')
                    ->where('store_id', $storeId)
                    ->where(function ($q) {
                        $q->where('is_active', 1)->orWhere('status', 'active');
                    })
                    ->where(function ($q) {
                        $q->whereNull('price')->orWhere('price', '<=', 0);
                    })
                    ->count();

                if (Schema::hasColumn('products', 'discount_end_at')) {
                    $out['expired_discounts'] = (int) DB::table('products')
                        ->where('store_id', $storeId)
                        ->whereNotNull('discount_end_at')
                        ->where('discount_end_at', '<', $now)
                        ->whereColumn('original_price', '>', 'price')
                        ->count();
                }

                if (Schema::hasColumn('products', 'cost_price')) {
                    $out['below_cost_prices'] = (int) DB::table('products')
                        ->where('store_id', $storeId)
                        ->where('cost_price', '>', 0)
                        ->whereColumn('price', '<', 'cost_price')
                        ->count();
                }

                $viewsCol = Schema::hasColumn('products', 'views_count')
                    ? 'views_count'
                    : (Schema::hasColumn('products', 'view_count') ? 'view_count' : null);
                if ($viewsCol) {
                    $out['views_available'] = true;
                    $soldIds = [];
                    if (Schema::hasTable('order_items') && Schema::hasTable('orders')) {
                        $soldIds = DB::table('order_items')
                            ->join('orders', 'order_items.order_id', '=', 'orders.id')
                            ->where('orders.store_id', $storeId)
                            ->where(function ($q) {
                                $q->where('orders.payment_status', 'paid')
                                    ->orWhereIn('orders.status', ['completed', 'processing', 'delivered']);
                            })
                            ->distinct()
                            ->pluck('order_items.product_id')
                            ->all();
                    }
                    $q = DB::table('products')
                        ->where('store_id', $storeId)
                        ->where($viewsCol, '>=', 10);
                    if ($soldIds !== []) {
                        $q->whereNotIn('id', $soldIds);
                    }
                    $out['views_without_sales'] = (int) $q->count();
                }

                if (Schema::hasTable('orders') && Schema::hasTable('order_items')) {
                    $soldLast30 = DB::table('order_items')
                        ->join('orders', 'order_items.order_id', '=', 'orders.id')
                        ->where('orders.store_id', $storeId)
                        ->where('orders.created_at', '>=', $now->copy()->subDays(30))
                        ->distinct()
                        ->pluck('order_items.product_id')
                        ->all();
                    $slowQ = DB::table('products')
                        ->where('store_id', $storeId)
                        ->where('stock', '>', 0)
                        ->where(function ($q) {
                            $q->where('is_active', 1)->orWhere('status', 'active');
                        });
                    if ($soldLast30 !== []) {
                        $slowQ->whereNotIn('id', $soldLast30);
                    }
                    $out['slow_moving_products'] = (int) $slowQ->count();
                }
            }

            if (Schema::hasTable('coupons')) {
                $out['expired_active_coupons'] = (int) DB::table('coupons')
                    ->where('store_id', $storeId)
                    ->where('is_active', 1)
                    ->whereNotNull('expires_at')
                    ->where('expires_at', '<', $now)
                    ->count();
                $dupCodes = DB::table('coupons')
                    ->where('store_id', $storeId)
                    ->where('is_active', 1)
                    ->whereNotNull('code')
                    ->select(DB::raw('LOWER(TRIM(code)) as c'), DB::raw('COUNT(*) as n'))
                    ->groupBy(DB::raw('LOWER(TRIM(code))'))
                    ->havingRaw('COUNT(*) > 1')
                    ->get();
                $out['duplicate_coupon_codes'] = $dupCodes->count();
            }

            if (Schema::hasTable('orders')) {
                $out['orders_30d'] = (int) DB::table('orders')
                    ->where('store_id', $storeId)
                    ->where('created_at', '>=', $now->copy()->subDays(30))
                    ->count();
                $out['orders_prev_30d'] = (int) DB::table('orders')
                    ->where('store_id', $storeId)
                    ->where('created_at', '>=', $now->copy()->subDays(60))
                    ->where('created_at', '<', $now->copy()->subDays(30))
                    ->count();
                if ($out['orders_prev_30d'] >= 5) {
                    $out['orders_drop_pct'] = round((($out['orders_prev_30d'] - $out['orders_30d']) / $out['orders_prev_30d']) * 100, 1);
                }
                $out['cancelled_orders_30d'] = (int) DB::table('orders')
                    ->where('store_id', $storeId)
                    ->where('created_at', '>=', $now->copy()->subDays(30))
                    ->whereIn('status', ['cancelled', 'cancellation_requested'])
                    ->count();
                if (Schema::hasColumn('orders', 'cancel_reason')) {
                    $out['cancel_reasons_recorded'] = (int) DB::table('orders')
                        ->where('store_id', $storeId)
                        ->whereIn('status', ['cancelled', 'cancellation_requested'])
                        ->whereNotNull('cancel_reason')
                        ->where('cancel_reason', '!=', '')
                        ->count();
                }
                $failQ = DB::table('orders')->where('store_id', $storeId);
                if (Schema::hasColumn('orders', 'shipping_status')) {
                    $failQ->where(function ($q) {
                        $q->whereIn('status', ['failed_delivery', 'delivery_failed', 'returned_to_sender'])
                            ->orWhereIn('shipping_status', ['failed', 'failed_delivery', 'undeliverable']);
                    });
                } else {
                    $failQ->whereIn('status', ['failed_delivery', 'delivery_failed', 'returned_to_sender']);
                }
                $out['failed_deliveries'] = (int) $failQ->count();
                $out['cancel_rate_pct_30d'] = $out['orders_30d'] > 0
                    ? round(($out['cancelled_orders_30d'] / $out['orders_30d']) * 100, 1)
                    : 0.0;

                $out['orders_missing_info'] = (int) DB::table('orders')
                    ->where('store_id', $storeId)
                    ->whereNotIn('status', ['cancelled', 'deleted', 'draft'])
                    ->where(function ($q) {
                        $q->whereNull('customer_name')->orWhere('customer_name', '')
                            ->orWhereNull('customer_phone')->orWhere('customer_phone', '');
                    })
                    ->count();

                $out['stale_pending_payments'] = (int) DB::table('orders')
                    ->where('store_id', $storeId)
                    ->whereIn('payment_status', ['pending', 'unpaid'])
                    ->whereNotIn('status', ['cancelled', 'deleted', 'draft'])
                    ->where(function ($q) {
                        $q->whereNull('payment_method')
                            ->orWhereNotIn('payment_method', ['cod', 'cash', 'cash_on_delivery']);
                    })
                    ->where('created_at', '<=', $now->copy()->subDay())
                    ->count();

                $out['declined_payments'] = (int) DB::table('orders')
                    ->where('store_id', $storeId)
                    ->whereIn('payment_status', ['failed', 'declined', 'rejected', 'error'])
                    ->count();

                if (Schema::hasColumn('orders', 'amount_paid')) {
                    $out['payment_amount_mismatches'] = (int) DB::table('orders')
                        ->where('store_id', $storeId)
                        ->where('payment_status', 'paid')
                        ->where('amount_paid', '>', 0)
                        ->whereRaw('ABS(amount_paid - total_amount) > 0.05')
                        ->count();
                }

                $out['preparing_overdue'] = (int) DB::table('orders')
                    ->where('store_id', $storeId)
                    ->whereIn('status', ['processing', 'preparing', 'approved', 'confirmed'])
                    ->where('created_at', '<=', $now->copy()->subDays(2))
                    ->count();

                if (Schema::hasColumn('orders', 'tracking_number')) {
                    $out['shipped_missing_tracking'] = (int) DB::table('orders')
                        ->where('store_id', $storeId)
                        ->whereIn('status', ['shipped', 'out_for_delivery'])
                        ->where(function ($q) {
                            $q->whereNull('tracking_number')->orWhere('tracking_number', '');
                        })
                        ->when(Schema::hasColumn('orders', 'awb_number'), function ($q) {
                            $q->where(function ($inner) {
                                $inner->whereNull('awb_number')->orWhere('awb_number', '');
                            });
                        })
                        ->count();
                }

                $overdueShip = DB::table('orders')
                    ->where('store_id', $storeId)
                    ->whereIn('status', ['shipped', 'out_for_delivery']);
                if (Schema::hasColumn('orders', 'estimated_delivery_at')) {
                    $out['shipped_undelivered_overdue'] = (int) (clone $overdueShip)
                        ->whereNotNull('estimated_delivery_at')
                        ->where('estimated_delivery_at', '<', $now)
                        ->count();
                } else {
                    $out['shipped_undelivered_overdue'] = (int) $overdueShip
                        ->where('updated_at', '<=', $now->copy()->subDays(7))
                        ->count();
                }

                if (Schema::hasColumn('orders', 'shipping_status')) {
                    $out['status_shipping_mismatches'] = (int) DB::table('orders')
                        ->where('store_id', $storeId)
                        ->where(function ($q) {
                            $q->where(function ($a) {
                                $a->where('status', 'delivered')
                                    ->whereNotNull('shipping_status')
                                    ->where('shipping_status', '!=', '')
                                    ->whereNotIn('shipping_status', ['delivered', 'completed']);
                            })->orWhere(function ($b) {
                                $b->whereIn('shipping_status', ['delivered', 'completed'])
                                    ->whereNotIn('status', ['delivered', 'completed']);
                            });
                        })
                        ->count();
                }

                if (Schema::hasColumn('orders', 'refund_status')) {
                    $out['pending_refunds'] = (int) DB::table('orders')
                        ->where('store_id', $storeId)
                        ->whereIn('refund_status', ['pending', 'requested', 'processing'])
                        ->count();
                }

                if (Schema::hasTable('order_items') && Schema::hasColumn('order_items', 'price')) {
                    $rows = DB::table('orders')
                        ->where('orders.store_id', $storeId)
                        ->whereNotIn('orders.status', ['cancelled', 'deleted', 'draft'])
                        ->leftJoin('order_items', 'order_items.order_id', '=', 'orders.id')
                        ->groupBy('orders.id', 'orders.total_amount', 'orders.shipping_cost')
                        ->select(
                            'orders.id',
                            'orders.total_amount',
                            'orders.shipping_cost',
                            DB::raw('COALESCE(SUM(order_items.price * order_items.quantity),0) as items_sum')
                        )
                        ->get();
                    $mismatch = 0;
                    foreach ($rows as $row) {
                        $expected = (float) $row->items_sum + (float) ($row->shipping_cost ?? 0);
                        if ($expected > 0 && abs((float) $row->total_amount - $expected) > 1.0) {
                            $mismatch++;
                        }
                    }
                    $out['order_total_mismatches'] = $mismatch;
                }

                $dups = DB::table('orders')
                    ->where('store_id', $storeId)
                    ->whereNotNull('customer_phone')
                    ->where('customer_phone', '!=', '')
                    ->where('created_at', '>=', $now->copy()->subDays(7))
                    ->select('customer_phone', 'total_amount', DB::raw('COUNT(*) as c'))
                    ->groupBy('customer_phone', 'total_amount')
                    ->havingRaw('COUNT(*) > 1')
                    ->get();
                $out['possible_duplicate_orders'] = (int) $dups->sum(fn ($r) => ((int) $r->c) - 1);
            }

            foreach (['abandoned_carts', 'cart_intercepts', 'abandoned_checkouts'] as $cartTable) {
                if (Schema::hasTable($cartTable) && Schema::hasColumn($cartTable, 'store_id')) {
                    $q = DB::table($cartTable)->where('store_id', $storeId);
                    if (Schema::hasColumn($cartTable, 'status')) {
                        $q->whereIn('status', ['abandoned', 'open', 'pending', 'saved']);
                    }
                    $out['abandoned_carts'] = (int) $q->count();
                    break;
                }
            }

            if (Schema::hasTable('support_tickets') && Schema::hasColumn('support_tickets', 'store_id')) {
                $out['open_support_tickets'] = (int) DB::table('support_tickets')
                    ->where('store_id', $storeId)
                    ->whereIn('status', ['open', 'in_progress', 'pending'])
                    ->count();
            }

            if (Schema::hasTable('order_returns')) {
                if (Schema::hasColumn('order_returns', 'reason')) {
                    $out['return_reasons_recorded'] = (int) DB::table('order_returns')
                        ->where('store_id', $storeId)
                        ->whereNotNull('reason')
                        ->where('reason', '!=', '')
                        ->count();
                }
                if (Schema::hasColumn('order_returns', 'product_id')) {
                    $high = DB::table('order_returns')
                        ->where('store_id', $storeId)
                        ->whereNotNull('product_id')
                        ->select('product_id', DB::raw('COUNT(*) as c'))
                        ->groupBy('product_id')
                        ->havingRaw('COUNT(*) >= 2')
                        ->get();
                    $out['high_return_products'] = $high->count();
                }
                $out['pending_returns'] = (int) DB::table('order_returns')
                    ->where('store_id', $storeId)
                    ->whereIn('status', ['pending', 'requested', 'approved', 'in_progress', 'return_in_progress'])
                    ->count();
                $out['returns_30d'] = (int) DB::table('order_returns')
                    ->where('store_id', $storeId)
                    ->where('created_at', '>=', $now->copy()->subDays(30))
                    ->count();
            }

            if (Schema::hasTable('order_items') && Schema::hasColumn('products', 'cost_price')) {
                $profitRows = DB::table('order_items')
                    ->join('orders', 'order_items.order_id', '=', 'orders.id')
                    ->join('products', 'products.id', '=', 'order_items.product_id')
                    ->where('orders.store_id', $storeId)
                    ->where('orders.payment_status', 'paid')
                    ->where('products.cost_price', '>', 0)
                    ->select(DB::raw('SUM((order_items.price - products.cost_price) * order_items.quantity) as profit'))
                    ->first();
                if ($profitRows && $profitRows->profit !== null) {
                    $out['net_profit_available'] = true;
                    $out['net_profit_sar'] = round((float) $profitRows->profit, 2);
                }
            }

            $reviewTable = Schema::hasTable('reviews') ? 'reviews' : (Schema::hasTable('product_reviews') ? 'product_reviews' : null);
            if ($reviewTable && Schema::hasColumn($reviewTable, 'rating')) {
                $out['reviews_available'] = true;
                $base = DB::table($reviewTable)->where('store_id', $storeId);
                $count = (int) (clone $base)->count();
                if ($count > 0) {
                    $out['avg_rating'] = round((float) (clone $base)->avg('rating'), 2);
                    $out['low_rating_reviews'] = (int) (clone $base)->where('rating', '<=', 2)->count();
                }
            }
        } catch (\Throwable $e) {
            // Missing columns/tables stay 0 — never invent.
        }

        return $out;
    }
}
