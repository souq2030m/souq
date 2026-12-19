<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('store_portal_sessions')) {
            return;
        }
        Schema::create('store_portal_sessions', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('token_hash', 64)->unique();
            $table->string('store_id', 64)->index();
            $table->string('user_id', 64)->nullable()->index();
            $table->string('email', 190)->index();
            $table->string('role', 64);
            $table->timestamp('revoked_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('store_portal_sessions');
    }
};
