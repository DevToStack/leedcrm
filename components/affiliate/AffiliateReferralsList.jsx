"use client";

import Link from "next/link";

const STAGE_TONE = {
    new: "bg-slate-100 text-slate-700",
    activated: "bg-sky-100 text-sky-700",
    active: "bg-emerald-100 text-emerald-700",
    expiring: "bg-amber-100 text-amber-700",
    reactivated: "bg-violet-100 text-violet-700",
    churned: "bg-rose-100 text-rose-700",
    lost: "bg-slate-100 text-slate-500",
};

function timeAgo(date) {
    if (!date) return "";
    const d = new Date(date);
    const diff = (Date.now() - d.getTime()) / 1000;
    if (diff < 60) return "just now";
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
    return d.toLocaleDateString();
}

export default function AffiliateReferralsList({ referrals }) {
    if (!referrals || referrals.length === 0) {
        return (
            <div className="py-10 text-center">
                <p className="text-sm font-medium text-slate-700">
                    No referrals yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                    Share your referral link to start earning.
                </p>
            </div>
        );
    }

    return (
        <ul className="divide-y divide-slate-100">
            {referrals.map((r) => {
                const fullName =
                    [r.first_name, r.last_name].filter(Boolean).join(" ") ||
                    r.email;
                const tone = STAGE_TONE[r.stage_key] || STAGE_TONE.new;
                return (
                    <li key={r.id} className="flex items-center gap-3 py-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-[10px] font-semibold text-white">
                            {(r.first_name?.[0] || r.email?.[0] || "?")
                                .toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-slate-900">
                                {fullName}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                                {r.email}
                                {r.plan && (
                                    <>
                                        {" "}
                                        ·{" "}
                                        <span className="capitalize">
                                            {r.plan}
                                        </span>
                                    </>
                                )}
                            </p>
                        </div>
                        <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${tone}`}
                        >
                            {r.stage_key.replace("_", " ")}
                        </span>
                        <span className="shrink-0 whitespace-nowrap text-[11px] text-slate-400">
                            {timeAgo(r.created_at)}
                        </span>
                    </li>
                );
            })}
        </ul>
    );
}