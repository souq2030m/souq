<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Social Media AI Agents — per store_id toggle + research drafts (approve → schedule/post).
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('social_ai_agent_settings')) {
            Schema::create('social_ai_agent_settings', function (Blueprint $table) {
                $table->string('id', 64)->primary();
                $table->string('store_id', 64)->unique();
                $table->boolean('enabled')->default(false);
                $table->string('default_platform', 32)->nullable();
                $table->string('competitor_hint', 255)->nullable();
                $table->json('preferences')->nullable();
                $table->timestamps();
                $table->index('store_id');
            });
        }

        if (! Schema::hasTable('social_ai_agent_drafts')) {
            Schema::create('social_ai_agent_drafts', function (Blueprint $table) {
                $table->string('id', 64)->primary();
                $table->string('store_id', 64);
                $table->string('agent_type', 48); // trends|analysis|competitor|viral_products|viral_ads
                $table->string('status', 32)->default('pending_approval'); // pending_approval|approved|rejected|scheduled|published|failed
                $table->string('platform', 32)->nullable();
                $table->text('caption')->nullable();
                $table->text('caption_ar')->nullable();
                $table->string('image_url', 1024)->nullable();
                $table->string('media_type', 16)->default('text');
                $table->json('research')->nullable();
                $table->json('sources')->nullable();
                $table->timestamp('scheduled_for')->nullable();
                $table->string('social_post_id', 64)->nullable();
                $table->text('error_message')->nullable();
                $table->timestamps();
                $table->index(['store_id', 'status']);
                $table->index(['store_id', 'agent_type']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('social_ai_agent_drafts');
        Schema::dropIfExists('social_ai_agent_settings');
    }
};
