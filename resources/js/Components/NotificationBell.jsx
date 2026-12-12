import React, { useEffect, useRef, useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import toast from 'react-hot-toast';
import { Bell, CheckCheck, Package, ShieldCheck } from 'lucide-react';

export default function NotificationBell({ compact = false }) {
    const { auth, notifications } = usePage().props;
    const userId = auth?.user?.id;

    const [items, setItems] = useState(notifications?.items || []);
    const [unreadCount, setUnreadCount] = useState(notifications?.unread_count || 0);
    const [open, setOpen] = useState(false);
    const dropdownRef = useRef(null);
    const seenIdsRef = useRef(new Set((notifications?.items || []).map((item) => item.id)));
    const lastUserIdRef = useRef(userId);

    useEffect(() => {
        const nextItems = notifications?.items || [];
        if (lastUserIdRef.current !== userId) {
            seenIdsRef.current = new Set(nextItems.map((item) => item.id));
            lastUserIdRef.current = userId;
        } else {
            nextItems.forEach((item) => seenIdsRef.current.add(item.id));
        }

        setItems(nextItems);
        setUnreadCount(notifications?.unread_count || 0);
    }, [notifications, userId]);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        if (!userId) return;

        let active = true;
        let controller = null;

        const pollNotifications = async () => {
            if (!active || document.visibilityState === 'hidden') return;

            controller?.abort();
            controller = new AbortController();

            try {
                const response = await fetch('/notifications', {
                    credentials: 'same-origin',
                    headers: {
                        Accept: 'application/json',
                        'X-Requested-With': 'XMLHttpRequest',
                    },
                    signal: controller.signal,
                });

                if (!response.ok || !active) return;

                const data = await response.json();
                const nextItems = Array.isArray(data?.items) ? data.items : [];

                nextItems.forEach((item) => {
                    if (!seenIdsRef.current.has(item.id)) {
                        seenIdsRef.current.add(item.id);
                        if (!item.read_at) {
                            toast.success(
                                item.data?.message || item.data?.title || 'New notification'
                            );
                        }
                    }
                });

                setItems(nextItems);
                setUnreadCount(data?.unread_count ?? 0);
            } catch (error) {
                if (error?.name !== 'AbortError') {
                    // Ignore transient polling failures
                }
            }
        };

        const intervalId = setInterval(pollNotifications, 20000);
        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                pollNotifications();
            }
        };
        document.addEventListener('visibilitychange', handleVisibilityChange);

        return () => {
            active = false;
            controller?.abort();
            clearInterval(intervalId);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, [userId]);

    if (!userId) return null;

    const handleNotificationClick = (item) => {
        setOpen(false);
        const targetUrl = item.data?.url || '/';

        if (!item.read_at) {
            router.post(`/notifications/${item.id}/read`, {}, {
                preserveScroll: true,
                onSuccess: () => router.visit(targetUrl),
            });
        } else {
            router.visit(targetUrl);
        }
    };

    const handleMarkAllRead = () => {
        router.post('/notifications/read-all', {}, { preserveScroll: true });
    };

    const getIcon = (type) => {
        if (type?.includes('order')) {
            return <Package className="w-4 h-4" />;
        }
        return <ShieldCheck className="w-4 h-4" />;
    };

    return (
        <div className="relative" ref={dropdownRef}>
            <button
                type="button"
                onClick={() => setOpen((prev) => !prev)}
                className={
                    compact
                        ? 'relative p-2 text-stone-600 hover:text-[#14532D] hover:bg-[#F4EFE6] rounded-xl transition cursor-pointer'
                        : 'relative p-2 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] hover:bg-[#F4EFE6] text-stone-600 hover:text-[#14532D] transition cursor-pointer'
                }
                aria-label="Notifications"
            >
                <Bell className={compact ? 'w-5 h-5' : 'w-4 h-4'} />
                {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 bg-amber-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-4 text-center leading-none shadow-2xs">
                        {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                )}
            </button>

            {open && (
                <div className="fixed inset-x-3 top-14 sm:inset-auto sm:absolute sm:right-0 sm:top-full sm:mt-2 sm:w-96 bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] shadow-xl z-50 overflow-hidden">
                    <div className="px-4 py-3 border-b border-[#EFE9DE] flex items-center justify-between bg-[#FAF7F2]/60">
                        <span className="text-xs font-bold text-stone-900">
                            Notifications {unreadCount > 0 && `(${unreadCount} unread)`}
                        </span>
                        {unreadCount > 0 && (
                            <button
                                type="button"
                                onClick={handleMarkAllRead}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#14532D] hover:text-[#0D351D] cursor-pointer"
                            >
                                <CheckCheck className="w-3.5 h-3.5" />
                                <span>Mark all read</span>
                            </button>
                        )}
                    </div>

                    <div className="max-h-80 overflow-y-auto divide-y divide-[#EFE9DE]">
                        {items.length === 0 ? (
                            <div className="py-8 text-center text-xs text-stone-400">
                                No notifications yet.
                            </div>
                        ) : (
                            items.map((item) => {
                                const isUnread = !item.read_at;
                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => handleNotificationClick(item)}
                                        className={`w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-[#FAF7F2] transition cursor-pointer ${
                                            isUnread ? 'bg-[#EDF5F0]/60' : 'bg-[#FFFDF9]'
                                        }`}
                                    >
                                        <div className="w-8 h-8 rounded-xl bg-[#EDF5F0] text-[#14532D] flex items-center justify-center shrink-0 mt-0.5 border border-[#D5E8DC]">
                                            {getIcon(item.data?.type)}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between gap-2">
                                                <p className="text-xs font-bold text-stone-900 truncate">
                                                    {item.data?.title || 'Notification'}
                                                </p>
                                                {isUnread && (
                                                    <span className="w-2 h-2 rounded-full bg-[#14532D] shrink-0" />
                                                )}
                                            </div>
                                            <p className="text-[11px] text-stone-600 mt-0.5 leading-snug">
                                                {item.data?.message}
                                            </p>
                                            <span className="text-[10px] text-stone-400 mt-1 block">
                                                {item.created_at}
                                            </span>
                                        </div>
                                    </button>
                                );
                            })
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

