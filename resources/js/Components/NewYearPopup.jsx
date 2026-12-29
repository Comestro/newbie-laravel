import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePage } from '@inertiajs/react';
import { ArrowRight, X } from 'lucide-react';

// In-memory per-page-load flag: stays dismissed across internal Inertia navigations,
// but shows again on a full browser reload while the campaign is active.
let dismissedForCurrentLoad = false;

const MAX_TIMEOUT_MS = 2_147_483_647;

export default function NewYearPopup() {
    const { newYearPopup, businessConfig = {} } = usePage().props;
    const isCampaignActive = Boolean(newYearPopup?.active);

    const [open, setOpen] = useState(false);
    const [entered, setEntered] = useState(false);

    const dialogRef = useRef(null);
    const primaryButtonRef = useRef(null);
    const previousFocusRef = useRef(null);

    const dismiss = useCallback(() => {
        dismissedForCurrentLoad = true;
        setEntered(false);
        setOpen(false);
    }, []);

    // Open once per full page load when the server says the campaign is active
    useEffect(() => {
        if (!isCampaignActive || dismissedForCurrentLoad) {
            setOpen(false);
            setEntered(false);
            return;
        }

        previousFocusRef.current = document.activeElement;
        setOpen(true);

        const frameId = window.requestAnimationFrame(() => {
            setEntered(true);
            primaryButtonRef.current?.focus({ preventScroll: true });
        });

        return () => window.cancelAnimationFrame(frameId);
    }, [isCampaignActive]);

    // Auto-dismiss if the visitor keeps the tab open across the exact IST expiration boundary
    useEffect(() => {
        if (!open || !newYearPopup?.expiresAt) return;

        const expiresAtMs = Date.parse(newYearPopup.expiresAt);
        if (Number.isNaN(expiresAtMs)) return;

        const serverNowMs = newYearPopup.serverNow ? Date.parse(newYearPopup.serverNow) : Date.now();
        const clockSkewMs = Number.isNaN(serverNowMs) ? 0 : serverNowMs - Date.now();
        const remainingMs = expiresAtMs - (Date.now() + clockSkewMs);

        if (remainingMs <= 0) {
            dismiss();
            return;
        }

        if (remainingMs > MAX_TIMEOUT_MS) {
            return;
        }

        const expiryTimer = window.setTimeout(dismiss, remainingMs);
        return () => window.clearTimeout(expiryTimer);
    }, [open, newYearPopup?.expiresAt, newYearPopup?.serverNow, dismiss]);

    // Lock background scrolling and handle Escape / Tab focus trap while open
    useEffect(() => {
        if (!open) return;

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                dismiss();
                return;
            }

            if (e.key === 'Tab' && dialogRef.current) {
                const focusables = dialogRef.current.querySelectorAll(
                    'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
                );
                if (focusables.length === 0) return;

                const first = focusables[0];
                const last = focusables[focusables.length - 1];

                if (e.shiftKey && document.activeElement === first) {
                    e.preventDefault();
                    last.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                    e.preventDefault();
                    first.focus();
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener('keydown', handleKeyDown);
            if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
                previousFocusRef.current.focus({ preventScroll: true });
            }
        };
    }, [open, dismiss]);

    if (!open || typeof document === 'undefined') {
        return null;
    }

    const storeName = businessConfig?.store_name || 'Newbie Services';

    return createPortal(
        <div
            className={`fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 lg:p-8 bg-neutral-950/45 backdrop-blur-[3.5px] transition-opacity duration-250 ease-out motion-reduce:transition-none ${
                entered ? 'opacity-100' : 'opacity-0'
            }`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-year-popup-title"
            aria-describedby="new-year-popup-desc"
            onClick={dismiss}
        >
            <div
                ref={dialogRef}
                className={`relative w-[92vw] lg:w-[89vw] max-w-[1440px] max-h-[90dvh] lg:h-[80vh] lg:max-h-[85dvh] overflow-y-auto scrollbar-none overflow-x-hidden rounded-[22px] bg-gradient-to-br from-[#2A0E5C] via-[#3B1378] to-[#4C1D95] text-white transition-all duration-250 ease-out motion-reduce:transition-none motion-reduce:scale-100 flex items-center ${
                    entered ? 'opacity-100 scale-100' : 'opacity-0 scale-[0.98]'
                }`}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Subtle abstract celebration arcs & minimal stars */}
                <svg
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full opacity-20"
                    viewBox="0 0 1440 800"
                    preserveAspectRatio="xMidYMid slice"
                    fill="none"
                >
                    <circle cx="340" cy="400" r="240" stroke="#F3D58D" strokeWidth="1" strokeDasharray="6 10" />
                    <circle cx="340" cy="400" r="340" stroke="#DDD6FE" strokeWidth="0.75" strokeOpacity="0.45" />
                    <path d="M165 160L168 169L177 172L168 175L165 184L162 175L153 172L162 169L165 160Z" fill="#F3D58D" />
                    <path d="M560 190L562.5 197.5L570 200L562.5 202.5L560 210L557.5 202.5L550 200L557.5 197.5L560 190Z" fill="#F3D58D" />
                    <path d="M210 610L212.5 617.5L220 620L212.5 622.5L210 630L207.5 622.5L200 620L207.5 617.5L210 610Z" fill="#F3D58D" />
                    <path d="M1260 140L1262.5 147.5L1270 150L1262.5 152.5L1260 160L1257.5 152.5L1250 150L1257.5 147.5L1260 140Z" fill="#F3D58D" />
                    <circle cx="430" cy="135" r="2" fill="#F3D58D" />
                    <circle cx="110" cy="390" r="2" fill="#DDD6FE" />
                    <circle cx="1310" cy="630" r="2" fill="#F3D58D" />
                </svg>

                {/* Top-right Close Button */}
                <button
                    type="button"
                    onClick={dismiss}
                    aria-label="Close New Year modal"
                    className="absolute top-4 right-4 sm:top-6 sm:right-6 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white/90 hover:bg-white/20 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F3D58D] transition cursor-pointer"
                >
                    <X className="w-5 h-5" />
                </button>

                {/* Unified Two-Column Content */}
                <div className="relative w-full px-6 py-10 sm:px-10 sm:py-12 lg:px-16 lg:py-14 xl:px-20">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-14 items-center">
                        {/* Left Section: Celebration Visual */}
                        <div className="lg:col-span-6 flex flex-col items-center lg:items-start text-center lg:text-left">
                            <p className="text-xs sm:text-sm font-semibold uppercase tracking-[0.28em] text-[#F3D58D]">
                                HAPPY NEW YEAR
                            </p>

                            <div
                                className="mt-3 sm:mt-4 text-[72px] sm:text-[104px] md:text-[120px] lg:text-[138px] xl:text-[168px] 2xl:text-[192px] font-black tracking-tight leading-[0.88] text-[#F3D58D] select-none"
                                aria-label="2027"
                            >
                                2027
                            </div>
                        </div>

                        {/* Right Section: Welcome Message */}
                        <div className="lg:col-span-6 flex flex-col items-center lg:items-start text-center lg:text-left">
                            <div className="inline-flex items-center rounded-xl bg-white px-4 py-2">
                                <img
                                    src="/logo.png"
                                    alt={storeName}
                                    width="148"
                                    height="32"
                                    className="h-6 sm:h-7 w-auto"
                                />
                            </div>

                            <h2
                                id="new-year-popup-title"
                                className="mt-6 sm:mt-7 text-2xl sm:text-4xl xl:text-[42px] font-bold tracking-tight text-white leading-[1.15]"
                            >
                                A Fresh Start.
                                <br />
                                A Happier You.
                            </h2>

                            <div
                                id="new-year-popup-desc"
                                className="mt-4 sm:mt-5 max-w-lg space-y-3 text-sm sm:text-base xl:text-[17px] text-purple-100/90 leading-relaxed"
                            >
                                <p>
                                    May 2027 bring you and your family good health, happiness, prosperity, and countless fresh beginnings.
                                </p>
                                <p className="text-purple-200/80">
                                    Thank you for making Newbie Services a part of your everyday life.
                                </p>
                            </div>

                            <div className="mt-7 sm:mt-8 w-full sm:w-auto">
                                <button
                                    ref={primaryButtonRef}
                                    type="button"
                                    onClick={dismiss}
                                    className="inline-flex w-full sm:w-auto items-center justify-center gap-2.5 rounded-xl bg-[#F3D58D] hover:bg-[#F7DF9F] px-7 py-3.5 text-sm sm:text-base font-semibold text-[#2A0E5C] focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#3B1378] transition cursor-pointer"
                                >
                                    <span>Start Shopping</span>
                                    <ArrowRight className="w-4 h-4" />
                                </button>
                            </div>

                            <p className="mt-6 sm:mt-8 text-xs sm:text-sm text-purple-200/75 leading-relaxed">
                                With love,
                                <br />
                                <span className="font-medium text-purple-100">Team Newbie Services</span>
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
}
