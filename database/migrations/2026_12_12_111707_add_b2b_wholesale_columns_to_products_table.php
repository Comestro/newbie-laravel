<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->string('sku')->nullable()->unique()->after('slug');
            $table->string('unit')->default('unit')->after('sku');
            $table->decimal('price', 10, 2)->default(0)->after('unit');
            $table->unsignedInteger('default_min_qty')->default(1)->after('price');
            $table->boolean('is_active')->default(true)->after('default_min_qty');
        });

        // Backfill existing products from their default or first variant without overwriting future edits.
        $products = DB::table('products')->select(['id', 'slug', 'status'])->get();
        foreach ($products as $product) {
            $variant = DB::table('product_variants')
                ->where('product_id', $product->id)
                ->orderByDesc('is_default')
                ->orderBy('id')
                ->first();

            $sku = $variant?->sku ?: strtoupper(substr(preg_replace('/[^A-Za-z0-9]/', '', (string) $product->slug), 0, 8)).'-'.$product->id;
            if (DB::table('products')->where('sku', $sku)->where('id', '!=', $product->id)->exists()) {
                $sku = $sku.'-'.$product->id;
            }

            DB::table('products')
                ->where('id', $product->id)
                ->update([
                    'sku' => $sku,
                    'unit' => $variant?->unit_size ?: 'unit',
                    'price' => $variant ? ($variant->bulk_price ?? $variant->retail_price ?? 0) : 0,
                    'default_min_qty' => max(1, (int) ($variant?->min_bulk_qty ?? 1)),
                    'is_active' => ($product->status ?? 'active') === 'active',
                ]);
        }
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropUnique(['sku']);
            $table->dropColumn(['sku', 'unit', 'price', 'default_min_qty', 'is_active']);
        });
    }
};
