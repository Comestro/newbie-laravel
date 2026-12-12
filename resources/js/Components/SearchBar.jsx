import React, { useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';

export default function SearchBar({
    value,
    onChange,
    onSearch,
    onSubmit,
    onClear,
    debounceMs = 300,
    placeholder = 'Search...',
    className = 'w-full sm:w-72',
    inputClassName = '',
    size = 'sm',
}) {
    const isMd = size === 'md';
    const hasValue = Boolean(value);
    const timerRef = useRef(null);
    const lastTypedRef = useRef(value);

    useEffect(() => {
        return () => {
            if (timerRef.current) clearTimeout(timerRef.current);
        };
    }, []);

    // Cancel any pending debounce only when value is cleared externally (e.g., page navigation)
    useEffect(() => {
        if (!value && lastTypedRef.current !== value && timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
        lastTypedRef.current = value;
    }, [value]);

    const handleChange = (e) => {
        const nextValue = e.target.value;
        lastTypedRef.current = nextValue;
        onChange?.(nextValue);

        if (onSearch) {
            if (timerRef.current) clearTimeout(timerRef.current);
            timerRef.current = setTimeout(() => {
                onSearch(nextValue);
            }, debounceMs);
        }
    };

    const handleClear = () => {
        if (timerRef.current) clearTimeout(timerRef.current);
        lastTypedRef.current = '';
        onChange?.('');
        onSearch?.('');
        onClear?.();
    };

    const handleFormSubmit = (e) => {
        e.preventDefault();
        if (timerRef.current) clearTimeout(timerRef.current);
        if (onSubmit) {
            onSubmit(e);
        } else {
            onSearch?.(value);
        }
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && !onSubmit && onSearch) {
            e.preventDefault();
            if (timerRef.current) clearTimeout(timerRef.current);
            onSearch(value);
        }
    };

    const content = (
        <>
            <Search
                className={`text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${
                    isMd ? 'w-4 h-4 left-3.5' : 'w-3.5 h-3.5'
                }`}
            />
            <input
                type="text"
                value={value}
                onChange={handleChange}
                onKeyDown={handleKeyDown}
                placeholder={placeholder}
                className={`w-full rounded-xl border border-[#E6DFD3] text-stone-900 placeholder-stone-400 focus:outline-none focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/15 transition ${
                    isMd
                        ? 'pl-10 py-2 text-sm bg-[#FAF7F2] focus:bg-white'
                        : 'pl-8 py-1.5 text-xs bg-white'
                } ${hasValue ? 'pr-8' : 'pr-3.5'} ${inputClassName}`}
            />
            {hasValue && (
                <button
                    type="button"
                    onClick={handleClear}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                    aria-label="Clear search"
                >
                    <X className="w-3.5 h-3.5" />
                </button>
            )}
        </>
    );

    if (onSubmit) {
        return (
            <form onSubmit={handleFormSubmit} className={`relative ${className}`}>
                {content}
            </form>
        );
    }

    return <div className={`relative ${className}`}>{content}</div>;
}
