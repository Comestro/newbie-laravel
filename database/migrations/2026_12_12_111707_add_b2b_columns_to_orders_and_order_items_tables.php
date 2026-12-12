<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->foreignId('retailer_profile_id')->nullable()->after('user_id')->constrained('retailer_profiles')->nullOnDelete();
            $table->foreignId('placed_by_user_id')->nullable()->after('retailer_profile_id')->constrained('users')->nullOnDelete();
            $table->boolean('is_b2b')->default(false)->after('order_number');
        });

        Schema::table('order_items', function (Blueprint $table) {
            $table->string('unit')->nullable()->after('variant_name');
        });
    }

    public function down(): void
    {
        Schema::table('order_items', function (Blueprint $table) {
            $table->dropColumn('unit');
        });

        Schema::table('orders', function (Blueprint $table) {
            $table->dropConstrainedForeignId('placed_by_user_id');
            $table->dropConstrainedForeignId('retailer_profile_id');
            $table->dropColumn('is_b2b');
        });
    }
};
