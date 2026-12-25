"use client";

export default function AffiliateSwitch({ active, onToggle, disabled }) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={active}
            disabled={disabled}
            onClick={onToggle}
            className={`inline-flex h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors ${active
                    ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                } disabled:opacity-50`}
        >
            <span
                className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${active ? "bg-indigo-500" : "bg-slate-300"
                    }`}
            >
                <span
                    className={`inline-block h-3 w-3 transform rounded-full bg-white shadow transition-transform ${active ? "translate-x-3.5" : "translate-x-0.5"
                        }`}
                />
            </span>
            <span>Affiliate view</span>
        </button>
    );
}