"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Loader2, X } from "lucide-react";

export default function ConfirmDialog({
    open,
    title = "Are you sure?",
    description,
    confirmLabel = "Confirm",
    cancelLabel = "Cancel",
    tone = "danger",
    loading = false,
    onConfirm,
    onCancel,
}) {
    const [mounted, setMounted] = useState(false);
    const [portalReady, setPortalReady] = useState(false);
    const cancelRef = useRef(null);

    useEffect(() => {
        setPortalReady(true);
    }, []);

    useEffect(() => {
        if (open) requestAnimationFrame(() => setMounted(true));
        else setMounted(false);
    }, [open]);

    useEffect(() => {
        if (!open) return;
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        cancelRef.current?.focus();
        const onKey = (e) => {
            if (e.key === "Escape" && !loading) onCancel?.();
        };
        window.addEventListener("keydown", onKey);
        return () => {
            document.body.style.overflow = prev;
            window.removeEventListener("keydown", onKey);
        };
    }, [open, loading, onCancel]);

    if (!open || !portalReady) return null;

    const toneStyles = {
        danger: {
            iconBg: "bg-rose-50",
            iconColor: "text-rose-600",
            confirm: "bg-rose-600 hover:bg-rose-700 focus-visible:ring-rose-500/30",
        },
        warning: {
            iconBg: "bg-amber-50",
            iconColor: "text-amber-600",
            confirm: "bg-amber-600 hover:bg-amber-700 focus-visible:ring-amber-500/30",
        },
        default: {
            iconBg: "bg-slate-100",
            iconColor: "text-slate-600",
            confirm: "bg-slate-900 hover:bg-slate-800 focus-visible:ring-slate-500/30",
        },
    }[tone] || {};

    const dialog = (
        <div
            className="fixed inset-0 z-[200] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
        >
            <div
                onClick={() => !loading && onCancel?.()}
                className={`absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity duration-200 ${mounted ? "opacity-100" : "opacity-0"
                    }`}
            />

            <div
                className={`relative w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-900/5 transition-all duration-200 ${mounted ? "scale-100 opacity-100" : "scale-95 opacity-0"
                    }`}
            >
                <button
                    onClick={() => !loading && onCancel?.()}
                    disabled={loading}
                    className="absolute right-3 top-3 inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
                    aria-label="Close"
                >
                    <X className="h-4 w-4" />
                </button>

                <div className="p-6">
                    <div className="flex items-start gap-4">
                        <div
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${toneStyles.iconBg}`}
                        >
                            <AlertTriangle className={`h-5 w-5 ${toneStyles.iconColor}`} />
                        </div>
                        <div className="min-w-0 flex-1">
                            <h3
                                id="confirm-title"
                                className="text-base font-semibold text-slate-900"
                            >
                                {title}
                            </h3>
                            {description && (
                                <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
                                    {description}
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                        <button
                            ref={cancelRef}
                            onClick={onCancel}
                            disabled={loading}
                            className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-500/10 disabled:opacity-50"
                        >
                            {cancelLabel}
                        </button>
                        <button
                            onClick={onConfirm}
                            disabled={loading}
                            className={`inline-flex h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium text-white shadow-sm transition-all active:scale-[0.98] focus:outline-none focus-visible:ring-4 disabled:opacity-60 ${toneStyles.confirm}`}
                        >
                            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                            {confirmLabel}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );

    return createPortal(dialog, document.body);
}