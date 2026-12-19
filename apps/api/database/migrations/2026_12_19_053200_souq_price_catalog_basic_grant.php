<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('souq_addon_prices')) {
            Schema::create('souq_addon_prices', function (Blueprint $table) {
                $table->string('id', 64)->primary();
                $table->decimal('price_sar', 10, 2);
                $table->timestamps();
            });
        }
        if (! Schema::hasTable('openai_sell_settings')) {
            Schema::create('openai_sell_settings', function (Blueprint $table) {
                $table->string('id', 32)->primary();
                $table->decimal('margin_pct', 8, 2)->nullable();
                $table->decimal('usd_to_sar', 10, 4)->nullable();
                $table->timestamps();
            });
        }
        if (Schema::hasTable('store_ai_trial_usages') && ! Schema::hasColumn('store_ai_trial_usages', 'basic_granted_at')) {
            Schema::table('store_ai_trial_usages', function (Blueprint $table) {
                $table->dateTime('basic_granted_at')->nullable();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('souq_addon_prices');
        Schema::dropIfExists('openai_sell_settings');
        if (Schema::hasTable('store_ai_trial_usages') && Schema::hasColumn('store_ai_trial_usages', 'basic_granted_at')) {
            Schema::table('store_ai_trial_usages', function (Blueprint $table) {
                $table->dropColumn('basic_granted_at');
            });
        }
    }
};
