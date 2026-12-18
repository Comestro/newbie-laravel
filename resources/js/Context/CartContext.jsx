import React, { createContext, useContext, useEffect, useSyncExternalStore } from 'react';
import { usePage } from '@inertiajs/react';
import axios from 'axios';
import toast from 'react-hot-toast';

// Reactive store for cart drawer visibility & optimistic cart state across components
let isCartOpenState = false;
let cartSnapshot = {};
let addingVariantsSnapshot = {};
let lastServerSignature = '';
let pendingRequests = 0;
const listeners = new Set();

function emitChange() {
    for (const listener of listeners) {
        listener();
    }
}

function setCartSnapshot(nextCart) {
    cartSnapshot = nextCart && typeof nextCart === 'object' ? nextCart : {};
    emitChange();
}

function setAddingVariant(variantId, isAdding) {
    const key = String(variantId);
    if (isAdding) {
        addingVariantsSnapshot = { ...addingVariantsSnapshot, [key]: true };
    } else {
        const next = { ...addingVariantsSnapshot };
        delete next[key];
        addingVariantsSnapshot = next;
    }
    emitChange();
}

const cartDrawerStore = {
    isOpen: () => isCartOpenState,
    setOpen: (open) => {
        if (isCartOpenState !== open) {
            isCartOpenState = open;
            emitChange();
        }
    },
    getCart: () => cartSnapshot,
    getAddingVariants: () => addingVariantsSnapshot,
    subscribe: (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
    },
};

const CartContext = createContext(null);

export function useCartState() {
    let pageProps = {};
    try {
        pageProps = usePage()?.props || {};
    } catch {
        pageProps = {};
    }

    const serverCart = pageProps.cart || {};
    const serverSignature = JSON.stringify(serverCart);

    useEffect(() => {
        if (pendingRequests === 0 && serverSignature !== lastServerSignature) {
            lastServerSignature = serverSignature;
            setCartSnapshot(serverCart);
        }
    }, [serverSignature]);

    const isCartOpen = useSyncExternalStore(
        cartDrawerStore.subscribe,
        cartDrawerStore.isOpen,
        () => false
    );

    const storeCart = useSyncExternalStore(
        cartDrawerStore.subscribe,
        cartDrawerStore.getCart,
        () => serverCart
    );

    const addingVariants = useSyncExternalStore(
        cartDrawerStore.subscribe,
        cartDrawerStore.getAddingVariants,
        () => ({})
    );

    const cart = lastServerSignature === '' ? serverCart : storeCart;
    const items = Object.values(cart || {});
    const itemCount = items.reduce((sum, item) => sum + (Number(item?.quantity) || 1), 0);
    const subtotal = items.reduce((sum, item) => sum + ((Number(item?.price) || 0) * (Number(item?.quantity) || 1)), 0);

    const openCart = () => cartDrawerStore.setOpen(true);
    const closeCart = () => cartDrawerStore.setOpen(false);

    const syncFromResponse = (nextCart) => {
        const normalized = nextCart && typeof nextCart === 'object' ? nextCart : {};
        lastServerSignature = JSON.stringify(normalized);
        setCartSnapshot(normalized);
    };

    const handleCartError = (error, prevCart, fallbackMessage) => {
        const serverReturnedCart = error?.response?.data?.cart;
        if (serverReturnedCart && typeof serverReturnedCart === 'object') {
            syncFromResponse(serverReturnedCart);
        } else {
            setCartSnapshot(prevCart);
        }
        toast.error(error?.response?.data?.message || fallbackMessage);
    };

    const addToCart = async (variantId, quantity = 1) => {
        const prevCart = { ...cart };
        const key = String(variantId);
        if (addingVariantsSnapshot[key]) {
            return;
        }

        if (prevCart[key]) {
            const existing = prevCart[key];
            const nextQty = (Number(existing.quantity) || 0) + Number(quantity || 1);
            setCartSnapshot({
                ...prevCart,
                [key]: { ...existing, quantity: nextQty },
            });
        }

        pendingRequests += 1;
        setAddingVariant(key, true);
        try {
            const { data } = await axios.post(
                '/cart/add',
                { variant_id: variantId, quantity },
                { headers: { Accept: 'application/json' } }
            );
            if (data?.cart) {
                syncFromResponse(data.cart);
            }
            toast.success('Added to cart!');
        } catch (error) {
            handleCartError(error, prevCart, 'Could not add to cart.');
        } finally {
            setAddingVariant(key, false);
            pendingRequests = Math.max(0, pendingRequests - 1);
        }
    };

    const updateQuantity = async (variantId, change) => {
        const prevCart = { ...cart };
        const key = String(variantId);
        const existing = prevCart[key];

        if (existing) {
            const nextQty = (Number(existing.quantity) || 0) + Number(change || 0);
            if (nextQty <= 0) {
                const nextCart = { ...prevCart };
                delete nextCart[key];
                setCartSnapshot(nextCart);
            } else {
                setCartSnapshot({
                    ...prevCart,
                    [key]: { ...existing, quantity: nextQty },
                });
            }
        }

        pendingRequests += 1;
        try {
            const { data } = await axios.post(
                '/cart/update',
                { variant_id: variantId, change },
                { headers: { Accept: 'application/json' } }
            );
            if (data?.cart) {
                syncFromResponse(data.cart);
            }
        } catch (error) {
            handleCartError(error, prevCart, 'Could not update cart.');
        } finally {
            pendingRequests = Math.max(0, pendingRequests - 1);
        }
    };

    const removeFromCart = async (variantId) => {
        const prevCart = { ...cart };
        const nextCart = { ...prevCart };
        delete nextCart[String(variantId)];
        setCartSnapshot(nextCart);

        pendingRequests += 1;
        try {
            const { data } = await axios.post(
                '/cart/remove',
                { variant_id: variantId },
                { headers: { Accept: 'application/json' } }
            );
            if (data?.cart) {
                syncFromResponse(data.cart);
            }
            if (data?.message) {
                toast.success(data.message);
            }
        } catch (error) {
            handleCartError(error, prevCart, 'Could not remove item.');
        } finally {
            pendingRequests = Math.max(0, pendingRequests - 1);
        }
    };

    const clearCart = async () => {
        const prevCart = { ...cart };
        setCartSnapshot({});

        pendingRequests += 1;
        try {
            const { data } = await axios.post(
                '/cart/clear',
                {},
                { headers: { Accept: 'application/json' } }
            );
            if (data?.cart) {
                syncFromResponse(data.cart);
            }
        } catch (error) {
            handleCartError(error, prevCart, 'Could not clear cart.');
        } finally {
            pendingRequests = Math.max(0, pendingRequests - 1);
        }
    };

    return {
        cart,
        items,
        itemCount,
        subtotal,
        isCartOpen,
        openCart,
        closeCart,
        addToCart,
        isAddingVariant: (variantId) => Boolean(addingVariants[String(variantId)]),
        updateQuantity,
        removeFromCart,
        clearCart,
    };
}

export function CartProvider({ children }) {
    const cartData = useCartState();
    return (
        <CartContext.Provider value={cartData}>
            {children}
        </CartContext.Provider>
    );
}

export function useCart() {
    const context = useContext(CartContext);
    if (!context) {
        throw new Error('useCart must be used within a CartProvider');
    }
    return context;
}
