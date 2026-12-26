<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('whatsapp_protection_policies')) {
            Schema::create('whatsapp_protection_policies', function (Blueprint $table) {
                $table->string('store_id', 64)->primary(); // '*' = platform-wide configurable defaults
                $table->unsignedInteger('hourly_link_limit')->default(30);
                $table->unsignedInteger('daily_link_limit')->default(100);
                $table->unsignedInteger('daily_prep_limit')->default(150);
                $table->unsignedInteger('burst_window_minutes')->default(5);
                $table->unsignedInteger('burst_threshold')->default(15);
                $table->unsignedInteger('duplicate_recipient_window_minutes')->default(30);
                $table->unsignedInteger('duplicate_recipient_threshold')->default(5);
                $table->boolean('auto_suspend_enabled')->default(true);
                $table->string('updated_by_user_id', 64)->nullable();
                $table->timestamps();
            });

            DB::table('whatsapp_protection_policies')->insert([
                'store_id' => '*',
                'hourly_link_limit' => 30,
                'daily_link_limit' => 100,
                'daily_prep_limit' => 150,
                'burst_window_minutes' => 5,
                'burst_threshold' => 15,
                'duplicate_recipient_window_minutes' => 30,
                'duplicate_recipient_threshold' => 5,
                'auto_suspend_enabled' => true,
                'updated_by_user_id' => null,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        if (! Schema::hasTable('whatsapp_store_service_states')) {
            Schema::create('whatsapp_store_service_states', function (Blueprint $table) {
                $table->string('store_id', 64)->primary();
                $table->string('status', 24)->default('active')->index(); // active | suspended
                $table->timestamp('suspended_at')->nullable();
                $table->string('suspension_code', 64)->nullable()->index();
                $table->text('suspension_reason')->nullable();
                $table->string('suspended_by', 64)->nullable(); // system_auto | admin user id
                $table->json('usage_snapshot')->nullable();
                $table->timestamp('reactivated_at')->nullable();
                $table->string('reactivated_by', 64)->nullable();
                $table->text('reactivation_note')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('whatsapp_usage_events')) {
            Schema::create('whatsapp_usage_events', function (Blueprint $table) {
                $table->string('id', 64)->primary();
                $table->string('store_id', 64)->index();
                $table->string('event_type', 32)->index(); // link_open | message_prepare | blocked_attempt
                $table->string('channel_mode', 32)->default('wa_me_direct');
                $table->string('recipient_phone', 64)->nullable()->index();
                $table->string('source_screen', 64)->nullable();
                $table->boolean('triggered_warning')->default(false);
                $table->string('warning_reason', 191)->nullable();
                $table->string('actor_user_id', 64)->nullable();
                $table->json('metadata')->nullable();
                $table->timestamp('created_at')->useCurrent()->index();

                $table->index(['store_id', 'event_type', 'created_at'], 'wa_ue_store_type_created_idx');
                $table->index(['store_id', 'recipient_phone', 'created_at'], 'wa_ue_store_phone_created_idx');
            });
        }

        if (! Schema::hasTable('whatsapp_support_requests')) {
            Schema::create('whatsapp_support_requests', function (Blueprint $table) {
                $table->string('id', 64)->primary();
                $table->string('store_id', 64)->index();
                $table->string('store_name', 191)->default('');
                $table->string('merchant_user_id', 64)->nullable();
                $table->string('merchant_email', 191)->nullable();
                $table->text('merchant_note')->nullable();
                $table->string('suspension_code', 64)->nullable();
                $table->text('suspension_reason')->nullable();
                $table->timestamp('suspended_at')->nullable();
                $table->json('usage_stats')->nullable();
                $table->string('status', 32)->default('open')->index(); // open | in_review | resolved | rejected
                $table->timestamp('admin_notified_at')->nullable();
                $table->string('resolved_by_admin_id', 64)->nullable();
                $table->timestamp('resolved_at')->nullable();
                $table->text('admin_resolution_note')->nullable();
                $table->timestamps();

                $table->index(['store_id', 'created_at'], 'wa_sr_store_created_idx');
            });
        }

        if (! Schema::hasTable('whatsapp_protection_audit_logs')) {
            Schema::create('whatsapp_protection_audit_logs', function (Blueprint $table) {
                $table->string('id', 64)->primary();
                $table->string('store_id', 64)->nullable()->index();
                $table->string('action', 64)->index();
                $table->string('actor_type', 24)->default('system'); // system | master_admin | merchant
                $table->string('actor_id', 64)->nullable();
                $table->string('actor_email', 191)->nullable();
                $table->text('reason')->nullable();
                $table->json('before_state')->nullable();
                $table->json('after_state')->nullable();
                $table->string('ip_address', 64)->nullable();
                $table->timestamp('created_at')->useCurrent()->index();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('whatsapp_protection_audit_logs');
        Schema::dropIfExists('whatsapp_support_requests');
        Schema::dropIfExists('whatsapp_usage_events');
        Schema::dropIfExists('whatsapp_store_service_states');
        Schema::dropIfExists('whatsapp_protection_policies');
    }
};
