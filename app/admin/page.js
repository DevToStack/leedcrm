// app/admin/page.jsx
"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
    ArrowUpRight,
    Clock,
} from "lucide-react";
import StatCard from "@/components/admin/StatCard";
import Sparkline from "@/components/admin/Sparkline";

const EMPTY_STATS = {
    tenants: { total: 0, paid: 0, new_30d: 0 },
    users: { total: 0, active: 0, new_30d: 0 },
    leads: { total: 0, value: 0, won: 0, new_leads: 0 },
    revenue: { total: 0, last_30d: 0, prev_30d: 0 },
    affiliates: { total: 0, earned: 0, paid: 0, unpaid: 0 },
    subscriptions: { total: 0, active: 0, cancelled: 0, canceling: 0 },
    payouts: { pending: 0, pending_amount: 0 },
    revenueTrend: [],
    signupTrend: [],
    leadBreakdown: [],
    planBreakdown: [],
    recentTenants: [],
    recentUsers: [],
    recentLeads: [],
    recentPayments: [],
    topAffiliates: [],
};

function normalizeStats(d) {
    if (!d || typeof d !== "object") return EMPTY_STATS;
    return {
        tenants: { ...EMPTY_STATS.tenants, ...(d.tenants || {}) },
        users: { ...EMPTY_STATS.users, ...(d.users || {}) },
        leads: { ...EMPTY_STATS.leads, ...(d.leads || {}) },
        revenue: { ...EMPTY_STATS.revenue, ...(d.revenue || {}) },
        affiliates: { ...EMPTY_STATS.affiliates, ...(d.affiliates || {}) },
        subscriptions: { ...EMPTY_STATS.subscriptions, ...(d.subscriptions || {}) },
        payouts: { ...EMPTY_STATS.payouts, ...(d.payouts || {}) },
        revenueTrend: Array.isArray(d.revenueTrend) ? d.revenueTrend : [],
        signupTrend: Array.isArray(d.signupTrend) ? d.signupTrend : [],
        leadBreakdown: Array.isArray(d.leadBreakdown) ? d.leadBreakdown : [],
        planBreakdown: Array.isArray(d.planBreakdown) ? d.planBreakdown : [],
        recentTenants: Array.isArray(d.recentTenants) ? d.recentTenants : [],
        recentUsers: Array.isArray(d.recentUsers) ? d.recentUsers : [],
        recentLeads: Array.isArray(d.recentLeads) ? d.recentLeads : [],
        recentPayments: Array.isArray(d.recentPayments) ? d.recentPayments : [],
        topAffiliates: Array.isArray(d.topAffiliates) ? d.topAffiliates : [],
    };
}

function pct(current, prev) {
    const c = Number(current) || 0;
    const p = Number(prev) || 0;
    if (p === 0) return c > 0 ? 100 : 0;
    return ((c - p) / p) * 100;
}

function timeAgo(date) {
    if (!date) return "—";
    const diff = (Date.now() - new Date(date).getTime()) / 1000;
    if (diff < 60) return "just now";
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    if (diff < 2592000) return `${Math.floor(diff / 86400)}d ago`;
    return new Date(date).toLocaleDateString();
}

const STATUS_COLORS = {
    new: "bg-blue-500/15 text-blue-400 border-blue-500/20",
    won: "bg-emerald-500/15 text-emerald-400 border-emerald-500/20",
    lost: "bg-red-500/15 text-red-400 border-red-500/20",
    PAID: "bg-emerald-500/15 text-emerald-400 border-emerald-500/20",
    PENDING: "bg-amber-500/15 text-amber-400 border-amber-500/20",
    FAILED: "bg-red-500/15 text-red-400 border-red-500/20",
    active: "bg-emerald-500/15 text-emerald-400 border-emerald-500/20",
    cancelled: "bg-red-500/15 text-red-400 border-red-500/20",
};

