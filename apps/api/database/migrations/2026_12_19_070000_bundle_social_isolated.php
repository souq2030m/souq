<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('bundle_social_org')) {
            Schema::create('bundle_social_org', function (Blueprint $table) {
                $table->unsignedTinyInteger('id')->primary();
                $table->text('api_key')->nullable();
                $table->string('plan', 16)->default('free');
                $table->unsignedTinyInteger('free_team_limit')->default(3);
                $table->decimal('paid_price_usd', 8, 2)->default(100);
                $table->string('connection_status', 24)->default('untested');
                $table->string('organization_id', 80)->nullable();
                $table->string('organization_name', 191)->nullable();
                $table->text('last_error')->nullable();
                $table->timestamp('last_tested_at')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('bundle_social_teams')) {
            Schema::create('bundle_social_teams', function (Blueprint $table) {
                $table->string('store_id', 64)->primary();
                $table->string('team_id', 80)->nullable();
                $table->string('slot_type', 16)->default('free');
                $table->string('status', 24)->default('pending');
                $table->text('last_error')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('bundle_social_payments')) {
            Schema::create('bundle_social_payments', function (Blueprint $table) {
                $table->string('id', 64)->primary();
                $table->string('store_id', 64);
                $table->decimal('amount_usd', 8, 2)->default(100);
                $table->string('transaction_ref', 128);
                $table->string('sender_name', 128)->nullable();
                $table->string('payment_method', 64)->nullable();
                $table->string('status', 24)->default('pending');
                $table->text('notes')->nullable();
                $table->string('reviewed_by', 80)->nullable();
                $table->timestamp('reviewed_at')->nullable();
                $table->timestamps();
                $table->index(['store_id', 'status']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('bundle_social_payments');
        Schema::dropIfExists('bundle_social_teams');
        Schema::dropIfExists('bundle_social_org');
    }
};
