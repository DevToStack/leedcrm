"use client";

import { useEffect, useState, useCallback } from "react";
import {
    Wallet,
    Check,
    X,
    ExternalLink,
    Loader2,
    Search,
    RefreshCw,
    Clock,
    BadgeCheck,
    Ban,
} from "lucide-react";
import AffiliateKpiCard from "@/components/affiliate/AffiliateKpiCard";
import {
    StatusBadge,
    Avatar,
    EmptyState,
    Skeleton,
} from "@/components/affiliate/ui";

const FILTERS = ["all", "pending", "approved", "paid", "rejected"];

export default function CommissionsPage({ role = "owner" }) {
    const [rows, setRows] = useState([]);
    const [summary, setSummary] = useState({
        pending: { count: 0, amount: 0 },
        approved: { count: 0, amount: 0 },
        paid: { count: 0, amount: 0 },
        rejected: { count: 0, amount: 0 },
    });
    const [filter, setFilter] = useState("all");
    const [query, setQuery] = useState("");
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(null);
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const limit = 20;

    const load = useCallback(async () => {
        setLoading(true);
        const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
        if (filter !== "all") qs.set("status", filter);
        const res = await fetch(`/api/affiliate/commissions?${qs}`);
        const json = await res.json();
        setRows(json.data || []);
        if (json.summary) setSummary(json.summary);
        setTotal(json.pagination?.total || 0);
        setLoading(false);
    }, [page, filter]);

    useEffect(() => {
        load();
    }, [load]);

    async function act(id, action) {
        setBusy(id);
        try {
            const res = await fetch(`/api/affiliate/commissions/${id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action }),
            });
            if (!res.ok) {
                const j = await res.json().catch(() => ({}));
                alert(j.error || "Action failed");
            }
        } finally {
            setBusy(null);
            load();
        }
    }

    const visible = rows.filter((c) => {
        if (!query) return true;
        const q = query.toLowerCase();
        return (
            (c.referred_name || "").toLowerCase().includes(q) ||
            (c.referred_email || "").toLowerCase().includes(q) ||
            (c.affiliate_name || "").toLowerCase().includes(q) ||
            (c.affiliate_email || "").toLowerCase().includes(q) ||
            (c.plan || "").toLowerCase().includes(q) ||
            (c.billing_period || "").toLowerCase().includes(q)
        );
    });

    return (
        <div className="space-y-6 p-6">
            {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 ring-1 ring-indigo-100">
                        <Wallet className="h-5 w-5 text-indigo-600" strokeWidth={1.8} />
                    </div>
                    <div>
                        <h1 className="text-xl font-bold tracking-tight text-slate-900">
                            Commissions
                        </h1>
                        <p className="text-xs text-slate-500">
                            {role === "owner"
                                ? "Approve or reject commissions earned by affiliates."
                                : "Commissions you have earned."}
                        </p>
                    </div>
                </div>
                <button
                    onClick={load}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 shadow-sm hover:bg-slate-50"
                >
                    <RefreshCw className="h-3.5 w-3.5" /> Refresh
                </button>
            </div>

            {/* KPI cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <AffiliateKpiCard
                    label="Pending"
                    value={`$${summary.pending.amount.toFixed(2)}`}
                    icon={Clock}
                    accent="amber"
                    sub={`${summary.pending.count} entries`}
                />
                <AffiliateKpiCard
                    label="Approved"
                    value={`$${summary.approved.amount.toFixed(2)}`}
                    icon={BadgeCheck}
                    accent="sky"
                    sub={`${summary.approved.count} entries`}
                />
                <AffiliateKpiCard
                    label="Paid"
                    value={`$${summary.paid.amount.toFixed(2)}`}
                    icon={Check}
                    accent="emerald"
                    sub={`${summary.paid.count} entries`}
                />
                <AffiliateKpiCard
                    label="Rejected"
                    value={`$${summary.rejected.amount.toFixed(2)}`}
                    icon={Ban}
                    accent="violet"
                    sub={`${summary.rejected.count} entries`}
                />
            </div>

            {/* Filters */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
                    {FILTERS.map((f) => (
                        <button
                            key={f}
                            onClick={() => {
                                setFilter(f);
                                setPage(1);
                            }}
                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${filter === f
                                    ? "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200"
                                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                                }`}
                        >
                            {f}
                        </button>
                    ))}
                </div>
                <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search referral, affiliate, plan…"
                        className="w-64 rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                    />
                </div>
            </div>

            {/* Table */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                <table className="hidden w-full text-sm md:table">
                    <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wider text-slate-500">
                        <tr>
                            <th className="px-4 py-3 font-semibold">Date</th>
                            {role === "owner" && (
                                <th className="px-4 py-3 font-semibold">Affiliate</th>
                            )}
                            <th className="px-4 py-3 font-semibold">Referral</th>
                            <th className="px-4 py-3 font-semibold">Plan / Event</th>
                            <th className="px-4 py-3 text-right font-semibold">Amount</th>
                            <th className="px-4 py-3 text-right font-semibold">Rate</th>
                            <th className="px-4 py-3 text-right font-semibold">Commission</th>
                            <th className="px-4 py-3 font-semibold">Status</th>
                            {role === "owner" && (
                                <th className="px-4 py-3 text-right font-semibold">Actions</th>
                            )}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {loading ? (
                            [...Array(5)].map((_, i) => (
                                <tr key={i}>
                                    <td colSpan={9} className="px-4 py-3">
                                        <Skeleton className="h-9 w-full" />
                                    </td>
                                </tr>
                            ))
                        ) : visible.length === 0 ? (
                            <tr>
                                <td colSpan={9}>
                                    <EmptyState
                                        icon={Wallet}
                                        title="No commissions found"
                                        hint={
                                            query || filter !== "all"
                                                ? "Try a different filter or clear the search."
                                                : "Commissions will appear here when referrals pay."
                                        }
                                    />
                                </td>
                            </tr>
                        ) : (
                            visible.map((c) => (
                                <tr
                                    key={c.id}
                                    className="transition-colors hover:bg-slate-50/70"
                                >
                                    <td className="px-4 py-3 text-slate-600">
                                        {new Date(c.created_at).toLocaleDateString()}
                                    </td>
                                    {role === "owner" && (
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-2.5">
                                                <Avatar
                                                    name={c.affiliate_name}
                                                    email={c.affiliate_email}
                                                />
                                                <div className="min-w-0">
                                                    <div className="truncate font-medium text-slate-900">
                                                        {c.affiliate_name ||
                                                            c.affiliate_email ||
                                                            `#${c.affiliate_id}`}
                                                    </div>
                                                    <div className="truncate font-mono text-[11px] text-slate-400">
                                                        {c.referral_code}
                                                    </div>
                                                </div>
                                            </div>
                                        </td>
                                    )}
                                    <td className="px-4 py-3">
                                        <div className="max-w-[180px] truncate text-slate-800">
                                            {c.referred_name ||
                                                c.referred_email ||
                                                `#${c.referral_id}`}
                                        </div>
                                        <div className="font-mono text-[11px] text-slate-400">
                                            {c.billing_period}
                                        </div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium capitalize text-slate-700">
                                            {c.plan}
                                        </span>
                                        <span className="ml-1 text-xs text-slate-500">
                                            · {c.event_type}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                                        ${Number(c.subscription_amount).toFixed(2)}
                                    </td>
                                    <td className="px-4 py-3 text-right tabular-nums text-slate-500">
                                        {Number(c.commission_rate).toFixed(2)}%
                                    </td>
                                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                                        ${Number(c.commission_amount).toFixed(2)}
                                    </td>
                                    <td className="px-4 py-3">
                                        <StatusBadge status={c.status} />
                                    </td>
                                    {role === "owner" && (
                                        <td className="px-4 py-3">
                                            <div className="flex justify-end gap-1">
                                                {c.status === "pending" ? (
                                                    <>
                                                        <button
                                                            onClick={() =>
                                                                act(c.id, "approve")
                                                            }
                                                            disabled={busy === c.id}
                                                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200 hover:bg-emerald-100 disabled:opacity-50"
                                                        >
                                                            {busy === c.id ? (
                                                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                            ) : (
                                                                <Check className="h-3.5 w-3.5" />
                                                            )}
                                                            Approve
                                                        </button>
                                                        <button
                                                            onClick={() =>
                                                                act(c.id, "reject")
                                                            }
                                                            disabled={busy === c.id}
                                                            className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200 hover:bg-rose-100 disabled:opacity-50"
                                                        >
                                                            <X className="h-3.5 w-3.5" />
                                                            Reject
                                                        </button>
                                                    </>
                                                ) : c.payout_id ? (
                                                    <a
                                                        href={`/dashboard/affiliate/payouts?id=${c.payout_id}`}
                                                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-indigo-600 hover:bg-indigo-50"
                                                    >
                                                        Payout #{c.payout_id}
                                                        <ExternalLink className="h-3 w-3" />
                                                    </a>
                                                ) : null}
                                            </div>
                                        </td>
                                    )}
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>

                {/* Mobile cards */}
                <div className="divide-y divide-slate-100 md:hidden">
                    {loading
                        ? [...Array(3)].map((_, i) => (
                            <div key={i} className="p-4">
                                <Skeleton className="h-24 w-full" />
                            </div>
                        ))
                        : visible.length === 0
                            ? (
                                <EmptyState
                                    icon={Wallet}
                                    title="No commissions found"
                                    hint="Try a different filter or clear the search."
                                />
                            )
                            : visible.map((c) => (
                                <div key={c.id} className="space-y-2 p-4">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <div className="text-xs text-slate-500">
                                                {new Date(c.created_at).toLocaleDateString()}{" "}
                                                · {c.billing_period}
                                            </div>
                                            <div className="mt-1 truncate text-sm font-medium text-slate-900">
                                                {c.referred_name ||
                                                    c.referred_email ||
                                                    `#${c.referral_id}`}
                                            </div>
                                            {role === "owner" && (
                                                <div className="mt-1 flex items-center gap-2">
                                                    <Avatar
                                                        name={c.affiliate_name}
                                                        email={c.affiliate_email}
                                                        size={22}
                                                    />
                                                    <span className="truncate text-xs text-slate-500">
                                                        {c.affiliate_name ||
                                                            c.affiliate_email ||
                                                            `#${c.affiliate_id}`}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                        <StatusBadge status={c.status} />
                                    </div>
                                    <div className="flex items-baseline justify-between">
                                        <span className="text-lg font-bold tabular-nums text-slate-900">
                                            ${Number(c.commission_amount).toFixed(2)}
                                        </span>
                                        <span className="text-xs text-slate-500">
                                            {Number(c.commission_rate).toFixed(2)}% of $
                                            {Number(c.subscription_amount).toFixed(2)}
                                        </span>
                                    </div>
                                    {role === "owner" && c.status === "pending" && (
                                        <div className="flex gap-2 pt-1">
                                            <button
                                                onClick={() => act(c.id, "approve")}
                                                disabled={busy === c.id}
                                                className="flex-1 rounded-lg bg-emerald-50 py-2 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200 hover:bg-emerald-100 disabled:opacity-50"
                                            >
                                                Approve
                                            </button>
                                            <button
                                                onClick={() => act(c.id, "reject")}
                                                disabled={busy === c.id}
                                                className="flex-1 rounded-lg bg-rose-50 py-2 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200 hover:bg-rose-100 disabled:opacity-50"
                                            >
                                                Reject
                                            </button>
                                        </div>
                                    )}
                                </div>
                            ))}
                </div>
            </div>

            {/* Pagination */}
            {total > limit && (
                <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>
                        Showing{" "}
                        <span className="font-semibold text-slate-700">
                            {(page - 1) * limit + 1}–{Math.min(page * limit, total)}
                        </span>{" "}
                        of <span className="font-semibold text-slate-700">{total}</span>
                    </span>
                    <div className="flex gap-2">
                        <button
                            disabled={page <= 1}
                            onClick={() => setPage((p) => p - 1)}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold hover:bg-slate-50 disabled:opacity-50"
                        >
                            Previous
                        </button>
                        <button
                            disabled={page * limit >= total}
                            onClick={() => setPage((p) => p + 1)}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold hover:bg-slate-50 disabled:opacity-50"
                        >
                            Next
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}