<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('store_users')) {
            return;
        }
        Schema::table('store_users', function (Blueprint $table) {
            if (! Schema::hasColumn('store_users', 'status')) {
                $table->string('status', 32)->default('active')->after('role');
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('store_users') || ! Schema::hasColumn('store_users', 'status')) {
            return;
        }
        Schema::table('store_users', function (Blueprint $table) {
            $table->dropColumn('status');
        });
    }
};
