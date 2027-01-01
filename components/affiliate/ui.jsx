"use client";

export function StatusBadge({ status }) {
    const map = {
        pending: "bg-amber-50 text-amber-700 ring-amber-200",
        approved: "bg-sky-50 text-sky-700 ring-sky-200",
        paid: "bg-emerald-50 text-emerald-700 ring-emerald-200",
        rejected: "bg-rose-50 text-rose-700 ring-rose-200",
        cancelled: "bg-rose-50 text-rose-700 ring-rose-200",
    };
    return (
        <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ring-1 ring-inset ${map[status] || "bg-slate-100 text-slate-600 ring-slate-200"
                }`}
        >
            <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
            {status}
        </span>
    );
}

export function Avatar({ name, email, size = 32 }) {
    const source = (name || email || "?").trim();
    const initials = source
        .split(/\s+/)
        .map((p) => p[0])
        .slice(0, 2)
        .join("")
        .toUpperCase();
    return (
        <div
            className="flex shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-600 ring-1 ring-inset ring-indigo-100"
            style={{ width: size, height: size }}
        >
            {initials || "?"}
        </div>
    );
}

export function EmptyState({ icon: Icon, title, hint }) {
    return (
        <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
            {Icon && (
                <div className="rounded-full bg-slate-100 p-3 text-slate-400">
                    <Icon className="h-5 w-5" />
                </div>
            )}
            <p className="text-sm font-semibold text-slate-700">{title}</p>
            {hint && <p className="max-w-sm text-xs text-slate-500">{hint}</p>}
        </div>
    );
}

export function Skeleton({ className = "" }) {
    return (
        <div className={`animate-pulse rounded-md bg-slate-100 ${className}`} />
    );
}

export function Modal({ open, onClose, children, title, subtitle, footer }) {
    if (!open) return null;
    return (
        <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-4 backdrop-blur-sm sm:items-center"
            onClick={onClose}
        >
            <div
                className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="border-b border-slate-100 px-5 py-4">
                    <h2 className="text-base font-semibold text-slate-900">
                        {title}
                    </h2>
                    {subtitle && (
                        <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
                    )}
                </div>
                <div className="px-5 py-4">{children}</div>
                {footer && (
                    <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3">
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );
}