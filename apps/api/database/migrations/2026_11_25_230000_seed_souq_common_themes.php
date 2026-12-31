<?php

use App\Support\DefaultTheme;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        DefaultTheme::ensureCatalogRow();
    }

    public function down(): void
    {
        // Keep catalog rows — do not delete themes that may be assigned to stores
    }
};
