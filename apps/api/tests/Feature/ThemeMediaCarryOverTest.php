<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Store;
use App\Support\ThemeMediaCarryOver;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ThemeMediaCarryOverTest extends TestCase
{
    use RefreshDatabase;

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

        $out = ThemeMediaCarryOver::apply($target, $source, 'store-carry-test');

        $this->assertSame('/images/hadaya_pink_peonies_1791216156090.jpg', $out['hero']['slides'][0]['desktopImage']);
        $this->assertSame('/images/hadaya_promo_banner_1791216140411.jpg', $out['hero']['slides'][0]['mobileImage']);
        $this->assertTrue(ThemeMediaCarryOver::isUsableMerchantUrl((string) $out['hero']['slides'][0]['desktopImage']));
        $this->assertFalse(ThemeMediaCarryOver::isUsableMerchantUrl('/images/souq-placeholder-hero.svg'));
    }

    public function test_fill_featured_categories_from_catalog(): void
    {
        $store = Store::query()->create([
            'id' => 'store-carry-cats',
            'name' => 'Carry Cats',
            'slug' => 'carry-cats',
            'status' => 'active',
            'plan' => 'premium',
            'currency' => 'SAR',
            'hosting_mode' => 'shared',
            'db_isolation' => 'shared_store_id',
        ]);

        Category::query()->create([
            'id' => 'cat-carry-1',
            'store_id' => $store->id,
            'name' => 'Roses',
            'name_ar' => 'ورود',
            'slug' => 'roses',
            'image_url' => '/images/hadaya_white_roses_bouquet_1791276726730.jpg',
            'sort_order' => 1,
            'is_active' => true,
        ]);

        $settings = [
            'featuredCategories' => [
                'enabled' => true,
                'items' => [
                    [
                        'id' => 'cat_abayas',
                        'image' => '/images/souq-placeholder-category.svg',
                        'title' => ['en' => 'Abayas', 'ar' => 'عبايات'],
                    ],
                ],
            ],
        ];

        $out = ThemeMediaCarryOver::fillFeaturedCategoriesFromCatalog($settings, $store->id);
        $this->assertSame(
            '/images/hadaya_white_roses_bouquet_1791276726730.jpg',
            $out['featuredCategories']['items'][0]['image']
        );
        $this->assertSame('cat-carry-1', $out['featuredCategories']['items'][0]['id']);
    }

}
