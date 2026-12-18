<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Master-owned AI API sell packages: Basic / Pro / Ultra.
 * Price, quotas, feature toggles, and assigned models — editable only by Super Admin.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('ai_api_packages')) {
            Schema::create('ai_api_packages', function (Blueprint $table) {
                $table->string('id', 64)->primary(); // ai_basic | ai_pro | ai_ultra
                $table->string('code', 24); // basic | pro | ultra
                $table->unsignedTinyInteger('sort_order')->default(1);
                $table->string('label_en', 120);
                $table->string('label_ar', 120);
                $table->text('includes_en')->nullable();
                $table->text('includes_ar')->nullable();
                $table->decimal('price_sar', 10, 2)->default(0);
                $table->string('billing', 24)->default('monthly'); // monthly | one_time
                $table->string('currency', 8)->default('SAR');
                $table->boolean('is_enabled')->default(true);
                // Quotas
                $table->unsignedInteger('chat_messages')->default(100);
                $table->unsignedInteger('image_quota')->default(10);
                $table->unsignedInteger('video_quota')->default(0);
                $table->unsignedInteger('text_tokens')->default(100000);
                $table->unsignedInteger('auto_questions')->default(20);
                $table->unsignedInteger('calling_minutes')->default(0);
                $table->unsignedInteger('credits')->default(0);
                // Assigned models (Master picks from catalog)
                $table->string('text_model', 80)->nullable();
                $table->string('image_model', 80)->nullable();
                $table->string('video_model', 80)->nullable();
                // Feature toggles (advanced features per package)
                $table->boolean('feat_chat')->default(true);
                $table->boolean('feat_customer_support')->default(false);
                $table->boolean('feat_images')->default(true);
                $table->boolean('feat_video')->default(false);
                $table->boolean('feat_voice')->default(false);
                $table->boolean('feat_fix_assistant')->default(false);
                $table->boolean('feat_automation')->default(false);
                $table->boolean('feat_product_copy')->default(false);
                $table->unsignedInteger('expiry_days')->default(30);
                $table->timestamps();

                $table->unique('code');
                $table->index(['is_enabled', 'sort_order']);
            });
        }

        $now = now();
        $defaults = [
            [
                'id' => 'ai_basic',
                'code' => 'basic',
                'sort_order' => 1,
                'label_en' => 'AI Basic',
                'label_ar' => 'الذكاء الأساسي',
                'includes_en' => '100 chat msgs/mo · 10 studio images · Chat only · No video/voice',
                'includes_ar' => '١٠٠ رسالة شهرياً · ١٠ صور · دردشة فقط · بدون فيديو/صوت',
                'price_sar' => 99,
                'chat_messages' => 100,
                'image_quota' => 10,
                'video_quota' => 0,
                'text_tokens' => 100000,
                'auto_questions' => 20,
                'calling_minutes' => 0,
                'credits' => 100,
                'text_model' => 'gemini-3.5-flash-lite',
                'image_model' => 'gemini-2.5-flash-image',
                'video_model' => null,
                'feat_chat' => 1,
                'feat_customer_support' => 0,
                'feat_images' => 1,
                'feat_video' => 0,
                'feat_voice' => 0,
                'feat_fix_assistant' => 0,
                'feat_automation' => 0,
                'feat_product_copy' => 1,
            ],
            [
                'id' => 'ai_pro',
                'code' => 'pro',
                'sort_order' => 2,
                'label_en' => 'AI Pro',
                'label_ar' => 'الذكاء الاحترافي',
                'includes_en' => '600 chat msgs/mo · 60 images · Support chat · Fix assistant · Automation',
                'includes_ar' => '٦٠٠ رسالة · ٦٠ صورة · دعم العملاء · مساعد الإصلاح · أتمتة',
                'price_sar' => 249,
                'chat_messages' => 600,
                'image_quota' => 60,
                'video_quota' => 0,
                'text_tokens' => 600000,
                'auto_questions' => 200,
                'calling_minutes' => 30,
                'credits' => 600,
                'text_model' => 'gemini-3.5-flash-lite',
                'image_model' => 'gemini-2.5-flash-image',
                'video_model' => null,
                'feat_chat' => 1,
                'feat_customer_support' => 1,
                'feat_images' => 1,
                'feat_video' => 0,
                'feat_voice' => 0,
                'feat_fix_assistant' => 1,
                'feat_automation' => 1,
                'feat_product_copy' => 1,
            ],
            [
                'id' => 'ai_ultra',
                'code' => 'ultra',
                'sort_order' => 3,
                'label_en' => 'AI Ultra',
                'label_ar' => 'الذكاء الفائق',
                'includes_en' => '1500 chat · 120 images · 3 videos · Voice · All advanced features',
                'includes_ar' => '١٥٠٠ رسالة · ١٢٠ صورة · ٣ فيديو · صوت · كل الميزات المتقدمة',
                'price_sar' => 499,
                'chat_messages' => 1500,
                'image_quota' => 120,
                'video_quota' => 3,
                'text_tokens' => 1500000,
                'auto_questions' => 500,
                'calling_minutes' => 120,
                'credits' => 1500,
                'text_model' => 'gemini-3.5-flash-lite',
                'image_model' => 'gemini-3-pro-image',
                'video_model' => 'veo-2.0-generate-001',
                'feat_chat' => 1,
                'feat_customer_support' => 1,
                'feat_images' => 1,
                'feat_video' => 1,
                'feat_voice' => 1,
                'feat_fix_assistant' => 1,
                'feat_automation' => 1,
                'feat_product_copy' => 1,
            ],
        ];

        foreach ($defaults as $row) {
            $exists = DB::table('ai_api_packages')->where('id', $row['id'])->exists();
            if ($exists) {
                continue;
            }
            DB::table('ai_api_packages')->insert(array_merge($row, [
                'billing' => 'monthly',
                'currency' => 'SAR',
                'is_enabled' => 1,
                'expiry_days' => 30,
                'created_at' => $now,
                'updated_at' => $now,
            ]));
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('ai_api_packages');
    }
};
