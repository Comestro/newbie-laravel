import React, { useEffect } from 'react';
import { Trash2, AlertTriangle, Info, CheckCircle2, X } from 'lucide-react';

export default function ConfirmModal({
    isOpen = false,
    title = 'Confirm Action',
    message = 'Are you sure you want to proceed?',
    confirmText = 'Delete',
    cancelText = 'Cancel',
    variant = 'danger', // 'danger' | 'warning' | 'primary' | 'success'
    loading = false,
    onConfirm,
    onClose,
    onCancel,
}) {
    const handleClose = onClose || onCancel;

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape' && isOpen && !loading) {
                handleClose?.();
            }
        };

        if (isOpen) {
            window.addEventListener('keydown', handleKeyDown);
            document.body.style.overflow = 'hidden';
        }

        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            document.body.style.overflow = 'unset';
        };
    }, [isOpen, loading, handleClose]);

    if (!isOpen) return null;

    const isDanger = variant === 'danger';
    const isWarning = variant === 'warning';
    const isSuccess = variant === 'success';

    const getIcon = () => {
        if (isDanger) return <Trash2 className="w-5 h-5" />;
        if (isWarning) return <AlertTriangle className="w-5 h-5" />;
        if (isSuccess) return <CheckCircle2 className="w-5 h-5" />;
        return <Info className="w-5 h-5" />;
    };

    const getIconClasses = () => {
        if (isDanger) return 'bg-rose-50 text-rose-600 border border-rose-200/80';
        if (isWarning) return 'bg-amber-50 text-amber-700 border border-amber-200/80';
        if (isSuccess) return 'bg-emerald-50 text-emerald-800 border border-emerald-200/80';
        return 'bg-[#EDF5F0] text-[#14532D] border border-[#D5E8DC]';
    };

    const getConfirmButtonClasses = () => {
        if (isDanger) return 'bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white';
        if (isWarning) return 'bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white';
        if (isSuccess) return 'bg-[#14532D] hover:bg-[#0D351D] active:bg-[#082313] text-white';
        return 'bg-[#14532D] hover:bg-[#0D351D] active:bg-[#082313] text-white';
    };

    return (
        <div className="fixed inset-0 z-50 overflow-y-auto">
            {/* Backdrop */}
            <div
                className="fixed inset-0 bg-stone-950/45 backdrop-blur-xs transition-opacity"
                onClick={!loading ? handleClose : undefined}
                aria-hidden="true"
            />

            {/* Modal Dialog */}
            <div className="flex min-h-full items-center justify-center p-4 text-center">
                <div
                    className="relative w-full max-w-md transform overflow-hidden rounded-2xl bg-[#FFFDF9] p-6 text-left shadow-2xl transition-all border border-[#E6DFD3]"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="confirm-modal-title"
                >
                    {/* Close 'X' Button */}
                    <button
                        type="button"
                        onClick={handleClose}
                        disabled={loading}
                        className="absolute right-4 top-4 rounded-lg p-1 text-stone-400 hover:text-stone-700 hover:bg-[#F4EFE6] transition disabled:opacity-50"
                        aria-label="Close"
                    >
                        <X className="w-4 h-4" />
                    </button>

                    <div className="flex items-start gap-4">
                        {/* Status Icon */}
                        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${getIconClasses()}`}>
                            {getIcon()}
                        </div>

                        {/* Title and Message */}
                        <div className="flex-1 pr-6">
                            <h3
                                id="confirm-modal-title"
                                className="text-base font-bold text-stone-900 leading-snug font-ui"
                            >
                                {title}
                            </h3>
                            <div className="mt-1.5 text-xs leading-relaxed text-stone-500">
                                {typeof message === 'string' ? <p>{message}</p> : message}
                            </div>
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="mt-6 flex items-center justify-end gap-2.5">
                        <button
                            type="button"
                            onClick={handleClose}
                            disabled={loading}
                            className="px-4 py-2 text-xs font-semibold text-stone-600 hover:text-stone-900 bg-[#F4EFE6] hover:bg-[#EBE3D5] rounded-xl transition disabled:opacity-50"
                        >
                            {cancelText}
                        </button>
                        <button
                            type="button"
                            onClick={onConfirm}
                            disabled={loading}
                            className={`px-4 py-2 text-xs font-semibold rounded-xl shadow-xs transition flex items-center gap-1.5 disabled:opacity-60 ${getConfirmButtonClasses()}`}
                        >
                            {loading && (
                                <span className="inline-block w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            )}
                            <span>{confirmText}</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

