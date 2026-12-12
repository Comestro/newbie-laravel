<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('retailer_product_moqs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('retailer_profile_id')->constrained('retailer_profiles')->cascadeOnDelete();
            $table->foreignId('product_id')->constrained('products')->cascadeOnDelete();
            $table->unsignedInteger('min_qty');
            $table->decimal('custom_price', 10, 2)->nullable();
            $table->timestamps();

            $table->unique(['retailer_profile_id', 'product_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('retailer_product_moqs');
    }
};
