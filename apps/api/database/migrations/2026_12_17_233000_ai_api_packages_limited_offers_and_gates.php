<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Limited-time Master offers: 70→50 · 150→120 · 250→200
 * + payment/sales toggles + per-store gates + video/voice Coming Soon flags.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('ai_api_packages')) {
            Schema::table('ai_api_packages', function (Blueprint $table) {
                if (! Schema::hasColumn('ai_api_packages', 'list_price_sar')) {
                    $table->decimal('list_price_sar', 10, 2)->nullable()->after('price_sar');
                }
                if (! Schema::hasColumn('ai_api_packages', 'offer_enabled')) {
                    $table->boolean('offer_enabled')->default(true)->after('list_price_sar');
                }
                if (! Schema::hasColumn('ai_api_packages', 'offer_ends_at')) {
                    $table->timestamp('offer_ends_at')->nullable()->after('offer_enabled');
                }
                if (! Schema::hasColumn('ai_api_packages', 'payment_enabled')) {
                    $table->boolean('payment_enabled')->default(true)->after('is_enabled');
                }
                if (! Schema::hasColumn('ai_api_packages', 'sales_enabled')) {
                    $table->boolean('sales_enabled')->default(true)->after('payment_enabled');
                }
                if (! Schema::hasColumn('ai_api_packages', 'feat_video_coming_soon')) {
                    $table->boolean('feat_video_coming_soon')->default(true)->after('feat_video');
                }
                if (! Schema::hasColumn('ai_api_packages', 'feat_voice_coming_soon')) {
                    $table->boolean('feat_voice_coming_soon')->default(true)->after('feat_voice');
                }
            });
        }

        if (! Schema::hasTable('ai_api_store_gates')) {
            Schema::create('ai_api_store_gates', function (Blueprint $table) {
                $table->string('id', 64)->primary();
                $table->string('store_id', 64);
                $table->boolean('packages_enabled')->default(true);
                $table->boolean('payment_enabled')->default(true);
                $table->boolean('ai_usage_enabled')->default(true);
                $table->string('disabled_reason', 255)->nullable();
                $table->string('disabled_by', 64)->nullable();
                $table->timestamps();
                $table->unique('store_id');
                $table->index(['packages_enabled', 'payment_enabled']);
            });
        }

        $ends = now()->addDays(14);
        $packs = [
            'ai_basic' => [
                'list_price_sar' => 70,
                'price_sar' => 50,
                'chat_messages' => 3000,
                'image_quota' => 230,
                'video_quota' => 0,
                'calling_minutes' => 0,
                'credits' => 3000,
                'text_tokens' => 2500000,
                'auto_questions' => 100,
                'feat_video' => 0,
                'feat_voice' => 0,
                'feat_video_coming_soon' => 1,
                'feat_voice_coming_soon' => 1,
                'feat_chat' => 1,
                'feat_images' => 1,
                'feat_fix_assistant' => 1,
                'feat_customer_support' => 0,
                'feat_automation' => 0,
                'includes_en' => 'Limited offer 70→50 SAR · 230 images · 3000 chat+bug fix · Video/Voice Coming Soon',
                'includes_ar' => 'عرض محدود ٧٠←٥٠ ر.س · ٢٣٠ صورة · ٣٠٠٠ دردشة+إصلاح · فيديو/صوت قريباً',
            ],
            'ai_pro' => [
                'list_price_sar' => 150,
                'price_sar' => 120,
                'chat_messages' => 7200,
                'image_quota' => 550,
                'video_quota' => 0,
                'calling_minutes' => 0,
                'credits' => 7200,
                'text_tokens' => 6000000,
                'auto_questions' => 300,
                'feat_video' => 0,
                'feat_voice' => 0,
                'feat_video_coming_soon' => 1,
                'feat_voice_coming_soon' => 1,
                'feat_chat' => 1,
                'feat_images' => 1,
                'feat_fix_assistant' => 1,
                'feat_customer_support' => 1,
                'feat_automation' => 1,
                'includes_en' => 'Limited offer 150→120 SAR · 550 images · 7200 chat+bug fix · Support · Automation · Video/Voice Soon',
                'includes_ar' => 'عرض محدود ١٥٠←١٢٠ ر.س · ٥٥٠ صورة · ٧٢٠٠ دردشة+إصلاح · دعم · أتمتة · فيديو/صوت قريباً',
            ],
            'ai_ultra' => [
                'list_price_sar' => 250,
                'price_sar' => 200,
                'chat_messages' => 12000,
                'image_quota' => 920,
                'video_quota' => 0,
                'calling_minutes' => 0,
                'credits' => 12000,
                'text_tokens' => 10000000,
                'auto_questions' => 600,
                'feat_video' => 0,
                'feat_voice' => 0,
                'feat_video_coming_soon' => 1,
                'feat_voice_coming_soon' => 1,
                'feat_chat' => 1,
                'feat_images' => 1,
                'feat_fix_assistant' => 1,
                'feat_customer_support' => 1,
                'feat_automation' => 1,
                'feat_product_copy' => 1,
                'includes_en' => 'Limited offer 250→200 SAR · 920 images · 12000 chat+bug fix · Full tools · Video/Voice Coming Soon',
                'includes_ar' => 'عرض محدود ٢٥٠←٢٠٠ ر.س · ٩٢٠ صورة · ١٢٠٠٠ دردشة+إصلاح · كل الأدوات · فيديو/صوت قريباً',
            ],
        ];

        foreach ($packs as $id => $data) {
            if (! Schema::hasTable('ai_api_packages')) {
                break;
            }
            $payload = array_merge($data, [
                'offer_enabled' => 1,
                'offer_ends_at' => $ends,
                'payment_enabled' => 1,
                'sales_enabled' => 1,
                'is_enabled' => 1,
                'updated_at' => now(),
            ]);
            DB::table('ai_api_packages')->where('id', $id)->update($payload);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('ai_api_store_gates');
    }
};
