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
                if (! Schema::hasColumn('bundle_social_org', 'enabled')) {
                    $table->boolean('enabled')->default(true);
                }
                if (! Schema::hasColumn('bundle_social_org', 'environment')) {
                    $table->string('environment', 16)->default('live');
                }
                if (! Schema::hasColumn('bundle_social_org', 'webhook_url')) {
                    $table->string('webhook_url', 500)->nullable();
                }
                if (! Schema::hasColumn('bundle_social_org', 'webhook_secret')) {
                    $table->text('webhook_secret')->nullable();
                }
                if (! Schema::hasColumn('bundle_social_org', 'provider_plan')) {
                    $table->string('provider_plan', 24)->nullable();
                }
                if (! Schema::hasColumn('bundle_social_org', 'subscription_status')) {
                    $table->string('subscription_status', 32)->nullable();
                }
                if (! Schema::hasColumn('bundle_social_org', 'trial_starts_at')) {
                    $table->timestamp('trial_starts_at')->nullable();
                }
                if (! Schema::hasColumn('bundle_social_org', 'trial_ends_at')) {
                    $table->timestamp('trial_ends_at')->nullable();
                }
                if (! Schema::hasColumn('bundle_social_org', 'last_success_at')) {
                    $table->timestamp('last_success_at')->nullable();
                }
                if (! Schema::hasColumn('bundle_social_org', 'last_fail_at')) {
                    $table->timestamp('last_fail_at')->nullable();
                }
                if (! Schema::hasColumn('bundle_social_org', 'last_http_status')) {
                    $table->unsignedSmallInteger('last_http_status')->nullable();
                }
                if (! Schema::hasColumn('bundle_social_org', 'last_latency_ms')) {
                    $table->unsignedInteger('last_latency_ms')->nullable();
                }
            });
        }

        if (! Schema::hasTable('bundle_social_api_logs')) {
            Schema::create('bundle_social_api_logs', function (Blueprint $table) {
                $table->string('id', 64)->primary();
                $table->string('action', 48);
                $table->boolean('ok')->default(false);
                $table->unsignedSmallInteger('http_status')->nullable();
                $table->unsignedInteger('latency_ms')->nullable();
                $table->string('error', 500)->nullable();
                $table->timestamp('created_at')->nullable();
                $table->index(['created_at']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('bundle_social_api_logs');
    }
};
