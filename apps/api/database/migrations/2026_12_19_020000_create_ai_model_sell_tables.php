<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('ai_model_sell')) {
            Schema::create('ai_model_sell', function (Blueprint $table) {
                $table->string('id', 80)->primary();
                $table->string('model_id', 80)->unique();
                $table->string('provider_id', 64);
                $table->string('provider', 24);
                $table->string('name_en', 120);
                $table->string('name_ar', 120);
                $table->string('tier', 24)->default('standard');
                $table->string('modality', 16)->default('image');
                $table->boolean('supports_image_generation')->default(false);
                $table->boolean('is_free')->default(false);
                $table->boolean('is_enabled')->default(true);
                $table->decimal('sell_price_sar', 10, 2)->nullable();
                $table->unsignedInteger('priority')->default(1);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('ai_model_store_unlocks')) {
            Schema::create('ai_model_store_unlocks', function (Blueprint $table) {
                $table->string('id', 64)->primary();
                $table->string('store_id', 64);
                $table->string('model_id', 80);
                $table->string('payment_id', 64)->nullable();
                $table->string('status', 24)->default('approved');
                $table->timestamps();
                $table->unique(['store_id', 'model_id']);
                $table->index(['store_id', 'status']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('ai_model_store_unlocks');
        Schema::dropIfExists('ai_model_sell');
    }
};
