import React, { useState } from 'react';

export default function GoogleSignInButton({ label = 'Continue with Google' }) {
    const [redirecting, setRedirecting] = useState(false);

    return (
        <div className="space-y-3">
            <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-slate-200/80" />
                <span className="shrink mx-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    or
                </span>
                <div className="flex-grow border-t border-slate-200/80" />
            </div>

            <a
                href="/auth/google/redirect"
                onClick={(e) => {
                    if (redirecting) {
                        e.preventDefault();
                        return;
                    }
                    setRedirecting(true);
                }}
                aria-disabled={redirecting}
                className={`w-full py-2.5 px-4 bg-white hover:bg-slate-50 text-slate-700 font-semibold rounded-xl text-sm border border-slate-200/90 shadow-xs flex items-center justify-center gap-2.5 transition duration-150 ${
                    redirecting ? 'opacity-60 pointer-events-none' : ''
                }`}
            >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                </svg>
                <span>{redirecting ? 'Redirecting to Google...' : label}</span>
            </a>
        </div>
    );
}
