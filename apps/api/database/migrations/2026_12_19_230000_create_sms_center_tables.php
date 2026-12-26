<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $opsPath = base_path('../../public/api/sms_center_ops.php');
        if (is_file($opsPath)) {
            require_once $opsPath;
            if (function_exists('souq_sms_ensure_tables')) {
                souq_sms_ensure_tables(DB::connection()->getPdo());
            }
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('sms_center_customer_prefs');
        Schema::dropIfExists('sms_center_opt_outs');
        Schema::dropIfExists('sms_center_messages');
        Schema::dropIfExists('sms_center_campaigns');
        Schema::dropIfExists('sms_center_wallet_transactions');
        Schema::dropIfExists('sms_center_wallets');
        Schema::dropIfExists('sms_center_templates');
        Schema::dropIfExists('sms_center_order_rules');
        Schema::dropIfExists('sms_center_settings');
    }
};
