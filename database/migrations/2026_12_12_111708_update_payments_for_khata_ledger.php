<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->string('payment_number')->nullable()->unique()->after('id');
            $table->foreignId('order_id')->nullable()->change();
            $table->foreignId('retailer_profile_id')->nullable()->after('user_id')->constrained('retailer_profiles')->nullOnDelete();
            $table->foreignId('recorded_by')->nullable()->after('retailer_profile_id')->constrained('users')->nullOnDelete();
            $table->string('gateway')->default('cash')->change();
            $table->string('method')->default('CASH')->change();
            $table->string('reference_number')->nullable()->after('gateway_payment_id');
            $table->text('notes')->nullable()->after('payload');
            $table->timestamp('received_at')->nullable()->after('paid_at');
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->dropConstrainedForeignId('recorded_by');
            $table->dropConstrainedForeignId('retailer_profile_id');
            $table->dropUnique(['payment_number']);
            $table->dropColumn(['payment_number', 'reference_number', 'notes', 'received_at']);
            $table->string('gateway')->default('cod')->change();
            $table->string('method')->default('COD')->change();
        });
    }
};
