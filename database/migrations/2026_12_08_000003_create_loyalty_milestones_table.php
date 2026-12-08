<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('loyalty_milestones')) {
            return;
        }

        Schema::create('loyalty_milestones', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->decimal('spending_threshold', 12, 2);
            $table->unsignedInteger('reward_points')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('loyalty_milestones');
    }
};

