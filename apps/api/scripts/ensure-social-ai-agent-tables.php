<?php

/**
 * Hostinger one-shot: create social AI agent tables if missing.
 * Usage: php apps/api/scripts/ensure-social-ai-agent-tables.php
 */

require __DIR__.'/../vendor/autoload.php';

$app = require __DIR__.'/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use Illuminate\Support\Facades\Schema;
use Illuminate\Database\Schema\Blueprint;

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
    echo "created social_ai_agent_settings\n";
} else {
    echo "social_ai_agent_settings exists\n";
}

if (! Schema::hasTable('social_ai_agent_drafts')) {
    Schema::create('social_ai_agent_drafts', function (Blueprint $table) {
        $table->string('id', 64)->primary();
        $table->string('store_id', 64);
        $table->string('agent_type', 48);
        $table->string('status', 32)->default('pending_approval');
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
    echo "created social_ai_agent_drafts\n";
} else {
    echo "social_ai_agent_drafts exists\n";
}

echo "OK\n";
