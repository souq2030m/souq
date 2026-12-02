<?php
/**
 * Repair: completed/delivered orders that still have pending payment/shipping
 * after online (non-COD) checkout — so Orders filters match KPI done counts.
 *
 * Usage: php apps/api/scripts/repair-completed-orders-payment-shipping.php [store_id|all]
 */
require __DIR__ . '/../vendor/autoload.php';
$app = require __DIR__ . '/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

$arg = $argv[1] ?? 'store-1';
$storeIds = $arg === 'all'
    ? DB::table('orders')->distinct()->pluck('store_id')->filter()->values()->all()
    : [$arg];

$codHints = ['cod', 'cash', 'cash_on_delivery', 'الدفع عند الاستلام'];

$payFixed = 0;
$shipFixed = 0;

foreach ($storeIds as $storeId) {
    $q = DB::table('orders')->where('store_id', $storeId)->whereIn('status', ['completed', 'delivered']);
    if (Schema::hasColumn('orders', 'is_archived')) {
        $q->where(function ($qq) {
            $qq->whereNull('is_archived')->orWhere('is_archived', 0)->orWhere('is_archived', false);
        });
    }
    $rows = $q->get(['id', 'payment_status', 'payment_method', 'shipping_status', 'total_amount', 'amount_paid']);

    foreach ($rows as $r) {
        $pay = strtolower(trim((string) ($r->payment_status ?? '')));
        $ship = strtolower(trim((string) ($r->shipping_status ?? '')));
        $method = strtolower(trim((string) ($r->payment_method ?? '')));
        $isCod = $method === '' ? false : collect($codHints)->contains(fn ($h) => str_contains($method, $h));

        $sets = [];
        $params = [];

        // Online / card methods left as pending after merchant marked completed
        if (
            ! $isCod
            && in_array($pay, ['', 'pending', 'unpaid', 'awaiting_payment', 'pending payment'], true)
        ) {
            $sets[] = 'payment_status = ?';
            $params[] = 'paid';
            if (Schema::hasColumn('orders', 'amount_paid') && (float) ($r->amount_paid ?? 0) <= 0) {
                $sets[] = 'amount_paid = ?';
                $params[] = (float) ($r->total_amount ?? 0);
            }
            if (Schema::hasColumn('orders', 'remaining_balance')) {
                $sets[] = 'remaining_balance = ?';
                $params[] = 0;
            }
            $payFixed++;
        }

        if (in_array($ship, ['', 'pending', 'not shipped', 'processing'], true) || $ship === '') {
            if (Schema::hasColumn('orders', 'shipping_status')) {
                $sets[] = 'shipping_status = ?';
                $params[] = 'delivered';
                $shipFixed++;
            }
        }

        if ($sets === []) {
            continue;
        }
        $params[] = $r->id;
        $params[] = $storeId;
        DB::update(
            'UPDATE orders SET ' . implode(', ', $sets) . ' WHERE id = ? AND store_id = ?',
            $params
        );
    }
    echo "store={$storeId} pay_fixed={$payFixed} ship_fixed={$shipFixed}\n";
}

echo "DONE\n";
