<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->foreignId('order_id')->nullable()->change();
            $table->decimal('amount', 15, 2)->change();
            $table->string('payment_scope')->default('ORDER')->after('user_id');
            $table->string('receipt_number')->nullable()->unique()->after('payment_scope');
            $table->foreignId('recorded_by')->nullable()->after('receipt_number')->constrained('users')->nullOnDelete();
            $table->string('transaction_reference')->nullable()->after('gateway_signature');
            $table->string('idempotency_key')->nullable()->unique()->after('transaction_reference');
            $table->text('notes')->nullable()->after('payload');

            $table->unique(['gateway', 'gateway_payment_id'], 'payments_gateway_payment_unique');
        });

        Schema::table('orders', function (Blueprint $table) {
            $table->decimal('paid_amount', 15, 2)->default(0)->after('total_amount');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn('paid_amount');
        });

        Schema::table('payments', function (Blueprint $table) {
            $table->dropUnique('payments_gateway_payment_unique');
            $table->dropConstrainedForeignId('recorded_by');
            $table->dropColumn([
                'payment_scope',
                'receipt_number',
                'transaction_reference',
                'idempotency_key',
                'notes',
            ]);
        });
    }
};
