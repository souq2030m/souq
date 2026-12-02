<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * TikTok Login Kit OAuth fields on existing social_accounts (store_id isolated).
 * Additive only — Meta/IG/Snap columns untouched.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('social_accounts')) {
            return;
        }

        Schema::table('social_accounts', function (Blueprint $table) {
            if (! Schema::hasColumn('social_accounts', 'handle')) {
                $table->string('handle', 191)->nullable()->after('account_name');
            }
            if (! Schema::hasColumn('social_accounts', 'followers_count')) {
                $table->string('followers_count', 32)->nullable()->after('handle');
            }
            if (! Schema::hasColumn('social_accounts', 'refresh_token')) {
                $table->text('refresh_token')->nullable()->after('access_token');
            }
            if (! Schema::hasColumn('social_accounts', 'refresh_expires_at')) {
                $table->timestamp('refresh_expires_at')->nullable()->after('token_expires_at');
            }
            if (! Schema::hasColumn('social_accounts', 'platform_user_id')) {
                $table->string('platform_user_id', 128)->nullable()->after('ig_user_id');
            }
            if (! Schema::hasColumn('social_accounts', 'avatar_url')) {
                $table->string('avatar_url', 1024)->nullable()->after('platform_user_id');
            }
            if (! Schema::hasColumn('social_accounts', 'granted_scopes')) {
                $table->string('granted_scopes', 500)->nullable()->after('avatar_url');
            }
            if (! Schema::hasColumn('social_accounts', 'connection_status')) {
                $table->string('connection_status', 48)->nullable()->after('is_connected');
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('social_accounts')) {
            return;
        }

        Schema::table('social_accounts', function (Blueprint $table) {
            $cols = [];
            foreach (['refresh_token', 'refresh_expires_at', 'platform_user_id', 'avatar_url', 'granted_scopes', 'connection_status'] as $col) {
                if (Schema::hasColumn('social_accounts', $col)) {
                    $cols[] = $col;
                }
            }
            if ($cols !== []) {
                $table->dropColumn($cols);
            }
        });
    }
};
