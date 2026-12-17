<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            if (!Schema::hasColumn('payments', 'purpose')) {
                $table->string('purpose', 40)->nullable()->index()->after('payment_scope');
            }
            if (!Schema::hasColumn('payments', 'expected_amount_paise')) {
                $table->unsignedBigInteger('expected_amount_paise')->nullable()->after('amount');
            }
            if (!Schema::hasColumn('payments', 'intent_expires_at')) {
                $table->timestamp('intent_expires_at')->nullable()->after('paid_at');
            }
            if (!Schema::hasColumn('payments', 'intent_metadata')) {
                $table->json('intent_metadata')->nullable()->after('payload');
            }
            if (!Schema::hasColumn('payments', 'reconciliation_status')) {
                $table->string('reconciliation_status', 40)->nullable()->index()->after('intent_expires_at');
            }

            $table->unique(['gateway', 'gateway_order_id'], 'payments_gateway_order_unique');
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->dropUnique('payments_gateway_order_unique');

            foreach (['reconciliation_status', 'intent_metadata', 'intent_expires_at', 'expected_amount_paise', 'purpose'] as $col) {
                if (Schema::hasColumn('payments', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
