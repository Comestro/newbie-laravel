<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('retailer_profiles', function (Blueprint $table) {
            $table->string('phone')->nullable()->after('shop_name');
            $table->decimal('current_balance', 12, 2)->default(0)->after('phone');
            $table->integer('coin_balance')->default(0)->after('current_balance');
            $table->decimal('credit_limit', 12, 2)->nullable()->after('coin_balance');
        });
    }

    public function down(): void
    {
        Schema::table('retailer_profiles', function (Blueprint $table) {
            $table->dropColumn(['phone', 'current_balance', 'coin_balance', 'credit_limit']);
        });
    }
};
