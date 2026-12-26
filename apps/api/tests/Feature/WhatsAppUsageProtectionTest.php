<?php

namespace Tests\Feature;

use App\Models\Store;
use App\Models\User;
use App\Services\WhatsApp\WhatsAppUsageProtectionService;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Souq Point — WhatsApp Usage Protection & Service Control Tests.
 *
 * Verifies:
 * 1. Official https://wa.me/ link generation with AR/EN URL encoding & phone validation.
 * 2. Per-store isolated usage monitoring (Store A vs Store B).
 * 3. Admin-configurable usage thresholds (never hardcoded).
 * 4. Automatic per-store suspension on exceeding link limit or suspicious burst/duplicate threshold.
 * 5. Exact Suspension Notice + prevention of new WhatsApp link generation while suspended.
 * 6. Zero impact on other stores or platform when one store is suspended.
 * 7. No automatic reactivation without authorized Master Admin action.
 * 8. Merchant technical support request includes store ID, suspension reason, usage stats, and suspension date.
 * 9. Master Admin controls (view suspended stores, adjust limits, manual suspend, reactivate, audit log) + RBAC.
 */
class WhatsAppUsageProtectionTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        // Isolated in-memory schema for independent testing (does not touch unrelated migrations)
        foreach ([
            'whatsapp_protection_audit_logs',
            'whatsapp_support_requests',
            'whatsapp_usage_events',
            'whatsapp_store_service_states',
            'whatsapp_protection_policies',
            'store_users',
            'stores',
            'users',
        ] as $table) {
            Schema::dropIfExists($table);
        }

        Schema::create('users', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('name');
            $table->string('email')->unique();
            $table->string('password');
            $table->string('role', 32)->default('store_admin');
            $table->timestamps();
        });

        Schema::create('stores', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('name');
            $table->string('name_ar')->nullable();
            $table->string('slug')->unique();
            $table->string('status', 32)->default('active');
            $table->string('plan', 32)->default('pro');
            $table->string('currency', 8)->default('SAR');
            $table->string('hosting_mode', 32)->default('shared');
            $table->string('db_isolation', 32)->default('shared_store_id');
            $table->timestamps();
        });

        Schema::create('store_users', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('store_id', 64);
            $table->string('user_id', 64);
            $table->string('role', 32)->default('owner');
            $table->timestamps();
        });

        // Execute our WhatsApp Usage Protection migration directly
        $migration = require database_path('migrations/2026_12_19_220000_create_whatsapp_usage_protection_tables.php');
        $migration->up();
    }

    public function test_unauthenticated_protection_endpoints_return_401(): void
    {
        $this->getJson('/api/whatsapp/protection/status')->assertStatus(401);
        $this->postJson('/api/whatsapp/protection/prepare-link', [
            'phone_number' => '+966501234567',
            'message_content' => 'Hello',
        ])->assertStatus(401);
        $this->getJson('/api/master/whatsapp/protection/overview')->assertStatus(401);
    }

    public function test_non_master_merchant_cannot_access_master_protection_controls(): void
    {
        $this->seedStore('store-a');
        Sanctum::actingAs($this->memberOf('store-a'));

        $this->getJson('/api/master/whatsapp/protection/overview')->assertStatus(403);
        $this->postJson('/api/master/whatsapp/protection/stores/store-a/reactivate', [
            'note' => 'Self reactivate attempt',
        ])->assertStatus(403);
        $this->putJson('/api/master/whatsapp/protection/global-policy', [
            'hourly_link_limit' => 999,
            'daily_link_limit' => 999,
            'daily_prep_limit' => 999,
            'burst_window_minutes' => 5,
            'burst_threshold' => 999,
            'duplicate_recipient_window_minutes' => 30,
            'duplicate_recipient_threshold' => 999,
        ])->assertStatus(403);
    }

    public function test_validates_phone_and_generates_encoded_wa_me_links_for_arabic_and_english(): void
    {
        $this->seedStore('store-a');
        Sanctum::actingAs($this->memberOf('store-a'));

        // Invalid phone rejected with 422
        $this->withHeader('X-Store-Id', 'store-a')
            ->postJson('/api/whatsapp/protection/prepare-link', [
                'phone_number' => '123',
                'message_content' => 'Hello',
            ])
            ->assertStatus(422)
            ->assertJsonPath('code', 'INVALID_PHONE_NUMBER');

        // Valid Saudi local 05 number + Arabic & English text properly URL-encoded on https://wa.me/
        $res = $this->withHeader('X-Store-Id', 'store-a')
            ->postJson('/api/whatsapp/protection/prepare-link', [
                'phone_number' => '0501234567',
                'message_content' => 'مرحباً Ahmed — Order #1045',
            ])
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('manual_send_required', true)
            ->assertJsonPath('data.usage.daily_link_opens', 1);

        $url = (string) $res->json('direct_url');
        $this->assertStringStartsWith('https://wa.me/966501234567?text=', $url);
        $this->assertStringContainsString(rawurlencode('مرحباً Ahmed — Order #1045'), $url);
    }

    public function test_configurable_limits_trigger_store_only_auto_suspension_and_block_new_links(): void
    {
        $this->seedStore('store-a');
        $this->seedStore('store-b');
        $master = $this->masterUser();
        $merchantA = $this->memberOf('store-a');
        $merchantB = $this->memberOf('store-b');

        // 1. Master Admin configures custom low threshold for store-a (proves thresholds are configurable, not hardcoded)
        Sanctum::actingAs($master);
        $this->putJson('/api/master/whatsapp/protection/stores/store-a/limits', [
            'hourly_link_limit' => 2,
            'daily_link_limit' => 2,
            'daily_prep_limit' => 10,
            'burst_window_minutes' => 5,
            'burst_threshold' => 10,
            'duplicate_recipient_window_minutes' => 30,
            'duplicate_recipient_threshold' => 10,
            'auto_suspend_enabled' => true,
            'reason' => 'Test configurable threshold for store-a',
        ])->assertOk()->assertJsonPath('data.daily_link_limit', 2);

        // 2. Store A uses 2 links (within configured limit of 2)
        Sanctum::actingAs($merchantA);
        $this->withHeader('X-Store-Id', 'store-a')
            ->postJson('/api/whatsapp/protection/prepare-link', [
                'phone_number' => '+966501111111',
                'message_content' => 'Message 1',
            ])->assertOk();

        $this->withHeader('X-Store-Id', 'store-a')
            ->postJson('/api/whatsapp/protection/prepare-link', [
                'phone_number' => '+966502222222',
                'message_content' => 'Message 2',
            ])->assertOk();

        // 3. 3rd attempt exceeds configured limit -> automatic suspension of store-a ONLY
        $this->withHeader('X-Store-Id', 'store-a')
            ->postJson('/api/whatsapp/protection/prepare-link', [
                'phone_number' => '+966503333333',
                'message_content' => 'Message 3 should trigger auto-suspend',
            ])
            ->assertStatus(403)
            ->assertJsonPath('code', 'WHATSAPP_SERVICE_SUSPENDED')
            ->assertJsonPath('just_suspended', true)
            ->assertJsonPath('notice.title', WhatsAppUsageProtectionService::NOTICE_TITLE_EN)
            ->assertJsonPath('notice.message', WhatsAppUsageProtectionService::NOTICE_BODY_EN)
            ->assertJsonPath('data.is_suspended', true);

        // 4. Subsequent attempt remains suspended (NEVER auto-reactivates)
        $this->withHeader('X-Store-Id', 'store-a')
            ->postJson('/api/whatsapp/protection/prepare-link', [
                'phone_number' => '+966504444444',
                'message_content' => 'Still blocked',
            ])
            ->assertStatus(403)
            ->assertJsonPath('code', 'WHATSAPP_SERVICE_SUSPENDED')
            ->assertJsonPath('just_suspended', false);

        // 5. Store B MUST remain completely unaffected (multi-store isolation)
        Sanctum::actingAs($merchantB);
        $this->withHeader('X-Store-Id', 'store-b')
            ->getJson('/api/whatsapp/protection/status')
            ->assertOk()
            ->assertJsonPath('data.is_suspended', false)
            ->assertJsonPath('data.usage.daily_link_opens', 0);

        $this->withHeader('X-Store-Id', 'store-b')
            ->postJson('/api/whatsapp/protection/prepare-link', [
                'phone_number' => '+966505555555',
                'message_content' => 'Store B works normally',
            ])
            ->assertOk()
            ->assertJsonPath('success', true);
    }

    public function test_suspicious_repeated_recipient_threshold_triggers_auto_suspension(): void
    {
        $this->seedStore('store-spam');
        $master = $this->masterUser();
        $merchant = $this->memberOf('store-spam');

        Sanctum::actingAs($master);
        $this->putJson('/api/master/whatsapp/protection/stores/store-spam/limits', [
            'hourly_link_limit' => 50,
            'daily_link_limit' => 100,
            'daily_prep_limit' => 100,
            'burst_window_minutes' => 5,
            'burst_threshold' => 50,
            'duplicate_recipient_window_minutes' => 30,
            'duplicate_recipient_threshold' => 2,
            'auto_suspend_enabled' => true,
        ])->assertOk();

        Sanctum::actingAs($merchant);
        for ($i = 1; $i <= 2; $i++) {
            $this->withHeader('X-Store-Id', 'store-spam')
                ->postJson('/api/whatsapp/protection/prepare-link', [
                    'phone_number' => '+966559998888',
                    'message_content' => "Repeated #{$i}",
                ])->assertOk();
        }

        // 3rd repeated attempt to same recipient triggers suspicious threshold auto-suspension
        $this->withHeader('X-Store-Id', 'store-spam')
            ->postJson('/api/whatsapp/protection/prepare-link', [
                'phone_number' => '+966559998888',
                'message_content' => 'Repeated #3 triggers suspension',
            ])
            ->assertStatus(403)
            ->assertJsonPath('data.suspension_code', 'SUSPICIOUS_REPEATED_RECIPIENT');
    }

    public function test_support_request_and_master_admin_manual_suspend_reactivate_and_audit_log(): void
    {
        $this->seedStore('store-x');
        $master = $this->masterUser();
        $merchant = $this->memberOf('store-x');

        // 1. Master manually suspends store-x
        Sanctum::actingAs($master);
        $this->postJson('/api/master/whatsapp/protection/stores/store-x/suspend', [
            'reason' => 'Suspicious outbound pattern under review',
        ])
            ->assertOk()
            ->assertJsonPath('data.is_suspended', true)
            ->assertJsonPath('data.suspension_reason', 'Suspicious outbound pattern under review');

        // 2. Merchant submits Contact Technical Support request
        Sanctum::actingAs($merchant);
        $ticketRes = $this->withHeader('X-Store-Id', 'store-x')
            ->postJson('/api/whatsapp/protection/support-request', [
                'merchant_note' => 'We were confirming Ramadan campaign orders manually. Please reactivate.',
            ])
            ->assertCreated()
            ->assertJsonPath('data.store_id', 'store-x')
            ->assertJsonPath('data.suspension_reason', 'Suspicious outbound pattern under review')
            ->assertJsonPath('data.status', 'open');

        $this->assertNotEmpty($ticketRes->json('data.suspended_at'));
        $this->assertNotEmpty($ticketRes->json('data.admin_notified_at'));
        $this->assertIsArray($ticketRes->json('data.usage_stats'));

        // 3. Master Admin views suspended store & support request in overview
        Sanctum::actingAs($master);
        $overview = $this->getJson('/api/master/whatsapp/protection/overview?status=suspended')
            ->assertOk()
            ->assertJsonPath('data.summary.suspended_stores', 1)
            ->assertJsonPath('data.summary.open_support_requests', 1);

        $this->assertCount(1, $overview->json('data.stores'));
        $this->assertSame('store-x', $overview->json('data.stores.0.store_id'));

        // 4. Master Admin explicitly reactivates store-x
        $this->postJson('/api/master/whatsapp/protection/stores/store-x/reactivate', [
            'note' => 'Reviewed usage with merchant; authorized reactivation.',
            'resolve_support_requests' => true,
        ])
            ->assertOk()
            ->assertJsonPath('data.is_suspended', false)
            ->assertJsonPath('data.status', 'active');

        // 5. Merchant can generate official wa.me links again
        Sanctum::actingAs($merchant);
        $this->withHeader('X-Store-Id', 'store-x')
            ->postJson('/api/whatsapp/protection/prepare-link', [
                'phone_number' => '+966501234567',
                'message_content' => 'Welcome back!',
            ])
            ->assertOk()
            ->assertJsonPath('success', true);

        // 6. Every administrative action is recorded in audit logs
        Sanctum::actingAs($master);
        $auditRes = $this->getJson('/api/master/whatsapp/protection/audit-logs?store_id=store-x')
            ->assertOk();

        $actions = array_column($auditRes->json('data') ?? [], 'action');
        $this->assertContains('manual_suspended', $actions);
        $this->assertContains('support_request_submitted', $actions);
        $this->assertContains('reactivated', $actions);
    }

    private function seedStore(string $id): Store
    {
        return Store::query()->create([
            'id' => $id,
            'name' => 'Store ' . $id,
            'slug' => $id,
            'status' => 'active',
            'plan' => 'pro',
            'currency' => 'SAR',
            'hosting_mode' => 'shared',
            'db_isolation' => 'shared_store_id',
        ]);
    }

    private function masterUser(): User
    {
        return User::query()->create([
            'id' => 'usr-master-' . uniqid(),
            'name' => 'Master Admin',
            'email' => 'master-' . uniqid() . '@souqpoint.sa',
            'password' => bcrypt('secret'),
            'role' => 'super_admin',
        ]);
    }

    private function memberOf(string $storeId): User
    {
        $user = User::query()->create([
            'id' => 'usr-' . uniqid(),
            'name' => 'Merchant User',
            'email' => 'merchant-' . uniqid() . '@souqpoint.sa',
            'password' => bcrypt('secret'),
            'role' => 'store_admin',
        ]);
        if (Schema::hasTable('store_users')) {
            DB::table('store_users')->insert([
                'id' => 'su-' . uniqid(),
                'store_id' => $storeId,
                'user_id' => $user->id,
                'role' => 'owner',
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        return $user;
    }
}
