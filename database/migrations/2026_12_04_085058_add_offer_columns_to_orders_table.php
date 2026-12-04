<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->foreignId('offer_id')->nullable()->after('coupon_discount')->constrained('offers')->nullOnDelete();
            $table->string('offer_title')->nullable()->after('offer_id');
            $table->decimal('offer_discount', 10, 2)->default(0)->after('offer_title');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropConstrainedForeignId('offer_id');
            $table->dropColumn(['offer_title', 'offer_discount']);
        });
    }
};
