<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('store_users')) {
            Schema::table('store_users', function (Blueprint $table) {
                if (! Schema::hasColumn('store_users', 'permissions')) {
                    $table->json('permissions')->nullable();
                }
                if (! Schema::hasColumn('store_users', 'approved_at')) {
                    $table->timestamp('approved_at')->nullable();
                }
                if (! Schema::hasColumn('store_users', 'approved_by')) {
                    $table->string('approved_by', 190)->nullable();
                }
            });
        }

        if (! Schema::hasTable('store_role_permissions')) {
            Schema::create('store_role_permissions', function (Blueprint $table) {
                $table->string('id', 64)->primary();
                $table->string('store_id', 64)->index();
                $table->string('role', 64);
                $table->json('permissions');
                $table->timestamps();
                $table->unique(['store_id', 'role']);
            });
        }

        if (! Schema::hasTable('store_team_activity')) {
            Schema::create('store_team_activity', function (Blueprint $table) {
                $table->string('id', 64)->primary();
                $table->string('store_id', 64)->index();
                $table->string('user_id', 64)->nullable()->index();
                $table->string('email', 190)->nullable();
                $table->string('name', 120)->nullable();
                $table->string('event', 64)->index();
                $table->string('ip', 64)->nullable();
                $table->string('device', 190)->nullable();
                $table->string('location', 190)->nullable();
                $table->text('user_agent')->nullable();
                $table->json('meta')->nullable();
                $table->timestamps();
                $table->index(['store_id', 'created_at']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('store_team_activity');
        Schema::dropIfExists('store_role_permissions');
        if (Schema::hasTable('store_users')) {
            Schema::table('store_users', function (Blueprint $table) {
                foreach (['permissions', 'approved_at', 'approved_by'] as $col) {
                    if (Schema::hasColumn('store_users', $col)) {
                        $table->dropColumn($col);
                    }
                }
            });
        }
    }
};
