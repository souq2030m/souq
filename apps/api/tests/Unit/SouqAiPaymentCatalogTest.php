<?php

namespace Tests\Unit;

use App\Support\AiApiPackageCatalog;
use App\Support\SouqAiModules;
use App\Support\StoreAiSuiteAccess;
use Tests\TestCase;

class SouqAiPaymentCatalogTest extends TestCase
{
    public function test_suite_levels_and_addons_are_price_first(): void
    {
        // Master Basic / Pro / Ultra limited offers (DB optional — catalog falls back)
        $packages = AiApiPackageCatalog::defaults();
        $this->assertCount(3, $packages);
        $this->assertSame('ai_basic', $packages[0]['id']);
        $this->assertSame('ai_pro', $packages[1]['id']);
        $this->assertSame('ai_ultra', $packages[2]['id']);

        // Offer sell prices
        $this->assertSame(50, (int) $packages[0]['price_sar']);
        $this->assertSame(120, (int) $packages[1]['price_sar']);
        $this->assertSame(200, (int) $packages[2]['price_sar']);

        // List / strike prices
        $this->assertSame(70, (int) $packages[0]['list_price_sar']);
        $this->assertSame(150, (int) $packages[1]['list_price_sar']);
        $this->assertSame(250, (int) $packages[2]['list_price_sar']);

        $this->assertSame(50.0, AiApiPackageCatalog::effectivePriceSar($packages[0]));
        $this->assertSame(120.0, AiApiPackageCatalog::effectivePriceSar($packages[1]));
        $this->assertSame(200.0, AiApiPackageCatalog::effectivePriceSar($packages[2]));

        $this->assertSame(230, (int) $packages[0]['image_quota']);
        $this->assertSame(3000, (int) $packages[0]['chat_messages']);
        $this->assertSame(0, (int) ($packages[0]['video_quota'] ?? 0));
        $this->assertSame(0, (int) ($packages[0]['calling_minutes'] ?? 0));
        $this->assertFalse((bool) ($packages[0]['feat_video'] ?? true));
        $this->assertFalse((bool) ($packages[0]['feat_voice'] ?? true));
        $this->assertTrue((bool) ($packages[0]['feat_video_coming_soon'] ?? false));
        $this->assertTrue((bool) ($packages[0]['feat_voice_coming_soon'] ?? false));
        $this->assertTrue((bool) ($packages[0]['feat_fix_assistant'] ?? false));
        $this->assertTrue((bool) ($packages[0]['feat_chat'] ?? false));
        $this->assertTrue((bool) ($packages[0]['feat_images'] ?? false));

        $this->assertSame(920, (int) $packages[2]['image_quota']);
        $this->assertSame(0, (int) ($packages[2]['video_quota'] ?? 0));
        $this->assertFalse((bool) ($packages[2]['feat_voice'] ?? true));

        $this->assertSame('ai_basic', StoreAiSuiteAccess::resolvePackageById('ai_starter')['id'] ?? null);
        $this->assertSame('ai_ultra', StoreAiSuiteAccess::resolvePackageById('ai_enterprise')['id'] ?? null);
        $this->assertSame('ai_pro', StoreAiSuiteAccess::resolvePackageById('ai_medium')['id'] ?? null);

        $credits = StoreAiSuiteAccess::resolvePackageById('addon-ai-credits-pack');
        $this->assertNotNull($credits);
        $this->assertTrue((bool) ($credits['is_topup'] ?? false));
        $this->assertSame(50, (int) ($credits['image_quota'] ?? 0));

        $this->assertGreaterThanOrEqual(10, count(SouqAiModules::catalog()));
    }
}
