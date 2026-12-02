<?php

namespace Tests\Unit;

use App\Support\ThemeMediaCarryOver;
use PHPUnit\Framework\TestCase;

class ThemeMediaCarryOverTest extends TestCase
{
    public function test_carry_fills_empty_banner_slots_from_old_theme(): void
    {
        $source = [
            'heroBanners' => [
                'banners' => [
                    ['image' => '/images/hadaya_pink_peonies_1791216156090.jpg'],
                ],
            ],
            'banner1Image' => '/images/hadaya_promo_banner_1791216140411.jpg',
        ];
        $target = [
            'hero' => [
                'slides' => [
                    ['desktopImage' => '', 'mobileImage' => '/images/souq-placeholder-hero.svg'],
                ],
            ],
            'banner1Image' => '',
        ];

        // storeId unused when categories table unavailable in plain unit context
        $out = ThemeMediaCarryOver::apply($target, $source, '');

        $this->assertSame('/images/hadaya_pink_peonies_1791216156090.jpg', $out['hero']['slides'][0]['desktopImage']);
        $this->assertSame('/images/hadaya_promo_banner_1791216140411.jpg', $out['hero']['slides'][0]['mobileImage']);
        $this->assertFalse(ThemeMediaCarryOver::isUsableMerchantUrl('/images/souq-placeholder-hero.svg'));
        $this->assertTrue(ThemeMediaCarryOver::isUsableMerchantUrl('/images/hadaya_promo_banner_1791216140411.jpg'));
    }

    public function test_does_not_overwrite_existing_merchant_image(): void
    {
        $source = [
            'banner1Image' => '/images/old-banner.jpg',
        ];
        $target = [
            'banner1Image' => '/images/already-set.jpg',
        ];

        $out = ThemeMediaCarryOver::apply($target, $source, '');
        $this->assertSame('/images/already-set.jpg', $out['banner1Image']);
    }
}
