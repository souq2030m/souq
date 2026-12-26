<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $opsPath = base_path('../../public/api/email_center_ops.php');
        if (is_file($opsPath)) {
            require_once $opsPath;
            if (function_exists('souq_email_ensure_tables')) {
                souq_email_ensure_tables(DB::connection()->getPdo());
            }
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('email_center_activity_logs');
        Schema::dropIfExists('email_center_customer_prefs');
        Schema::dropIfExists('email_center_suppressions');
        Schema::dropIfExists('email_center_messages');
        Schema::dropIfExists('email_center_campaigns');
        Schema::dropIfExists('email_center_automations');
        Schema::dropIfExists('email_center_templates');
        Schema::dropIfExists('email_center_order_rules');
        Schema::dropIfExists('email_center_settings');
    }
};