function StatusPill({ status }) {
    const cls =
        STATUS_COLORS[status] ??
        "bg-white/[0.06] text-neutral-400 border-white/[0.1]";
    return (
        <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${cls}`}
        >
            {status}
        </span>
    );
}

export default function AdminDashboard() {
    const [stats, setStats] = useState(EMPTY_STATS);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        (async () => {
            try {
                const res = await fetch("/api/admin/stats");
                const json = await res.json();
                if (!json.success) throw new Error(json.error || "Failed to load");
                setStats(normalizeStats(json.data));
            } catch (e) {
                setError(e.message);
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    if (error) {
        return (
            <div className="bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg p-4 text-sm">
                {error}
            </div>
        );
    }

    const revenueTrendData = stats.revenueTrend.map((r) => Number(r.amount) || 0);
    const signupTrendData = stats.signupTrend.map((r) => Number(r.count) || 0);
    const revenueChange = pct(stats.revenue.last_30d, stats.revenue.prev_30d);
    const maxLead = Math.max(
        1,
        ...stats.leadBreakdown.map((b) => Number(b.count) || 0)
    );

    return (
        <div className="space-y-8">
            {/* Header */}
            <div className="flex items-start justify-between gap-4">
                <div>
                    <h1 className="text-xl font-semibold tracking-tight text-white">
                        Overview
                    </h1>
                    <p className="text-sm text-neutral-500 mt-1">
                        Platform metrics at a glance.
                    </p>
                </div>
                <div className="flex items-center gap-2 text-xs text-neutral-500">
                    <Clock className="h-3.5 w-3.5" />
                    <span>Live data</span>
                </div>
            </div>

            {/* ---- KPI Cards ---- */}
            <section>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    <StatCard
                        label="Tenants"
                        value={loading ? "—" : stats.tenants.total}
                        sub={
                            loading
                                ? null
                                : `${stats.tenants.new_30d} new in 30d`
                        }
                        icon="tenants"
                        loading={loading}
                    />
                    <StatCard
                        label="Users"
                        value={loading ? "—" : stats.users.total}
                        sub={
                            loading
                                ? null
                                : `${stats.users.active} active · ${stats.users.new_30d} new`
                        }
                        icon="users"
                        loading={loading}
                        chart={
                            !loading && signupTrendData.length > 0 ? (
                                <Sparkline
                                    data={signupTrendData}
                                    width={100}
                                    height={28}
                                />
                            ) : null
                        }
                    />
                    <StatCard
                        label="Leads"
                        value={loading ? "—" : stats.leads.total}
                        sub={
                            loading
                                ? null
                                : `$${Number(stats.leads.value).toLocaleString()} pipeline`
                        }
                        icon="leads"
                        loading={loading}
                    />
                    <StatCard
                        label="Revenue"
                        value={
                            loading
                                ? "—"
                                : `$${Number(stats.revenue.total).toLocaleString()}`
                        }
                        sub={
                            loading
                                ? null
                                : `$${Number(stats.revenue.last_30d).toLocaleString()} last 30d`
                        }
                        trend={
                            loading
                                ? null
                                : { value: revenueChange, label: "vs prev 30d" }
                        }
                        icon="revenue"
                        loading={loading}
                        chart={
                            !loading && revenueTrendData.length > 0 ? (
                                <Sparkline
                                    data={revenueTrendData}
                                    width={100}
                                    height={28}
                                />
                            ) : null
                        }
                    />
                    <StatCard
                        label="Affiliates"
                        value={loading ? "—" : stats.affiliates.total}
                        sub={
                            loading
                                ? null
                                : `$${Number(stats.affiliates.unpaid).toLocaleString()} unpaid`
                        }
                        icon="affiliates"
                        loading={loading}
                    />
                    <StatCard
                        label="Subscriptions"
                        value={loading ? "—" : stats.subscriptions.total}
                        sub={
                            loading
                                ? null
                                : `${stats.subscriptions.active} active${stats.subscriptions.canceling
                                    ? ` · ${stats.subscriptions.canceling} canceling`
                                    : ""
                                }`
                        }
                        icon="subscriptions"
                        loading={loading}
                    />
                </div>
            </section>

            {/* ---- Two-column grids ---- */}
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Lead distribution */}
                <div className="bg-[#0a0a0a] rounded-lg border border-white/[0.08] p-5">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-sm font-medium text-white">
                            Lead Pipeline
                        </h2>
                        <Link
                            href="/admin/leads"
                            className="text-xs text-neutral-500 hover:text-white inline-flex items-center gap-1"
                        >
                            View all <ArrowUpRight className="h-3 w-3" />
                        </Link>
                    </div>
                    {loading ? (
                        <div className="space-y-2">
                            {[1, 2, 3].map((i) => (
                                <div
                                    key={i}
                                    className="h-6 bg-white/[0.06] rounded animate-pulse"
                                />
                            ))}
                        </div>
                    ) : stats.leadBreakdown.length === 0 ? (
                        <p className="text-xs text-neutral-500">No leads yet</p>
                    ) : (
                        <div className="space-y-3">
                            {stats.leadBreakdown.slice(0, 6).map((b) => (
                                <div key={b.status}>
                                    <div className="flex items-center justify-between text-xs mb-1">
                                        <span className="text-neutral-300 capitalize">
                                            {b.status}
                                        </span>
                                        <span className="text-neutral-500">
                                            {b.count}
                                        </span>
                                    </div>
                                    <div className="h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-white/70 rounded-full transition-all"
                                            style={{
                                                width: `${((Number(b.count) || 0) /
                                                        maxLead) *
                                                    100
                                                    }%`,
                                            }}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Plan distribution */}
                <div className="bg-[#0a0a0a] rounded-lg border border-white/[0.08] p-5">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-sm font-medium text-white">
                            Plans
                        </h2>
                        <Link
                            href="/admin/tenants"
                            className="text-xs text-neutral-500 hover:text-white inline-flex items-center gap-1"
                        >
                            View all <ArrowUpRight className="h-3 w-3" />
                        </Link>
                    </div>
                    {loading ? (
                        <div className="h-24 bg-white/[0.06] rounded animate-pulse" />
                    ) : stats.planBreakdown.length === 0 ? (
                        <p className="text-xs text-neutral-500">No tenants yet</p>
                    ) : (
                        <div className="space-y-3">
                            {stats.planBreakdown.map((p) => {
                                const total = stats.tenants.total || 1;
                                const pctVal =
                                    ((Number(p.count) || 0) / total) * 100;
                                return (
                                    <div key={p.plan}>
                                        <div className="flex items-center justify-between text-xs mb-1">
                                            <span className="text-neutral-300 capitalize">
                                                {p.plan}
                                            </span>
                                            <span className="text-neutral-500">
                                                {p.count} · {pctVal.toFixed(0)}%
                                            </span>
                                        </div>
                                        <div className="h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-white/70 rounded-full transition-all"
                                                style={{ width: `${pctVal}%` }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Payouts + Top affiliates */}
                <div className="bg-[#0a0a0a] rounded-lg border border-white/[0.08] p-5">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-sm font-medium text-white">
                            Top Affiliates
                        </h2>
                        <Link
                            href="/admin/affiliates"
                            className="text-xs text-neutral-500 hover:text-white inline-flex items-center gap-1"
                        >
                            View all <ArrowUpRight className="h-3 w-3" />
                        </Link>
                    </div>
                    {loading ? (
                        <div className="space-y-2">
                            {[1, 2, 3].map((i) => (
                                <div
                                    key={i}
                                    className="h-6 bg-white/[0.06] rounded animate-pulse"
                                />
                            ))}
                        </div>
                    ) : stats.topAffiliates.length === 0 ? (
                        <p className="text-xs text-neutral-500">No affiliates yet</p>
                    ) : (
                        <div className="space-y-3">
                            {stats.topAffiliates.map((a, i) => (
                                <div key={a.id} className="flex items-center gap-3">
                                    <span className="text-xs text-neutral-600 w-4">
                                        {i + 1}
                                    </span>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-xs text-neutral-200 truncate">
                                            {a.user_name}
                                        </p>
                                        <p className="text-[11px] text-neutral-500">
                                            {a.referral_code}
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-xs text-white font-medium">
                                            $
                                            {Number(
                                                a.total_earned
                                            ).toLocaleString()}
                                        </p>
                                        <p className="text-[11px] text-neutral-500">
                                            {a.total_referrals} refs
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                    {!loading && stats.payouts.pending > 0 && (
                        <div className="mt-4 pt-4 border-t border-white/[0.08] flex items-center justify-between">
                            <span className="text-xs text-neutral-400">
                                {stats.payouts.pending} pending payout
                                {stats.payouts.pending === 1 ? "" : "s"}
                            </span>
                            <Link
                                href="/admin/payouts"
                                className="text-xs text-white hover:underline"
                            >
                                $
                                {Number(
                                    stats.payouts.pending_amount || 0
                                ).toLocaleString()}{" "}
                                →
                            </Link>
                        </div>
                    )}
                </div>
            </section>

            {/* ---- Recent activity ---- */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Recent tenants */}
                <div className="bg-[#0a0a0a] rounded-lg border border-white/[0.08]">
                    <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
                        <h2 className="text-sm font-medium text-white">
                            Recent tenants
                        </h2>
                        <Link
                            href="/admin/tenants"
                            className="text-xs text-neutral-500 hover:text-white inline-flex items-center gap-1"
                        >
                            View all <ArrowUpRight className="h-3 w-3" />
                        </Link>
                    </div>
                    <div className="divide-y divide-white/[0.05]">
                        {loading ? (
                            [1, 2, 3].map((i) => (
                                <div key={i} className="px-5 py-3">
                                    <div className="h-4 w-1/2 bg-white/[0.06] rounded animate-pulse" />
                                </div>
                            ))
                        ) : stats.recentTenants.length === 0 ? (
                            <p className="px-5 py-8 text-center text-xs text-neutral-500">
                                No tenants yet
                            </p>
                        ) : (
                            stats.recentTenants.map((t) => (
                                <div
                                    key={t.id}
                                    className="px-5 py-3 flex items-center justify-between hover:bg-white/[0.02]"
                                >
                                    <div className="min-w-0">
                                        <p className="text-sm text-neutral-200 truncate">
                                            {t.name}
                                        </p>
                                        <p className="text-[11px] text-neutral-500 truncate">
                                            {t.slug}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-3 shrink-0">
                                        <span className="text-[11px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/[0.06] text-neutral-300 border border-white/[0.08]">
                                            {t.plan}
                                        </span>
                                        <span className="text-[11px] text-neutral-500 w-16 text-right">
                                            {timeAgo(t.created_at)}
                                        </span>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Recent leads */}
                <div className="bg-[#0a0a0a] rounded-lg border border-white/[0.08]">
                    <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
                        <h2 className="text-sm font-medium text-white">
                            Recent leads
                        </h2>
                        <Link
                            href="/admin/leads"
                            className="text-xs text-neutral-500 hover:text-white inline-flex items-center gap-1"
                        >
                            View all <ArrowUpRight className="h-3 w-3" />
                        </Link>
                    </div>
                    <div className="divide-y divide-white/[0.05]">
                        {loading ? (
                            [1, 2, 3].map((i) => (
                                <div key={i} className="px-5 py-3">
                                    <div className="h-4 w-1/2 bg-white/[0.06] rounded animate-pulse" />
                                </div>
                            ))
                        ) : stats.recentLeads.length === 0 ? (
                            <p className="px-5 py-8 text-center text-xs text-neutral-500">
                                No leads yet
                            </p>
                        ) : (
                            stats.recentLeads.map((l) => (
                                <div
                                    key={l.id}
                                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.02]"
                                >
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm text-neutral-200 truncate">
                                            {[l.first_name, l.last_name]
                                                .filter(Boolean)
                                                .join(" ") || l.email}
                                        </p>
                                        <p className="text-[11px] text-neutral-500 truncate">
                                            {l.tenant_name}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-3 shrink-0">
                                        <StatusPill status={l.status} />
                                        <span className="text-xs text-neutral-300 w-16 text-right">
                                            $
                                            {Number(l.value).toLocaleString()}
                                        </span>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Recent users */}
                <div className="bg-[#0a0a0a] rounded-lg border border-white/[0.08]">
                    <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
                        <h2 className="text-sm font-medium text-white">
                            Recent users
                        </h2>
                        <Link
                            href="/admin/users"
                            className="text-xs text-neutral-500 hover:text-white inline-flex items-center gap-1"
                        >
                            View all <ArrowUpRight className="h-3 w-3" />
                        </Link>
                    </div>
                    <div className="divide-y divide-white/[0.05]">
                        {loading ? (
                            [1, 2, 3].map((i) => (
                                <div key={i} className="px-5 py-3">
                                    <div className="h-4 w-1/2 bg-white/[0.06] rounded animate-pulse" />
                                </div>
                            ))
                        ) : stats.recentUsers.length === 0 ? (
                            <p className="px-5 py-8 text-center text-xs text-neutral-500">
                                No users yet
                            </p>
                        ) : (
                            stats.recentUsers.map((u) => (
                                <div
                                    key={u.id}
                                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.02]"
                                >
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm text-neutral-200 truncate">
                                            {u.name}
                                        </p>
                                        <p className="text-[11px] text-neutral-500 truncate">
                                            {u.email}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-3 shrink-0">
                                        <span className="text-[11px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/[0.06] text-neutral-300 border border-white/[0.08]">
                                            {u.role}
                                        </span>
                                        <span className="text-[11px] text-neutral-500 w-16 text-right">
                                            {timeAgo(u.created_at)}
                                        </span>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Recent payments */}
                <div className="bg-[#0a0a0a] rounded-lg border border-white/[0.08]">
                    <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
                        <h2 className="text-sm font-medium text-white">
                            Recent payments
                        </h2>
                        <Link
                            href="/admin/payment-orders"
                            className="text-xs text-neutral-500 hover:text-white inline-flex items-center gap-1"
                        >
                            View all <ArrowUpRight className="h-3 w-3" />
                        </Link>
                    </div>
                    <div className="divide-y divide-white/[0.05]">
                        {loading ? (
                            [1, 2, 3].map((i) => (
                                <div key={i} className="px-5 py-3">
                                    <div className="h-4 w-1/2 bg-white/[0.06] rounded animate-pulse" />
                                </div>
                            ))
                        ) : stats.recentPayments.length === 0 ? (
                            <p className="px-5 py-8 text-center text-xs text-neutral-500">
                                No payments yet
                            </p>
                        ) : (
                            stats.recentPayments.map((p) => (
                                <div
                                    key={p.id}
                                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.02]"
                                >
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm text-neutral-200 truncate">
                                            {p.tenant_name}
                                        </p>
                                        <p className="text-[11px] text-neutral-500 truncate">
                                            {p.order_id} · {p.plan}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-3 shrink-0">
                                        <StatusPill status={p.status} />
                                        <span className="text-xs text-neutral-300 w-16 text-right">
                                            $
                                            {Number(p.amount).toLocaleString()}
                                        </span>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </section>
        </div>
    );
}