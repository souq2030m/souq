<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Category custom fields — product-parity meta (description, required, prices, content, conditions).
 * Options JSON already holds rich choice rows.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('category_field_definitions')) {
            return;
        }

        Schema::table('category_field_definitions', function (Blueprint $table) {
            if (! Schema::hasColumn('category_field_definitions', 'description')) {
                $table->text('description')->nullable()->after('field_type');
            }
            if (! Schema::hasColumn('category_field_definitions', 'required')) {
                $table->boolean('required')->default(false)->after('options');
            }
            if (! Schema::hasColumn('category_field_definitions', 'extra_price')) {
                $table->decimal('extra_price', 12, 2)->default(0)->after('required');
            }
            if (! Schema::hasColumn('category_field_definitions', 'content_en')) {
                $table->text('content_en')->nullable()->after('extra_price');
            }
            if (! Schema::hasColumn('category_field_definitions', 'content_ar')) {
                $table->text('content_ar')->nullable()->after('content_en');
            }
            if (! Schema::hasColumn('category_field_definitions', 'conditions')) {
                $table->json('conditions')->nullable()->after('content_ar');
            }
            if (! Schema::hasColumn('category_field_definitions', 'condition_join')) {
                $table->string('condition_join', 8)->nullable()->after('conditions');
            }
            if (! Schema::hasColumn('category_field_definitions', 'conditional_rule')) {
                $table->string('conditional_rule', 255)->nullable()->after('condition_join');
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('category_field_definitions')) {
            return;
        }

        Schema::table('category_field_definitions', function (Blueprint $table) {
            foreach ([
                'description',
                'required',
                'extra_price',
                'content_en',
                'content_ar',
                'conditions',
                'condition_join',
                'conditional_rule',
            ] as $col) {
                if (Schema::hasColumn('category_field_definitions', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
