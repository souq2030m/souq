<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * KSA merchant KYC — mirrors public/api/store_kyc_ops.php schema.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('store_kyc_submissions')) {
            return;
        }

        Schema::create('store_kyc_submissions', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('store_id', 64)->unique();
            $table->string('business_type', 32)->default('establishment');
            $table->string('status', 32)->default('draft');
            $table->string('legal_name_ar', 255)->nullable();
            $table->string('legal_name_en', 255)->nullable();
            $table->string('trade_name', 255)->nullable();
            $table->string('cr_number', 64)->nullable();
            $table->date('cr_expiry')->nullable();
            $table->string('vat_number', 32)->nullable();
            $table->string('national_id', 32)->nullable();
            $table->string('owner_name', 191)->nullable();
            $table->string('owner_phone', 64)->nullable();
            $table->string('owner_email', 191)->nullable();
            $table->string('national_address', 255)->nullable();
            $table->string('city', 128)->nullable();
            $table->string('iban', 64)->nullable();
            $table->string('bank_name', 128)->nullable();
            $table->string('account_holder_name', 191)->nullable();
            $table->string('store_domain', 255)->nullable();
            $table->string('eauth_certificate_number', 64)->nullable();
            $table->string('entity_identifier', 64)->nullable();
            $table->text('activity_description')->nullable();
            $table->longText('documents_json')->nullable();
            $table->text('doc_hashes_json')->nullable();
            $table->timestamp('terms_accepted_at')->nullable();
            $table->timestamp('policy_accepted_at')->nullable();
            $table->boolean('attestation_original')->default(false);
            $table->boolean('attestation_no_duplicate')->default(false);
            $table->timestamp('submitted_at')->nullable();
            $table->timestamp('reviewed_at')->nullable();
            $table->string('reviewed_by', 191)->nullable();
            $table->string('review_reason', 1000)->nullable();
            $table->integer('version')->default(1);
            $table->timestamps();
            $table->index(['status', 'submitted_at'], 'store_kyc_status_idx');
            $table->index('cr_number', 'store_kyc_cr_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('store_kyc_submissions');
    }
};
