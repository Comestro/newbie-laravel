<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('user_loyalty_milestones')) {
            return;
        }

        Schema::create('user_loyalty_milestones', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('loyalty_milestone_id')->constrained('loyalty_milestones')->cascadeOnDelete();
            $table->foreignId('qualifying_order_id')->nullable()->constrained('orders')->nullOnDelete();
            $table->decimal('lifetime_spending_at_achievement', 12, 2)->default(0);
            $table->unsignedInteger('reward_points_awarded')->default(0);
            $table->boolean('reward_reversed')->default(false);
            $table->timestamps();

            $table->unique(['user_id', 'loyalty_milestone_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('user_loyalty_milestones');
    }
};

