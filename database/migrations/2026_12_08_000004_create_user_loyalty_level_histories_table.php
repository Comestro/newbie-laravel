<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('user_loyalty_level_histories')) {
            return;
        }

        Schema::create('user_loyalty_level_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('loyalty_level_id')->constrained('loyalty_levels')->cascadeOnDelete();
            $table->foreignId('qualifying_order_id')->nullable()->constrained('orders')->nullOnDelete();
            $table->decimal('lifetime_spending_at_upgrade', 12, 2)->default(0);
            $table->unsignedInteger('reward_points_awarded')->default(0);
            $table->boolean('reward_issued')->default(false);
            $table->boolean('reward_reversed')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('user_loyalty_level_histories');
    }
};

