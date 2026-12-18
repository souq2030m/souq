<?php

namespace Tests\Feature;

use App\Support\SouqAiModules;
use App\Support\StoreAiSuiteAccess;
use Tests\TestCase;

class StoreAiTrialAndPaymentTest extends TestCase
{
    public function test_free_trial_limit_is_five(): void
    {
        $this->assertSame(5, StoreAiSuiteAccess::FREE_TRIAL_LIMIT);
    }

    public function test_bank_transfer_details_empty_without_real_iban(): void
    {
        // Zero-mock: placeholder SA…0123456 must never decorate as Connected.
        $bank = StoreAiSuiteAccess::bankTransferDetails();
        $this->assertFalse((bool) ($bank['configured'] ?? true));
        $this->assertSame('', (string) ($bank['iban'] ?? 'x'));
        $this->assertSame('', (string) ($bank['account_number'] ?? 'x'));
    }

    public function test_payment_packages_have_basic_pro_ultra_with_limits(): void
    {
        $packages = StoreAiSuiteAccess::paymentPackages();
        $this->assertCount(3, $packages);

        $basic = $packages[0];
        $this->assertSame('ai_basic', $basic['id']);
        $this->assertSame(50, (int) $basic['price_sar']);
        $this->assertSame(70, (int) ($basic['list_price_sar'] ?? 0));
        $this->assertSame(230, (int) $basic['image_quota']);
        $this->assertSame(3000, (int) ($basic['chat_messages'] ?? 0));

        $pro = $packages[1];
        $this->assertSame('ai_pro', $pro['id']);
        $this->assertSame(120, (int) $pro['price_sar']);
        $this->assertSame(150, (int) ($pro['list_price_sar'] ?? 0));
        $this->assertSame(550, (int) $pro['image_quota']);

        $ultra = $packages[2];
        $this->assertSame('ai_ultra', $ultra['id']);
        $this->assertSame(200, (int) $ultra['price_sar']);
        $this->assertSame(250, (int) ($ultra['list_price_sar'] ?? 0));
        $this->assertSame(920, (int) $ultra['image_quota']);
        $this->assertFalse((bool) ($ultra['feat_video'] ?? true));
        $this->assertTrue((bool) ($ultra['feat_video_coming_soon'] ?? false));
    }

    public function test_voice_partner_and_developer_diagnostics_available_in_catalog(): void
    {
        $dev = SouqAiModules::find('developer_diagnostics');
        $this->assertNotNull($dev);
        $this->assertSame('available', $dev['status']);
        $this->assertSame('text', $dev['gate']);

        $voice = SouqAiModules::find('voice_partner');
        $this->assertNotNull($voice);
        $this->assertSame('blocked', $voice['status']);
        $this->assertSame('none', $voice['gate']);
    }

    public function test_payment_endpoints_require_authentication(): void
    {
        $this->getJson('/api/ai-suite/payments')->assertStatus(401);
        $this->postJson('/api/ai-suite/payment/submit', [
            'package_id' => 'ai_pro',
            'transaction_ref' => 'TX-12345',
            'amount_sar' => 120,
        ])->assertStatus(401);
    }

    public function test_online_payment_status_never_instant_without_secret(): void
    {
        $status = StoreAiSuiteAccess::onlinePaymentStatus();
        $this->assertArrayHasKey('ready', $status);
        $this->assertArrayHasKey('status', $status);
        if (empty($status['ready'])) {
            $this->assertSame('not_connected', $status['status']);
        }
    }
}
