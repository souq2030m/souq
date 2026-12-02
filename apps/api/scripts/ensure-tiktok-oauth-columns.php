<?php

/**
 * Hostinger one-shot: add TikTok OAuth columns to social_accounts if missing.
 * Usage: php scripts/ensure-tiktok-oauth-columns.php
 */
require __DIR__.'/../vendor/autoload.php';
$app = require __DIR__.'/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

if (! Schema::hasTable('social_accounts')) {
    echo "FAIL: social_accounts missing\n";
    exit(1);
}

Schema::table('social_accounts', function (Blueprint $table) {
    if (! Schema::hasColumn('social_accounts', 'handle')) {
        $table->string('handle', 191)->nullable();
    }
    if (! Schema::hasColumn('social_accounts', 'followers_count')) {
        $table->string('followers_count', 32)->nullable();
    }
    if (! Schema::hasColumn('social_accounts', 'refresh_token')) {
        $table->text('refresh_token')->nullable();
    }
    if (! Schema::hasColumn('social_accounts', 'refresh_expires_at')) {
        $table->timestamp('refresh_expires_at')->nullable();
    }
    if (! Schema::hasColumn('social_accounts', 'platform_user_id')) {
        $table->string('platform_user_id', 128)->nullable();
    }
    if (! Schema::hasColumn('social_accounts', 'avatar_url')) {
        $table->string('avatar_url', 1024)->nullable();
    }
    if (! Schema::hasColumn('social_accounts', 'granted_scopes')) {
        $table->string('granted_scopes', 500)->nullable();
    }
    if (! Schema::hasColumn('social_accounts', 'connection_status')) {
        $table->string('connection_status', 48)->nullable();
    }
});

echo "OK: social_accounts TikTok OAuth columns ensured\n";
