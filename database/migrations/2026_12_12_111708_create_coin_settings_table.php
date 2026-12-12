<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('coin_settings', function (Blueprint $table) {
            $table->id();
            $table->unsignedInteger('coins_per_amount')->default(1);
            $table->decimal('amount_step', 10, 2)->default(100.00);
            $table->decimal('cash_bonus_multiplier', 5, 2)->default(1.00);
            $table->decimal('milestone_amount', 12, 2)->nullable();
            $table->unsignedInteger('milestone_bonus_coins')->default(0);
            $table->decimal('coin_value_in_inr', 8, 2)->default(1.00);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('coin_settings');
    }
};
