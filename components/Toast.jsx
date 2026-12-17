"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, XCircle, Info, X } from "lucide-react";

const ToastCtx = createContext(null);

export function useToast() {
    return useContext(ToastCtx);
}

export function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([]);

    const dismiss = useCallback((id) => {
        setToasts((t) => t.filter((x) => x.id !== id));
    }, []);

    const push = useCallback(
        (message, type = "success") => {
            const id = Math.random().toString(36).slice(2);
            setToasts((t) => [...t, { id, message, type }]);
            setTimeout(() => dismiss(id), 4000);
        },
        [dismiss]
    );

    const api = {
        success: (m) => push(m, "success"),
        error: (m) => push(m, "error"),
        info: (m) => push(m, "info"),
    };

    const icons = {
        success: <CheckCircle2 className="h-4 w-4 text-emerald-500" />,
        error: <XCircle className="h-4 w-4 text-rose-500" />,
        info: <Info className="h-4 w-4 text-sky-500" />,
    };

    return (
        <ToastCtx.Provider value={api}>
            {children}
            <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2">
                {toasts.map((t) => (
                    <div
                        key={t.id}
                        className="pointer-events-auto flex items-start gap-3 rounded-xl border border-slate-200/70 bg-white p-3 shadow-lg shadow-slate-900/5 animate-[toast-in_0.2s_ease-out]"
                    >
                        <div className="mt-0.5">{icons[t.type]}</div>
                        <p className="flex-1 text-sm text-slate-700">
                            {t.message}
                        </p>
                        <button
                            onClick={() => dismiss(t.id)}
                            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                            aria-label="Dismiss"
                        >
                            <X className="h-3.5 w-3.5" />
                        </button>
                    </div>
                ))}
            </div>
            <style jsx global>{`
                @keyframes toast-in {
                    from {
                        opacity: 0;
                        transform: translateY(8px) scale(0.98);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0) scale(1);
                    }
                }
            `}</style>
        </ToastCtx.Provider>
    );
}