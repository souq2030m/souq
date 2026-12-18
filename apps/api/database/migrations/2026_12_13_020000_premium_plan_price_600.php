<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Premium monthly catalog price: 500 → 600 SAR.
 * Only lifts the legacy 500 row so a later Master custom price is left alone.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('plans') || ! Schema::hasColumn('plans', 'price_sar')) {
            return;
        }

        DB::table('plans')
            ->where('code', 'premium')
            ->where('price_sar', 500)
            ->update([
                'price_sar' => 600,
                'updated_at' => now(),
            ]);
    }

    public function down(): void
    {
        if (! Schema::hasTable('plans') || ! Schema::hasColumn('plans', 'price_sar')) {
            return;
        }

        DB::table('plans')
            ->where('code', 'premium')
            ->where('price_sar', 600)
            ->update([
                'price_sar' => 500,
                'updated_at' => now(),
            ]);
    }
};
