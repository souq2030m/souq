<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Master-only gate: when false, store admin Appearance stays Holst/platform defaults
 * (colors, fonts, round borders, chrome). Master must enable per store to allow changes.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('stores')) {
            return;
        }
        if (! Schema::hasColumn('stores', 'appearance_customize')) {
            Schema::table('stores', function (Blueprint $table) {
                $table->boolean('appearance_customize')->default(false)->after('master_granted_pro');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('stores') && Schema::hasColumn('stores', 'appearance_customize')) {
            Schema::table('stores', function (Blueprint $table) {
                $table->dropColumn('appearance_customize');
            });
        }
    }
};
