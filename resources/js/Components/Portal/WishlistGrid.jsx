import React from 'react';
import { Link } from '@inertiajs/react';
import ProductCard from '../ProductCard';
import { useWishlist } from '../../Context/WishlistContext';
import { Heart } from 'lucide-react';

export default function WishlistGrid({ wishlist = [] }) {
    const { isWishlisted } = useWishlist();

    const visibleWishlist = (wishlist || []).filter((item) => {
        const product = item?.product || item;
        if (!product?.id) return false;
        const variantId = item?.variant?.id ?? null;
        return isWishlisted(product.id, variantId);
    });

    if (visibleWishlist.length === 0) {
        return (
            <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-12 text-center shadow-xs">
                <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-500 border border-rose-200/80 flex items-center justify-center mx-auto mb-3">
                    <Heart className="w-6 h-6" />
                </div>
                <h3 className="font-display font-semibold text-base text-stone-900">Your wishlist is empty</h3>
                <p className="text-xs text-stone-500 mt-1">Explore our catalog and tap the heart icon to save favorite items.</p>
                <Link
                    href="/"
                    className="inline-block mt-4 px-4 py-2 bg-[#14532D] hover:bg-[#0D351D] text-white font-bold rounded-xl text-xs transition shadow-xs"
                >
                    Browse Catalog
                </Link>
            </div>
        );
    }

    return (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {visibleWishlist.map((item) => {
                if (item?.variant && item?.product) {
                    return (
                        <ProductCard
                            key={`${item.id}-${item.variant.id}`}
                            product={item.product}
                            variant={item.variant}
                        />
                    );
                }

                const product = item?.product || item;
                if (!product?.id) return null;

                return <ProductCard key={item?.id || product.id} product={product} />;
            })}
        </div>
    );
}
