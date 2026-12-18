<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Sync Basic/Pro/Ultra to real Gemini COGS-based SAR pricing.
 * 50 SAR Basic ≈ $13.33 · image lite $0.0336 · chat Flash-Lite ~$0.001/msg.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('ai_api_packages')) {
            return;
        }

        $now = now();
        $rows = [
            'ai_basic' => [
                'label_en' => 'AI Basic',
                'label_ar' => 'الذكاء الأساسي',
                'includes_en' => '50 SAR · 230 images · 3000 chat+bug fix · No video · No voice',
                'includes_ar' => '٥٠ ر.س · ٢٣٠ صورة · ٣٠٠٠ دردشة+إصلاح أخطاء · بدون فيديو · بدون صوت',
                'price_sar' => 50,
                'chat_messages' => 3000,
                'image_quota' => 230,
                'video_quota' => 0,
                'text_tokens' => 2500000,
                'auto_questions' => 100,
                'calling_minutes' => 0,
                'credits' => 3000,
                'text_model' => 'gemini-3.1-flash-lite',
                'image_model' => 'gemini-3.1-flash-lite-image',
                'video_model' => null,
                'feat_video' => 0,
                'feat_voice' => 0,
                'feat_customer_support' => 0,
                'feat_fix_assistant' => 1,
                'feat_automation' => 0,
            ],
            'ai_pro' => [
                'label_en' => 'AI Pro',
                'label_ar' => 'الذكاء الاحترافي',
                'includes_en' => '199 SAR · 2000 chat · 250 images · Support · Fix · Automation',
                'includes_ar' => '١٩٩ ر.س · ٢٠٠٠ رسالة · ٢٥٠ صورة · دعم · إصلاح · أتمتة',
                'price_sar' => 199,
                'chat_messages' => 2000,
                'image_quota' => 250,
                'video_quota' => 0,
                'text_tokens' => 1500000,
                'auto_questions' => 200,
                'calling_minutes' => 30,
                'credits' => 2000,
                'text_model' => 'gemini-3.1-flash-lite',
                'image_model' => 'gemini-3.1-flash-lite-image',
                'feat_video' => 0,
                'feat_voice' => 0,
                'feat_customer_support' => 1,
                'feat_fix_assistant' => 1,
                'feat_automation' => 1,
            ],
            'ai_ultra' => [
                'label_en' => 'AI Ultra',
                'label_ar' => 'الذكاء الفائق',
                'includes_en' => '399 SAR · 5000 chat · 500 images · 3 videos · Voice · All features',
                'includes_ar' => '٣٩٩ ر.س · ٥٠٠٠ رسالة · ٥٠٠ صورة · ٣ فيديو · صوت · كل الميزات',
                'price_sar' => 399,
                'chat_messages' => 5000,
                'image_quota' => 500,
                'video_quota' => 3,
                'text_tokens' => 4000000,
                'auto_questions' => 500,
                'calling_minutes' => 120,
                'credits' => 5000,
                'text_model' => 'gemini-3.1-flash-lite',
                'image_model' => 'gemini-3.1-flash-lite-image',
                'feat_video' => 1,
                'feat_voice' => 1,
                'feat_customer_support' => 1,
                'feat_fix_assistant' => 1,
                'feat_automation' => 1,
            ],
        ];

        foreach ($rows as $id => $data) {
            DB::table('ai_api_packages')->where('id', $id)->update(array_merge($data, [
                'updated_at' => $now,
            ]));
        }
    }

    public function down(): void
    {
        // no-op — pricing forward-only
    }
};
