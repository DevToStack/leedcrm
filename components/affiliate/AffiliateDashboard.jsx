"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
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
    AlertTriangle,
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
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

export default function AffiliateDashboard() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [copied, setCopied] = useState(false);

    const load = useCallback(async (signal) => {
        try {
            setLoading(true);
            setError("");
            const res = await fetch("/api/affiliate/dashboard", {
                cache: "no-store",
                signal,
            });
            const json = await res.json();
            if (!json.success) throw new Error(json.message || "Failed to load");
            setData(json);
        } catch (e) {
            if (e?.name === "AbortError") return;
            setError(e.message || "Failed to load affiliate data");
        } finally {
            // Don't flip loading off if the request was aborted mid-flight;
            // otherwise a cancelled first load leaves us at data=null, loading=false.
            if (!signal?.aborted) setLoading(false);
        }
    }, []);

    useEffect(() => {
        const ac = new AbortController();
        load(ac.signal);
        return () => ac.abort();
    }, [load]);

    // Build the referral link only on the client (avoids SSR/hydration mismatch)
    const referralLink = useMemo(() => {
        const code = data?.affiliate?.referralCode;
        if (!code) return "";
        const origin =
            typeof window !== "undefined" ? window.location.origin : "";
        return `${origin}/api/affiliate/track?ref=${code}`;
    }, [data?.affiliate?.referralCode]);

    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(referralLink);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        } catch {
            /* ignore */
        }
    };

    /* ── 1. First load skeleton ── */
    if (loading && !data) return <AffiliateSkeleton />;

    /* ── 2. Error state ── */
    if (error) {
        return (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4" />
                    <span>{error}</span>
                </div>
                <button
                    onClick={() => load()}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-2.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
                >
                    <RefreshCw className="h-3.5 w-3.5" /> Retry
                </button>
            </div>
        );
    }

    /* ── 3. No data at all (shouldn't normally happen, but don't lie) ── */
    if (!data) {
        return (
            <div className="rounded-2xl border border-slate-200/70 bg-white p-10 text-center shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                <p className="text-sm font-medium text-slate-700">
                    No affiliate data available.
                </p>
                <button
                    onClick={() => load()}
                    className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                    <RefreshCw className="h-3.5 w-3.5" /> Reload
                </button>
            </div>
        );
    }

    /* ── 4. Explicitly not enrolled ── */
    const enrolled = data.isAffiliate ?? Boolean(data.affiliate);
    if (!enrolled) {
        return (
            <div className="rounded-2xl border border-slate-200/70 bg-white p-10 text-center shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 ring-1 ring-indigo-100">
                    <Share2 className="h-5 w-5 text-indigo-600" />
                </div>
                <p className="mt-3 text-sm font-medium text-slate-900">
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

    /* ── 5. Enrolled — render dashboard ── */
    const a = data.affiliate;
    const monthly = data.monthly || [];
    const commissions = data.commissions || {};
    const payouts = data.payouts || {};

    const totalReferrals = num(a.totalReferrals);
    const totalActiveRefs = num(a.totalActiveRefs);
    const commissionRate = num(a.commissionRate);
    const totalEarned = num(a.totalEarned);
    const totalPaid = num(a.totalPaid);
    const pendingCommission = num(commissions.pending);
    const approvedCommission = num(commissions.approved);
    const paidOut = num(payouts.paid);

    const availableToPayout = Math.max(0, approvedCommission - paidOut);
    const maxMonth = Math.max(1, ...monthly.map((m) => num(m.amount)));

    return (
        <div className="space-y-6">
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
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => load()}
                            disabled={loading}
                            aria-label="Refresh"
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                        >
                            <RefreshCw
                                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""
                                    }`}
                            />
                            <span className="hidden sm:inline">Refresh</span>
                        </button>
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
                </div>
                <p className="mt-3 break-all rounded-lg bg-white/70 px-3 py-2 font-mono text-xs text-slate-700 ring-1 ring-white">
                    {referralLink || "—"}
                </p>
            </div>

            {/* KPI strip */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <AffiliateKpiCard
                    label="Total referrals"
                    value={totalReferrals.toLocaleString()}
                    icon={Users}
                    accent="indigo"
                    sub={`${totalActiveRefs} active`}
                />
                <AffiliateKpiCard
                    label="Commission rate"
                    value={`${commissionRate}%`}
                    icon={TrendingUp}
                    accent="violet"
                    sub="Per billing cycle"
                />
                <AffiliateKpiCard
                    label="Total earned"
                    value={fmt(totalEarned)}
                    icon={DollarSign}
                    accent="emerald"
                    sub={`${fmt(pendingCommission)} pending`}
                />
                <AffiliateKpiCard
                    label="Available to pay out"
                    value={fmt(availableToPayout)}
                    icon={Wallet}
                    accent="amber"
                    sub={`${fmt(totalPaid)} paid out`}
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
                                {a.pipelineName || "My Referrals"}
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
                                const amt = num(m.amount);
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
                    {/* pass stages for real colors */}
                    <AffiliateReferralsList referrals={data.referrals} stages={data.stages} />
                </section>
            </div>
        </div>
    );
}

function AffiliateSkeleton() {
    return (
        <div className="space-y-6">
            {/* Referral link skeleton */}
            <div className="h-32 animate-pulse rounded-2xl border border-slate-200/70 bg-white" />

            {/* KPI strip skeleton */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                    <div
                        key={i}
                        className="h-36 animate-pulse rounded-2xl border border-slate-200/70 bg-white"
                    />
                ))}
            </div>

            {/* Pipeline skeleton */}
            <div className="h-56 animate-pulse rounded-2xl border border-slate-200/70 bg-white" />

            {/* Monthly + referrals skeleton */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
                <div className="h-72 animate-pulse rounded-2xl border border-slate-200/70 bg-white lg:col-span-2" />
                <div className="h-72 animate-pulse rounded-2xl border border-slate-200/70 bg-white lg:col-span-3" />
            </div>
        </div>
    );
}