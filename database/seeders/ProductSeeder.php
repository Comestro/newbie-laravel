<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\ProductVariant;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class ProductSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $this->call(CategorySeeder::class);

        $keepSlugs = ['dairy', 'milk', 'curd-dahi', 'paneer', 'lassi-and-beverages', 'water'];
        Category::whereNotIn('slug', $keepSlugs)->delete();

        $categories = Category::whereIn('slug', $keepSlugs)->get()->keyBy('slug');

        $catalog = [
            [
                'category' => 'milk',
                'name' => 'Medha Shakti Special',
                'brand' => 'Medha Dairy',
                'description' => 'It is similar in quality as Standard milk, but with the fat available in milk broken down to very small size fat globules through the process of homogenization.',
                'details' => [
                    ['key' => 'Ingredients', 'value' => 'Milk Solids and Water'],
                    ['key' => 'Composition', 'value' => "Fat: 4.5% (min)\nSNF: 8.5% (min)"],
                    ['key' => 'Availability In Packages', 'value' => '1000ml & 500ml'],
                    ['key' => 'Benefits & Usage', 'value' => 'Such milk can make more numbers of tea cups per litre without forming Malai in the cup. It is preferred for making tea, thick curd and kheer, khoya and other milk-based sweets at home.'],
                    ['key' => 'Nutrition Information (per 100 ml approx.)', 'value' => "Total Energy: 71 kcal\nFat: 4.5 g\nAdded Sugar: 0.0 g\nTotal Carbohydrate: 4.5 g\nProtein: 3.1 g\nEnergy from Fat: 40 kcal\nAdded Vit. A (min): 77 IU\nAdded Vit. D as D2 (min): 55 IU"],
                ],
                'image' => 'https://ik.imagekit.io/man96/products/seeded/medha-shakti-special-front_kEPi0pkeCL.jpg',
                'images' => [
                    'https://ik.imagekit.io/man96/products/seeded/medha-shakti-special-front_kEPi0pkeCL.jpg',
                    'https://ik.imagekit.io/man96/products/seeded/medha-shakti-special-back_smLVJz6Oo4.jpg',
                    'https://ik.imagekit.io/man96/products/seeded/medha-shakti-special-nutrition_nQWNoYFag.jpg',
                    'https://ik.imagekit.io/man96/products/seeded/medha-shakti-special-mfg_kS4Bt69G8U.png',
                ],
                'variants' => [
                    [
                        'sku' => 'MDH-SHK-1000',
                        'variant_name' => '1000ml (12 pcs)',
                        'unit_size' => '1000ml x 12pcs',
                        'mrp' => 744.00,
                        'retail_price' => 720.00,
                        'bulk_price' => 700.00,
                        'min_bulk_qty' => 1,
                        'is_default' => true,
                        'images' => [
                            'https://ik.imagekit.io/man96/products/seeded/medha-shakti-special-1000ml_b0t_MXB35.jpg',
                            'https://ik.imagekit.io/man96/products/seeded/medha-shakti-special-back_smLVJz6Oo4.jpg',
                            'https://ik.imagekit.io/man96/products/seeded/medha-shakti-special-nutrition_nQWNoYFag.jpg',
                            'https://ik.imagekit.io/man96/products/seeded/medha-shakti-special-mfg_kS4Bt69G8U.png',
                        ],
                    ],
                    ['sku' => 'MDH-SHK-500', 'variant_name' => '500ml (24 pcs)', 'unit_size' => '500ml x 24pcs', 'mrp' => 768.00, 'retail_price' => 744.00, 'bulk_price' => 724.00, 'min_bulk_qty' => 1],
                ],
            ],
            [
                'category' => 'milk',
                'name' => 'Medha Standard Milk (Gold)',
                'brand' => 'Medha Dairy',
                'description' => 'Healthy and rich in nature, Medha Gold is the full-cream variant of Medha Milk. It is a source for proper nourishment and development of the body. Apart from its nutritional properties, Medha Gold is creamier and tastier than almost any other kind of milk available in Jharkhand.',
                'details' => [
                    ['key' => 'Ingredients', 'value' => 'Milk Solids and water'],
                    ['key' => 'Composition', 'value' => "Fat: 6% (min)\nSNF: 9% (min)"],
                    ['key' => 'Availability In Packages', 'value' => '500ml / 1000ml'],
                    ['key' => 'Benefits & Usage', 'value' => 'A wholesome substitute for other carbohydrates, Medha Gold is suitable for making any kind of milk recipe ranging from Tea till Indian sweets'],
                    ['key' => 'Nutrition Information (per 100 ml approx.)', 'value' => "Total Energy: 62 kcal\nFat: 3.5 g\nAdded Sugar: 0.0 g\nTotal Carbohydrate: 4.5 g\nProtein: 3.1 g\nEnergy from Fat: 31.5 kcal"],
                ],
                'image' => 'https://ik.imagekit.io/man96/products/seeded/medha-gold-front_RgJAjN5Jn.jpg',
                'images' => [
                    'https://ik.imagekit.io/man96/products/seeded/medha-gold-front_RgJAjN5Jn.jpg',
                    'https://ik.imagekit.io/man96/products/seeded/medha-gold-back_gj7EF3Egc.jpg',
                    'https://ik.imagekit.io/man96/products/seeded/medha-gold-nutrition_jVDRYbuDT.jpg',
                    'https://ik.imagekit.io/man96/products/seeded/medha-gold-mfg_pcD_oRCNB7.png',
                ],
                'variants' => [
                    ['sku' => 'MDH-STD-1000', 'variant_name' => '1000ml (12 pcs)', 'unit_size' => '1000ml x 12pcs', 'mrp' => 744.00, 'retail_price' => 720.00, 'bulk_price' => 700.00, 'min_bulk_qty' => 1, 'is_default' => true],
                    ['sku' => 'MDH-STD-500', 'variant_name' => '500ml (24 pcs)', 'unit_size' => '500ml x 24pcs', 'mrp' => 744.00, 'retail_price' => 720.00, 'bulk_price' => 700.00, 'min_bulk_qty' => 1],
                ],
            ],
            [
                'category' => 'milk',
                'name' => 'Medha Toned Milk (Taaza)',
                'brand' => 'Medha Dairy',
                'description' => "It 'tones up' the non-fat solids level to the original amount, bringing down the overall fat level.",
                'details' => [
                    ['key' => 'Ingredients', 'value' => 'Milk Solids'],
                    ['key' => 'Composition', 'value' => "Fat: 3.0% (min)\nSNF: 8.5% (min)"],
                    ['key' => 'Availability In Packages', 'value' => '1000ml & 500ml'],
                    ['key' => 'Benefits & Usage', 'value' => 'It is a good substitute of any other form of milk. Therefore, it is ideally suited for all kinds of consumptions at household such as for tea, coffee etc. It is easy to digest and can reduce your daily calorie intake.'],
                    ['key' => 'Nutrition Information (per 100 ml approx.)', 'value' => "Total Energy: 57 kcal\nFat: 3 g\nAdded Sugar: 0.0 g\nTotal Carbohydrate: 4.5 g\nProtein: 3.1 g\nEnergy from Fat: 27 kcal\nAdded Vit. A (min): 77 IU\nAdded Vit. D as D2 (min): 55 IU"],
                ],
                'image' => 'https://ik.imagekit.io/man96/products/seeded/medha-taaza-front_oqOE5MvXh.jpg',
                'images' => [
                    'https://ik.imagekit.io/man96/products/seeded/medha-taaza-front_oqOE5MvXh.jpg',
                    'https://ik.imagekit.io/man96/products/seeded/medha-taaza-back_ZI5X0MShVm.jpg',
                    'https://ik.imagekit.io/man96/products/seeded/medha-taaza-nutrition_tM-037sMBZ.jpg',
                    'https://ik.imagekit.io/man96/products/seeded/medha-taaza-mfg_d_h0BWEfq.png',
                ],
                'variants' => [
                    ['sku' => 'MDH-TON-1000', 'variant_name' => '1000ml (12 pcs)', 'unit_size' => '1000ml x 12pcs', 'mrp' => 672.00, 'retail_price' => 648.00, 'bulk_price' => 628.00, 'min_bulk_qty' => 1, 'is_default' => true],
                    ['sku' => 'MDH-TON-500', 'variant_name' => '500ml (24 pcs)', 'unit_size' => '500ml x 24pcs', 'mrp' => 672.00, 'retail_price' => 648.00, 'bulk_price' => 628.00, 'min_bulk_qty' => 1],
                ],
            ],
            [
                'category' => 'milk',
                'name' => 'Medha Double Toned Milk',
                'brand' => 'Medha Dairy',
                'description' => 'It is a relatively higher fat milk, which may be cow milk or mixed with buffalo milk.',
                'details' => [
                    ['key' => 'Ingredients', 'value' => 'Milk Solids and Water'],
                    ['key' => 'Composition', 'value' => "Fat: 4.5% (min)\nSNF: 8.5% (min)"],
                    ['key' => 'Availability In Packages', 'value' => '200ml, 500ml, 1000ml'],
                    ['key' => 'Benefits & Usage', 'value' => 'It is ideally suited for growing children, sportsman & hard-working people. It is also ideal for making sweets like chena, Khoya, and using cream out of milk for ghee making at home.'],
                    ['key' => 'Nutrition Information (per 100 ml approx.)', 'value' => "Total Energy: 91 kcal\nFat: 3 g\nAdded Sugar: 8 g\nTotal Carbohydrate: 12 g\nProtein: 3.2 g\nEnergy from Fat: 27 kcal\nAdded Vit. A (min): 77 IU\nAdded Vit. D (min): 55 IU"],
                ],
                'image' => 'https://ik.imagekit.io/man96/products/seeded/medha-shakti-double-toned_my1EL6fBT.png',
                'variants' => [
                    ['sku' => 'MDH-DTN-1000', 'variant_name' => '1000ml (12 pcs)', 'unit_size' => '1000ml x 12pcs', 'mrp' => 624.00, 'retail_price' => 600.00, 'bulk_price' => 580.00, 'min_bulk_qty' => 1, 'is_default' => true, 'image' => 'https://ik.imagekit.io/man96/products/seeded/medha-double-toned-1000ml_4hBcltBS-.png'],
                    ['sku' => 'MDH-DTN-500', 'variant_name' => '500ml (24 pcs)', 'unit_size' => '500ml x 24pcs', 'mrp' => 624.00, 'retail_price' => 600.00, 'bulk_price' => 580.00, 'min_bulk_qty' => 1],
                    ['sku' => 'MDH-DTN-200', 'variant_name' => '200ml (50 pcs)', 'unit_size' => '200ml x 50pcs', 'mrp' => 500.00, 'retail_price' => 450.00, 'bulk_price' => 432.00, 'min_bulk_qty' => 1],
                ],
            ],
            [
                'category' => 'milk',
                'name' => 'Medha Cow Milk',
                'brand' => 'Medha Dairy',
                'description' => "Cow's milk is naturally an excellent source of calcium. Medha brings to you freshly procured cow milk from the nearby villages.",
                'details' => [
                    ['key' => 'Ingredients', 'value' => 'Milk Solids'],
                    ['key' => 'Composition', 'value' => "Fat: 3.5% (min)\nSNF: 8.5% (min)"],
                    ['key' => 'Availability In Packages', 'value' => '1000ml & 500ml'],
                    ['key' => 'Benefits & Usage', 'value' => 'This milk is ideally suited for all kinds of consumptions at household for almost all age groups. It is easy to digest and also increases the hydration which further helps in digestion.'],
                    ['key' => 'Nutrition Information (per 100 ml approx.)', 'value' => "Total Energy: 62 kcal\nFat: 3.5 g\nAdded Sugar: 0.0 g\nTotal Carbohydrate: 4.5 g\nProtein: 3.1 g\nEnergy from Fat: 31.5 kcal"],
                ],
                'image' => 'https://ik.imagekit.io/man96/products/seeded/medha-cow-front_SB-QoULZm.jpg',
                'images' => [
                    'https://ik.imagekit.io/man96/products/seeded/medha-cow-front_SB-QoULZm.jpg',
                    'https://ik.imagekit.io/man96/products/seeded/medha-cow-back_AW6YrBOQ4.jpg',
                    'https://ik.imagekit.io/man96/products/seeded/medha-cow-ingredients_UZynNPEbu.png',
                    'https://ik.imagekit.io/man96/products/seeded/medha-cow-nutrition_FnG2J1HwE.jpg',
                    'https://ik.imagekit.io/man96/products/seeded/medha-cow-mfg_EBS-R1GHH.png',
                ],
                'variants' => [
                    ['sku' => 'MDH-COW-500', 'variant_name' => '500ml (24 pcs)', 'unit_size' => '500ml x 24pcs', 'mrp' => 696.00, 'retail_price' => 672.00, 'bulk_price' => 652.00, 'min_bulk_qty' => 1, 'is_default' => true],
                ],
            ],
            [
                'category' => 'curd-dahi',
                'name' => 'Medha Plain Dahi Cup',
                'brand' => 'Medha Dairy',
                'description' => 'Thick, creamy TaaZaa plain dahi packed in hygienic 200gm cups.',
                'image' => 'https://ik.imagekit.io/man96/products/seeded/medha-dahi-cup.jpg',
                'variants' => [
                    ['sku' => 'MDH-DAC-200', 'variant_name' => '200gm (12 pcs / box)', 'unit_size' => '200g x 12pcs', 'mrp' => 264.00, 'retail_price' => 240.00, 'bulk_price' => 230.00, 'min_bulk_qty' => 1, 'is_default' => true],
                ],
            ],
            [
                'category' => 'curd-dahi',
                'name' => 'Medha Mishti Doi',
                'brand' => 'Medha Dairy',
                'description' => 'A perfect ending to a hearty meal, Mishti doi by Medha is a combination of great taste and nutrition value.',
                'details' => [
                    ['key' => 'Ingredients', 'value' => "Milk Solids\nSugar\nAdded Culture"],
                    ['key' => 'Availability In Packages', 'value' => '100gm'],
                    ['key' => 'Benefits & Usage', 'value' => "Mishti doi is a light alternative to calorie filled deserts.\n\nJaggery and yogurt in mishti doi strengthen the immune system."],
                    ['key' => 'Nutrition Information (per 100 ml approx.)', 'value' => "Total Energy: 106 kcal\nFat: 3 g\nAdded Sugar: 12 g\nTotal Carbohydrate: 16.5 g\nProtein: 3.4 g\nEnergy from Fat: 12 kcal"],
                ],
                'image' => 'https://ik.imagekit.io/man96/products/seeded/medha-mishti-doi_XUrf0G5yV.png',
                'variants' => [
                    ['sku' => 'MDH-MIS-80', 'variant_name' => '80gm (12 pcs / box)', 'unit_size' => '80g x 12pcs', 'mrp' => 120.00, 'retail_price' => 108.00, 'bulk_price' => 103.00, 'min_bulk_qty' => 1, 'is_default' => true],
                ],
            ],
            [
                'category' => 'curd-dahi',
                'name' => 'Medha TaaZaa Dahi Pouch',
                'brand' => 'Medha Dairy',
                'description' => 'Fresh probiotic TaaZaa dahi in sealed pouches.',
                'image' => 'https://ik.imagekit.io/man96/products/seeded/medha-dahi-pouch.jpg',
                'variants' => [
                    ['sku' => 'MDH-DAP-1000', 'variant_name' => '1000gm Pouch (12 pcs)', 'unit_size' => '1000g x 12pcs', 'mrp' => 900.00, 'retail_price' => 864.00, 'bulk_price' => 836.00, 'min_bulk_qty' => 1, 'is_default' => true],
                    ['sku' => 'MDH-DAP-400', 'variant_name' => '400gm Pouch (24 pcs)', 'unit_size' => '400g x 24pcs', 'mrp' => 768.00, 'retail_price' => 768.00, 'bulk_price' => 735.00, 'min_bulk_qty' => 1],
                ],
            ],
            [
                'category' => 'curd-dahi',
                'name' => 'Medha Plain Dahi Bucket',
                'brand' => 'Medha Dairy',
                'description' => 'Family and bulk catering buckets of thick Medha TaaZaa Dahi.',
                'image' => 'https://ik.imagekit.io/man96/products/seeded/medha-dahi-bucket.jpg',
                'variants' => [
                    ['sku' => 'MDH-DAB-1KG', 'variant_name' => '1kg Bucket (per unit)', 'unit_size' => '1kg (per unit)', 'mrp' => 110.00, 'retail_price' => 105.00, 'bulk_price' => 97.00, 'min_bulk_qty' => 5, 'is_default' => true],
                    ['sku' => 'MDH-DAB-5KG', 'variant_name' => '5kg Bucket (per unit)', 'unit_size' => '5kg (per unit)', 'mrp' => 500.00, 'retail_price' => 480.00, 'bulk_price' => 460.00, 'min_bulk_qty' => 2],
                    ['sku' => 'MDH-DAB-15KG', 'variant_name' => '15kg Bucket (per unit)', 'unit_size' => '15kg (per unit)', 'mrp' => 1380.00, 'retail_price' => 1300.00, 'bulk_price' => 1245.00, 'min_bulk_qty' => 1],
                ],
            ],
            [
                'category' => 'lassi-and-beverages',
                'name' => 'Medha Lassi',
                'brand' => 'Medha Dairy',
                'description' => "Medha's fresh lassi, the perfect alternative to the aerated drinks serves as a thirst quencher in the hot summers.",
                'details' => [
                    ['key' => 'Ingredients', 'value' => "Milk Solids\nSugar\nAdded Culture"],
                    ['key' => 'Availability In Packages', 'value' => '200ml'],
                    ['key' => 'Benefits & Usage', 'value' => 'It contains probiotic bacteria which boost the immune system. It is also known to effectively improve the digestive system functioning.'],
                    ['key' => 'Nutrition Information (per 100 ml approx.)', 'value' => "Total Energy: 69.5 kcal\nFat: 1.5 g\nAdded Sugar: 10 g\nTotal Carbohydrate: 12 g\nProtein: 2 g\nEnergy from Fat: 13.5 kcal"],
                ],
                'image' => 'https://ik.imagekit.io/man96/products/seeded/medha-lassi-front_KdRwme7g9.jpg',
                'images' => [
                    'https://ik.imagekit.io/man96/products/seeded/medha-lassi-front_KdRwme7g9.jpg',
                    'https://ik.imagekit.io/man96/products/seeded/medha-lassi-back_hzo14UTNf.jpg',
                    'https://ik.imagekit.io/man96/products/seeded/medha-lassi-ingredients_A6IIQKuG-.png',
                    'https://ik.imagekit.io/man96/products/seeded/medha-lassi-nutrition_Z_dG7IWi0.jpg',
                    'https://ik.imagekit.io/man96/products/seeded/medha-lassi-mfg_1Q_iPjtWw.jpg',
                ],
                'variants' => [
                    ['sku' => 'MDH-LAS-150', 'variant_name' => '150ml (52 pcs)', 'unit_size' => '150ml x 52pcs', 'mrp' => 520.00, 'retail_price' => 450.00, 'bulk_price' => 430.00, 'min_bulk_qty' => 1, 'is_default' => true],
                    ['sku' => 'MDH-LAS-UHT', 'variant_name' => 'Lassi UHT (30 pcs / box)', 'unit_size' => 'UHT x 30pcs', 'mrp' => 600.00, 'retail_price' => 530.00, 'bulk_price' => 503.00, 'min_bulk_qty' => 1],
                ],
            ],
            [
                'category' => 'lassi-and-beverages',
                'name' => 'Medha EnerG Flavour Milk',
                'brand' => 'Medha Dairy',
                'description' => 'Chilled flavoured milk available in Kesar Pista, Mango, Chocolate, and Elaichi.',
                'image' => 'https://ik.imagekit.io/man96/products/seeded/medha-flavour-milk.jpg',
                'variants' => [
                    ['sku' => 'MDH-FLV-200', 'variant_name' => '200ml (24 pcs / box)', 'unit_size' => '200ml x 24pcs', 'mrp' => 600.00, 'retail_price' => 520.00, 'bulk_price' => 485.00, 'min_bulk_qty' => 1, 'is_default' => true],
                ],
            ],
            [
                'category' => 'paneer',
                'name' => 'Medha Fresh Paneer',
                'brand' => 'Medha Dairy',
                'description' => 'Paneer is one of the most exotic delicacies of the Indian cuisine and is synonymous to the feat food in India.',
                'details' => [
                    ['key' => 'Ingredients', 'value' => "Milk Solids\nSugar\nCitric Acid"],
                    ['key' => 'Availability In Packages', 'value' => '1kg & 200gm'],
                    ['key' => 'Benefits & Usage', 'value' => 'It is a rich source of protein and calcium, strengthens Bones and Teeth. It also contains essential minerals like magnesium and phosphorus.'],
                    ['key' => 'Nutrition Information (per 100 ml approx.)', 'value' => "Total Energy: 289 kcal\nFat: 25 g\nAdded Sugar: 0.0 g\nTotal Carbohydrate: 2 g\nProtein: 14 g\nEnergy from Fat: 225 kcal"],
                ],
                'image' => 'https://ik.imagekit.io/man96/products/seeded/medha-paneer-1kg_GeyjxZTnS.png',
                'variants' => [
                    [
                        'sku' => 'MDH-PAN-1KG',
                        'variant_name' => '1kg (2 pcs / box)',
                        'unit_size' => '1kg x 2pcs',
                        'mrp' => 840.00,
                        'retail_price' => 760.00,
                        'bulk_price' => 730.00,
                        'min_bulk_qty' => 1,
                        'is_default' => true,
                        'images' => [
                            'https://ik.imagekit.io/man96/products/seeded/medha-paneer-1kg_GeyjxZTnS.png',
                            'https://ik.imagekit.io/man96/products/seeded/medha-paneer-nutrition_wXks5TfiR.jpg',
                            'https://ik.imagekit.io/man96/products/seeded/medha-paneer-mfg_O4PArd0LP.jpg',
                        ],
                    ],
                    [
                        'sku' => 'MDH-PAN-200G',
                        'variant_name' => '200gm (10 pcs / box)',
                        'unit_size' => '200g x 10pcs',
                        'mrp' => 900.00,
                        'retail_price' => 820.00,
                        'bulk_price' => 770.00,
                        'min_bulk_qty' => 1,
                        'images' => [
                            'https://ik.imagekit.io/man96/products/seeded/medha-paneer-200g-front_YlysXO_-dW.jpg',
                            'https://ik.imagekit.io/man96/products/seeded/medha-paneer-200g-back_ESn29iXkM.jpg',
                            'https://ik.imagekit.io/man96/products/seeded/medha-paneer-nutrition_wXks5TfiR.jpg',
                            'https://ik.imagekit.io/man96/products/seeded/medha-paneer-mfg_O4PArd0LP.jpg',
                        ],
                    ],
                ],
            ],
            [
                'category' => 'water',
                'name' => 'Bailley Packaged Drinking Water',
                'brand' => 'Bailley',
                'description' => 'Pure packaged drinking water with added minerals.',
                'details' => [
                    ['key' => 'Brand', 'value' => 'Bailley'],
                    ['key' => 'Product Type', 'value' => 'Packaged Drinking Water'],
                    ['key' => 'Packaging Type', 'value' => 'Jar'],
                    ['key' => 'Dietary Preference', 'value' => 'Veg'],
                    ['key' => 'Key Features', 'value' => 'Pure and safe drinking water with minerals, maintains electrolyte balance naturally, convenient packaging'],
                    ['key' => 'Storage Instruction', 'value' => 'Store in a cool and dry place away from direct sunlight'],
                    ['key' => 'Item Form', 'value' => 'Liquid'],
                    ['key' => 'Ingredients', 'value' => 'Treated water, salts of calcium, salts of magnesium'],
                ],
                'image' => 'https://ik.imagekit.io/man96/products/seeded/bailley-water-front_mDDAQ__yJ.png',
                'images' => [
                    'https://ik.imagekit.io/man96/products/seeded/bailley-water-front_mDDAQ__yJ.png',
                    'https://ik.imagekit.io/man96/products/seeded/bailley-water-back_wm_Jh_ne5_.png',
                    'https://ik.imagekit.io/man96/products/seeded/bailley-water-ingredients_nF3DM-X7t.png',
                    'https://ik.imagekit.io/man96/products/seeded/bailley-water-mfg_ypamNvZSuw.png',
                ],
                'variants' => [
                    ['sku' => 'BLY-WTR-500', 'variant_name' => '500ml Bottle', 'unit_size' => '500ml', 'mrp' => 10.00, 'retail_price' => 10.00, 'bulk_price' => 8.00, 'min_bulk_qty' => 12, 'is_default' => true],
                    [
                        'sku' => 'BLY-WTR-1L',
                        'variant_name' => '1 Ltr Bottle',
                        'unit_size' => '1L',
                        'mrp' => 20.00,
                        'retail_price' => 18.00,
                        'bulk_price' => 14.00,
                        'min_bulk_qty' => 12,
                        'images' => [
                            'https://ik.imagekit.io/man96/products/seeded/bailley-water-1l-front_f3vglxQkwV.png',
                            'https://ik.imagekit.io/man96/products/seeded/bailley-water-1l-back_c11wswxxSM.png',
                            'https://ik.imagekit.io/man96/products/seeded/bailley-water-ingredients_nF3DM-X7t.png',
                            'https://ik.imagekit.io/man96/products/seeded/bailley-water-mfg_ypamNvZSuw.png',
                        ],
                    ],
                ],
            ],
        ];

        foreach ($catalog as $item) {
            $category = $categories->get($item['category']);
            if (! $category) {
                continue;
            }

            $defaultVariantData = collect($item['variants'])->firstWhere('is_default', true) ?? $item['variants'][0];

            $product = Product::updateOrCreate(
                ['slug' => Str::slug($item['name'])],
                [
                    'category_id' => $category->id,
                    'name' => $item['name'],
                    'sku' => $defaultVariantData['sku'],
                    'unit' => $defaultVariantData['unit_size'],
                    'price' => $defaultVariantData['bulk_price'] ?? $defaultVariantData['retail_price'],
                    'default_min_qty' => max(1, (int) ($defaultVariantData['min_bulk_qty'] ?? 1)),
                    'is_active' => true,
                    'description' => $item['description'],
                    'details' => $item['details'] ?? null,
                    'brand' => $item['brand'],
                    'status' => 'active',
                ]
            );

            foreach ($item['variants'] as $v) {
                $galleryImages = $v['images'] ?? $item['images'] ?? [$v['image'] ?? $item['image']];
                $variantImage = $galleryImages[0];

                $variant = ProductVariant::updateOrCreate(
                    ['sku' => $v['sku']],
                    [
                        'product_id' => $product->id,
                        'variant_name' => $v['variant_name'],
                        'unit_size' => $v['unit_size'],
                        'mrp' => $v['mrp'],
                        'retail_price' => $v['retail_price'],
                        'bulk_price' => $v['bulk_price'],
                        'min_bulk_qty' => $v['min_bulk_qty'] ?? 1,
                        'stock' => 100,
                        'is_default' => $v['is_default'] ?? false,
                        'image_url' => $variantImage,
                        'status' => 'active',
                    ]
                );

                foreach ($galleryImages as $sortOrder => $imgUrl) {
                    $thumbnailImage = str_starts_with($imgUrl, 'https://ik.imagekit.io/man96/')
                        ? str_replace('https://ik.imagekit.io/man96/', 'https://ik.imagekit.io/man96/tr:n-ik_ml_thumbnail/', $imgUrl)
                        : $imgUrl;

                    ProductImage::updateOrCreate(
                        [
                            'product_id' => $product->id,
                            'product_variant_id' => $variant->id,
                            'sort_order' => $sortOrder,
                        ],
                        [
                            'url' => $imgUrl,
                            'thumbnail_url' => $thumbnailImage,
                            'is_primary' => $sortOrder === 0,
                            'alt_text' => "{$product->name} - {$variant->variant_name}",
                        ]
                    );
                }

                ProductImage::where('product_id', $product->id)
                    ->where('product_variant_id', $variant->id)
                    ->where('sort_order', '>=', count($galleryImages))
                    ->delete();
            }
        }
    }
}
