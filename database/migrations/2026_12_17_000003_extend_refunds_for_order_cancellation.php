<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('refunds', function (Blueprint $table) {
            if (!Schema::hasColumn('refunds', 'refund_destination')) {
                $table->string('refund_destination')->nullable()->after('refund_method')->index();
            }
            if (!Schema::hasColumn('refunds', 'converted_loyalty_points')) {
                $table->unsignedInteger('converted_loyalty_points')->default(0)->after('amount');
            }
            if (!Schema::hasColumn('refunds', 'restored_loyalty_points')) {
                $table->unsignedInteger('restored_loyalty_points')->default(0)->after('converted_loyalty_points');
            }
            if (!Schema::hasColumn('refunds', 'conversion_rate')) {
                $table->unsignedInteger('conversion_rate')->nullable()->after('restored_loyalty_points');
            }
            if (!Schema::hasColumn('refunds', 'cancellation_reason')) {
                $table->text('cancellation_reason')->nullable()->after('reason');
            }
        });
    }

    public function down(): void
    {
        Schema::table('refunds', function (Blueprint $table) {
            $table->dropColumn([
                'refund_destination',
                'converted_loyalty_points',
                'restored_loyalty_points',
                'conversion_rate',
                'cancellation_reason',
            ]);
        });
    }
};
