// components/affiliate/AffiliateReferralsList.jsx
"use client";

import Link from "next/link";
import AffiliateLeadRowActions from "@/components/affiliate/AffiliateLeadRowActions";

const STAGE_TONE = {
    new: "bg-slate-100 text-slate-700 ring-slate-200",
    activated: "bg-sky-50 text-sky-700 ring-sky-200",
    active: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    expiring: "bg-amber-50 text-amber-700 ring-amber-200",
    reactivated: "bg-violet-50 text-violet-700 ring-violet-200",
    churned: "bg-rose-50 text-rose-700 ring-rose-200",
    lost: "bg-slate-50 text-slate-500 ring-slate-200",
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

/**
 * @param {Array} referrals — rows from /api/affiliate/dashboard `referrals`
 * @param {Array} stages — optional; stage metadata for real colors/labels
 */
export default function AffiliateReferralsList({ referrals, stages = [] }) {
    if (!referrals || referrals.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-10 text-center">
                <p className="text-sm font-medium text-slate-700">
                    No referrals yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                    Share your referral link to start earning.
                </p>
            </div>
        );
    }

    const stageByKey = Object.fromEntries(
        stages.map((s) => [s.status_key, s])
    );

    return (
        <ul className="divide-y divide-slate-100">
            {referrals.map((r) => {
                const fullName =
                    [r.first_name, r.last_name].filter(Boolean).join(" ") ||
                    r.email ||
                    "Referral";
                const stageMeta = stageByKey[r.stage_key];
                const stageLabel =
                    stageMeta?.name ||
                    (r.stage_key || "new")
                        .replace(/_/g, " ")
                        .replace(/\b\w/g, (c) => c.toUpperCase());
                const stageColor = stageMeta?.color;
                const fallbackTone =
                    STAGE_TONE[r.stage_key] || STAGE_TONE.new;

                const initials = (
                    (r.first_name?.[0] || "") + (r.last_name?.[0] || "")
                ).toUpperCase() || (r.email?.[0] || "?").toUpperCase();

                return (
                    <li key={r.id} className="group relative">
                        <div className="flex items-center gap-3 py-3 pr-1">
                            {/* Clickable main area */}
                            <Link
                                href={`/dashboard/affiliate/leads/${r.id}`}
                                className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-1 py-1 transition-colors hover:bg-slate-50"
                            >
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-[10px] font-semibold text-white">
                                    {initials}
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-medium text-slate-900 group-hover:text-indigo-600">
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
                            </Link>

                            {/* Stage chip — real color if available */}
                            <span
                                className={`hidden shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset sm:inline-flex ${stageColor ? "" : fallbackTone
                                    }`}
                                style={
                                    stageColor
                                        ? {
                                            backgroundColor: `${stageColor}15`,
                                            color: stageColor,
                                            boxShadow: `inset 0 0 0 1px ${stageColor}30`,
                                        }
                                        : undefined
                                }
                            >
                                {stageColor && (
                                    <span
                                        className="h-1.5 w-1.5 rounded-full"
                                        style={{
                                            backgroundColor: stageColor,
                                        }}
                                    />
                                )}
                                {stageLabel}
                            </span>

                            {/* Time */}
                            <span className="hidden shrink-0 whitespace-nowrap text-[11px] text-slate-400 md:inline">
                                {timeAgo(r.created_at)}
                            </span>

                            {/* Row actions — portal menu, no clipping */}
                            <AffiliateLeadRowActions lead={r} />
                        </div>
                    </li>
                );
            })}
        </ul>
    );
}