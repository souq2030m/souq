<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('bundle_social_org')) {
            Schema::table('bundle_social_org', function (Blueprint $table) {
                if (! Schema::hasColumn('bundle_social_org', 'free_enabled')) {
                    $table->boolean('free_enabled')->default(true);
                }
                if (! Schema::hasColumn('bundle_social_org', 'trial_enabled')) {
                    $table->boolean('trial_enabled')->default(false);
                }
                if (! Schema::hasColumn('bundle_social_org', 'trial_duration_days')) {
                    $table->unsignedTinyInteger('trial_duration_days')->default(14);
                }
                if (! Schema::hasColumn('bundle_social_org', 'merchant_price_sar')) {
                    $table->decimal('merchant_price_sar', 10, 2)->nullable();
                }
                if (! Schema::hasColumn('bundle_social_org', 'provider_cost_usd')) {
                    $table->decimal('provider_cost_usd', 8, 2)->nullable();
                }
                if (! Schema::hasColumn('bundle_social_org', 'billing_interval')) {
                    $table->string('billing_interval', 16)->nullable();
                }
                if (! Schema::hasColumn('bundle_social_org', 'period_starts_at')) {
                    $table->timestamp('period_starts_at')->nullable();
                }
                if (! Schema::hasColumn('bundle_social_org', 'period_ends_at')) {
                    $table->timestamp('period_ends_at')->nullable();
                }
                if (! Schema::hasColumn('bundle_social_org', 'cancel_at_period_end')) {
                    $table->boolean('cancel_at_period_end')->default(false);
                }
                if (! Schema::hasColumn('bundle_social_org', 'max_monthly_posts')) {
                    $table->unsignedInteger('max_monthly_posts')->nullable();
                }
                if (! Schema::hasColumn('bundle_social_org', 'max_monthly_comments')) {
                    $table->unsignedInteger('max_monthly_comments')->nullable();
                }
            });
        }

        if (Schema::hasTable('bundle_social_teams')) {
            Schema::table('bundle_social_teams', function (Blueprint $table) {
                if (! Schema::hasColumn('bundle_social_teams', 'access_status')) {
                    $table->string('access_status', 24)->default('active');
                }
                if (! Schema::hasColumn('bundle_social_teams', 'suspend_reason')) {
                    $table->string('suspend_reason', 255)->nullable();
                }
                if (! Schema::hasColumn('bundle_social_teams', 'commercial_manual')) {
                    $table->string('commercial_manual', 16)->nullable();
                }
                if (! Schema::hasColumn('bundle_social_teams', 'manual_activated_at')) {
                    $table->timestamp('manual_activated_at')->nullable();
                }
            });
        }

        if (Schema::hasTable('bundle_social_payments') && ! Schema::hasColumn('bundle_social_payments', 'amount_sar')) {
            Schema::table('bundle_social_payments', function (Blueprint $table) {
                $table->decimal('amount_sar', 10, 2)->nullable();
            });
        }
    }

    public function down(): void
    {
        // Additive billing columns stay; dropping them would lose Master price records.
    }
};
