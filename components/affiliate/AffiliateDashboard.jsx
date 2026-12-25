"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
    Users,
    DollarSign,
    TrendingUp,
    Copy,
    Check,
    RefreshCw,
    Share2,
    Wallet,
    Activity,
} from "lucide-react";

import AffiliateKpiCard from "./AffiliateKpiCard";
import AffiliatePipelinePreview from "./AffiliatePipelinePreview";
import AffiliateReferralsList from "./AffiliateReferralsList";

const INR = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
});
const fmt = (v) => INR.format(Number.isFinite(Number(v)) ? Number(v) : 0);

export default function AffiliateDashboard() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [copied, setCopied] = useState(false);

    const load = useCallback(async () => {
        try {
            setLoading(true);
            setError("");
            const res = await fetch("/api/affiliate/me", { cache: "no-store" });
            const json = await res.json();
            if (!json.success) throw new Error(json.message || "Failed to load");
            setData(json);
        } catch (e) {
            setError(e.message || "Failed to load affiliate data");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    if (loading && !data) return <AffiliateSkeleton />;
    if (error) {
        return (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
            </div>
        );
    }
    if (!data?.isAffiliate) {
        return (
            <div className="rounded-2xl border border-slate-200/70 bg-white p-8 text-center">
                <p className="text-sm font-medium text-slate-700">
                    You&apos;re not enrolled in the affiliate program yet.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                    Join to get a referral link and earn commission on every
                    subscription.
                </p>
                <Link
                    href="/dashboard/affiliate/join"
                    className="mt-4 inline-flex h-10 items-center rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800"
                >
                    Join affiliate program
                </Link>
            </div>
        );
    }

    const a = data.affiliate;
    const monthly = data.monthly || [];
    const referralLink =
        typeof window !== "undefined"
            ? `${window.location.origin}/api/affiliate/track?ref=${a.referralCode}`
            : `/api/affiliate/track?ref=${a.referralCode}`;

    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(referralLink);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        } catch {
            /* ignore */
        }
    };

    const maxMonth = Math.max(1, ...monthly.map((m) => Number(m.amount) || 0));

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h1 className="text-xl font-bold tracking-tight text-slate-900">
                        Affiliate overview
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Track your referrals, earnings, and expiring accounts.
                    </p>
                </div>
                <button
                    onClick={load}
                    disabled={loading}
                    className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                    <RefreshCw
                        className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                    />
                    Refresh
                </button>
            </div>

            {/* Referral link box */}
            <div className="rounded-2xl border border-slate-200/70 bg-gradient-to-br from-indigo-50 to-violet-50 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white ring-1 ring-indigo-100">
                            <Share2 className="h-4 w-4 text-indigo-600" />
                        </div>
                        <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                Your referral link
                            </p>
                            <p className="text-sm font-medium text-slate-900">
                                Code:{" "}
                                <span className="font-mono">
                                    {a.referralCode}
                                </span>
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={copyLink}
                        className="inline-flex h-9 items-center gap-2 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800"
                    >
                        {copied ? (
                            <>
                                <Check className="h-3.5 w-3.5" /> Copied
                            </>
                        ) : (
                            <>
                                <Copy className="h-3.5 w-3.5" /> Copy link
                            </>
                        )}
                    </button>
                </div>
                <p className="mt-3 break-all rounded-lg bg-white/70 px-3 py-2 font-mono text-xs text-slate-700 ring-1 ring-white">
                    {referralLink}
                </p>
            </div>

            {/* KPI strip */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <AffiliateKpiCard
                    label="Total referrals"
                    value={a.totalReferrals.toLocaleString()}
                    icon={Users}
                    accent="indigo"
                    sub={`${a.totalActiveRefs} active`}
                />
                <AffiliateKpiCard
                    label="Commission rate"
                    value={`${a.commissionRate}%`}
                    icon={TrendingUp}
                    accent="violet"
                    sub="Per billing cycle"
                />
                <AffiliateKpiCard
                    label="Total earned"
                    value={fmt(a.totalEarned)}
                    icon={DollarSign}
                    accent="emerald"
                    sub={`${fmt(data.commissions.pending)} pending`}
                />
                <AffiliateKpiCard
                    label="Available to pay out"
                    value={fmt(
                        Math.max(
                            0,
                            data.commissions.approved - data.payouts.paid
                        )
                    )}
                    icon={Wallet}
                    accent="amber"
                    sub={`${fmt(a.totalPaid)} paid out`}
                />
            </div>

            {/* Pipeline */}
            <section className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                <div className="mb-4 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 ring-1 ring-indigo-100">
                            <Activity className="h-4 w-4 text-indigo-600" />
                        </div>
                        <div>
                            <h2 className="text-sm font-semibold text-slate-900">
                                {a.pipelineName}
                            </h2>
                            <p className="text-xs text-slate-500">
                                Referrals by lifecycle stage
                            </p>
                        </div>
                    </div>
                    <Link
                        href="/dashboard/affiliate/leads"
                        className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                    >
                        Open pipeline
                    </Link>
                </div>
                <AffiliatePipelinePreview stages={data.stages} />
            </section>

            {/* Monthly earnings + recent referrals */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
                <section className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)] lg:col-span-2">
                    <h2 className="text-sm font-semibold text-slate-900">
                        Monthly earnings
                    </h2>
                    <p className="text-xs text-slate-500">Last 6 months</p>

                    {monthly.length === 0 ? (
                        <div className="py-10 text-center text-sm text-slate-500">
                            No commissions yet.
                        </div>
                    ) : (
                        <ul className="mt-4 space-y-3">
                            {monthly.map((m) => {
                                const amt = Number(m.amount) || 0;
                                const pct = (amt / maxMonth) * 100;
                                return (
                                    <li key={m.month}>
                                        <div className="mb-1 flex items-center justify-between text-xs">
                                            <span className="font-medium text-slate-700">
                                                {m.month}
                                            </span>
                                            <span className="tabular-nums text-slate-600">
                                                {fmt(amt)}
                                            </span>
                                        </div>
                                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                                            <div
                                                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500"
                                                style={{
                                                    width: `${Math.max(
                                                        pct,
                                                        amt > 0 ? 4 : 0
                                                    )}%`,
                                                }}
                                            />
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </section>

                <section className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)] lg:col-span-3">
                    <div className="mb-4 flex items-center justify-between">
                        <div>
                            <h2 className="text-sm font-semibold text-slate-900">
                                Recent referrals
                            </h2>
                            <p className="text-xs text-slate-500">
                                Latest signups via your link
                            </p>
                        </div>
                        <Link
                            href="/dashboard/affiliate/leads"
                            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                        >
                            View all
                        </Link>
                    </div>
                    <AffiliateReferralsList referrals={data.referrals} />
                </section>
            </div>
        </div>
    );
}

function AffiliateSkeleton() {
    return (
        <div className="space-y-6">
            <div className="h-20 animate-pulse rounded-2xl bg-slate-100" />
            <div className="h-32 animate-pulse rounded-2xl bg-indigo-50" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                    <div
                        key={i}
                        className="h-32 animate-pulse rounded-2xl bg-white"
                    />
                ))}
            </div>
            <div className="h-40 animate-pulse rounded-2xl bg-white" />
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
                <div className="h-64 animate-pulse rounded-2xl bg-white lg:col-span-2" />
                <div className="h-64 animate-pulse rounded-2xl bg-white lg:col-span-3" />
            </div>
        </div>
    );
}