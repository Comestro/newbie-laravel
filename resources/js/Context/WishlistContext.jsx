import { useEffect, useSyncExternalStore } from 'react';
import { usePage } from '@inertiajs/react';
import axios from 'axios';
import toast from 'react-hot-toast';

let snapshot = {
    productIds: [],
    variantIds: [],
};
let lastServerSignature = '';
const pendingKeys = new Set();
const listeners = new Set();

function emitChange() {
    for (const listener of listeners) {
        listener();
    }
}

function normalizeIds(ids) {
    if (!Array.isArray(ids)) return [];
    return ids.map((id) => Number(id)).filter((id) => Number.isFinite(id));
}

function setStoreIds(productIds, variantIds) {
    snapshot = {
        productIds: normalizeIds(productIds),
        variantIds: normalizeIds(variantIds),
    };
    emitChange();
}

const wishlistStore = {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
    },
};

export function useWishlist() {
    let pageProps = {};
    try {
        pageProps = usePage()?.props || {};
    } catch {
        pageProps = {};
    }

    const serverProductIds = normalizeIds(pageProps.wishlistProductIds);
    const serverVariantIds = normalizeIds(pageProps.wishlistVariantIds);
    const serverSignature = `${serverProductIds.join(',')}|${serverVariantIds.join(',')}`;

    useEffect(() => {
        if (pendingKeys.size === 0 && serverSignature !== lastServerSignature) {
            lastServerSignature = serverSignature;
            setStoreIds(serverProductIds, serverVariantIds);
        }
    }, [serverSignature]);

    const state = useSyncExternalStore(
        wishlistStore.subscribe,
        wishlistStore.getSnapshot,
        () => snapshot
    );

    const productIds = lastServerSignature === '' ? serverProductIds : state.productIds;
    const variantIds = lastServerSignature === '' ? serverVariantIds : state.variantIds;

    const isWishlisted = (productId, variantId = null) => {
        if (variantId) {
            return variantIds.includes(Number(variantId));
        }
        return productIds.includes(Number(productId));
    };

    const wishlistCount = variantIds.length > 0 ? variantIds.length : productIds.length;

    const toggleWishlist = async (productId, variantId = null) => {
        const key = `${productId}:${variantId ?? 'product'}`;
        if (pendingKeys.has(key)) {
            return;
        }

        const prevProductIds = [...productIds];
        const prevVariantIds = [...variantIds];

        let nextProductIds = [...prevProductIds];
        let nextVariantIds = [...prevVariantIds];

        if (variantId) {
            const vId = Number(variantId);
            if (nextVariantIds.includes(vId)) {
                nextVariantIds = nextVariantIds.filter((id) => id !== vId);
            } else {
                nextVariantIds.push(vId);
            }
        } else {
            const pId = Number(productId);
            if (nextProductIds.includes(pId)) {
                nextProductIds = nextProductIds.filter((id) => id !== pId);
            } else {
                nextProductIds.push(pId);
            }
        }

        pendingKeys.add(key);
        setStoreIds(nextProductIds, nextVariantIds);

        try {
            const url = typeof route === 'function'
                ? route('wishlist.toggle', productId)
                : `/wishlist/${productId}/toggle`;

            const { data } = await axios.post(
                url,
                { variant_id: variantId },
                { headers: { Accept: 'application/json' } }
            );

            const syncedProducts = normalizeIds(data?.wishlistProductIds ?? nextProductIds);
            const syncedVariants = normalizeIds(data?.wishlistVariantIds ?? nextVariantIds);
            lastServerSignature = `${syncedProducts.join(',')}|${syncedVariants.join(',')}`;
            setStoreIds(syncedProducts, syncedVariants);

            if (data?.message) {
                toast.success(data.message);
            }
        } catch {
            setStoreIds(prevProductIds, prevVariantIds);
            toast.error('Could not update wishlist. Please try again.');
        } finally {
            pendingKeys.delete(key);
        }
    };

    return {
        wishlistProductIds: productIds,
        wishlistVariantIds: variantIds,
        wishlistCount,
        isWishlisted,
        toggleWishlist,
    };
}

