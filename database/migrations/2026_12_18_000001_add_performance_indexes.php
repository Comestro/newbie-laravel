<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('orders') && ! Schema::hasIndex('orders', 'orders_user_payment_status_idx')) {
            Schema::table('orders', function (Blueprint $table) {
                $table->index(['user_id', 'payment_method', 'status'], 'orders_user_payment_status_idx');
            });
        }

        if (Schema::hasTable('payments') && ! Schema::hasIndex('payments', 'payments_scope_status_idx')) {
            Schema::table('payments', function (Blueprint $table) {
                $table->index(['payment_scope', 'status'], 'payments_scope_status_idx');
            });
        }

        if (Schema::hasTable('pay_later_transactions') && ! Schema::hasIndex('pay_later_transactions', 'pay_later_tx_user_type_idx')) {
            Schema::table('pay_later_transactions', function (Blueprint $table) {
                $table->index(['user_id', 'type'], 'pay_later_tx_user_type_idx');
            });
        }

        if (Schema::hasTable('loyalty_transactions') && ! Schema::hasIndex('loyalty_transactions', 'loyalty_tx_user_type_idx')) {
            Schema::table('loyalty_transactions', function (Blueprint $table) {
                $table->index(['user_id', 'type'], 'loyalty_tx_user_type_idx');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('orders') && Schema::hasIndex('orders', 'orders_user_payment_status_idx')) {
            Schema::table('orders', function (Blueprint $table) {
                $table->dropIndex('orders_user_payment_status_idx');
            });
        }

        if (Schema::hasTable('payments') && Schema::hasIndex('payments', 'payments_scope_status_idx')) {
            Schema::table('payments', function (Blueprint $table) {
                $table->dropIndex('payments_scope_status_idx');
            });
        }

        if (Schema::hasTable('pay_later_transactions') && Schema::hasIndex('pay_later_transactions', 'pay_later_tx_user_type_idx')) {
            Schema::table('pay_later_transactions', function (Blueprint $table) {
                $table->dropIndex('pay_later_tx_user_type_idx');
            });
        }

        if (Schema::hasTable('loyalty_transactions') && Schema::hasIndex('loyalty_transactions', 'loyalty_tx_user_type_idx')) {
            Schema::table('loyalty_transactions', function (Blueprint $table) {
                $table->dropIndex('loyalty_tx_user_type_idx');
            });
        }
    }
};
