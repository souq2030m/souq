<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $path = base_path('../../public/api/theme_packs.php');
        if (is_file($path)) {
            require_once $path;
            souq_tp_ensure_tables(DB::connection()->getPdo());
            require_once dirname($path) . '/theme_pack_auto.php';
            souq_tp_auto_settings(DB::connection()->getPdo());
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('store_theme_packs');
        Schema::dropIfExists('theme_packs');
        Schema::dropIfExists('theme_pack_settings');
    }
};
