"use client";

import { useEffect, useState, useCallback } from "react";
import {
    TrendingUp,
    Check,
    X,
    Loader2,
    Plus,
    AlertTriangle,
    Clock,
    Wallet,
    Search,
    RefreshCw,
} from "lucide-react";
import AffiliateKpiCard from "@/components/affiliate/AffiliateKpiCard";
import {
    StatusBadge,
    Avatar,
    EmptyState,
    Skeleton,
    Modal,
} from "@/components/affiliate/ui";

const FILTERS = ["all", "pending", "paid", "cancelled"];

export default function PayoutsPage({ role = "owner" }) {
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(null);
    const [filter, setFilter] = useState("all");
    const [query, setQuery] = useState("");
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const limit = 20;

    const [showCreate, setShowCreate] = useState(false);
    const [affiliates, setAffiliates] = useState([]);
    const [loadingAff, setLoadingAff] = useState(false);
    const [selectedAff, setSelectedAff] = useState("");
    const [creating, setCreating] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
        if (filter !== "all") qs.set("status", filter);
        const res = await fetch(`/api/affiliate/payouts?${qs}`);
        const json = await res.json();
        setRows(json.data || []);
        setTotal(json.pagination?.total || 0);
        setLoading(false);
    }, [page, filter]);

    useEffect(() => {
        load();
    }, [load]);

    useEffect(() => {
        if (role !== "owner" || !showCreate) return;
        setLoadingAff(true);
        fetch("/api/affiliate/affiliates?with_unpaid=1")
            .then((r) => r.json())
            .then((j) => setAffiliates(j.data || []))
            .finally(() => setLoadingAff(false));
    }, [role, showCreate]);

    async function act(id, action) {
        setBusy(id);
        try {
            const res = await fetch(`/api/affiliate/payouts/${id}`, {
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

    async function createPayout() {
        if (!selectedAff) return;
        setCreating(true);
        try {
            const res = await fetch("/api/affiliate/payouts", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ affiliate_id: Number(selectedAff) }),
            });
            if (res.ok) {
                setShowCreate(false);
                setSelectedAff("");
                load();
            } else {
                const j = await res.json().catch(() => ({}));
                alert(j.error || "Failed to create payout");
            }
        } finally {
            setCreating(false);
        }
    }

    const visible = rows.filter((p) => {
        if (!query) return true;
        const q = query.toLowerCase();
        return (
            String(p.id).includes(q) ||
            (p.affiliate_name || "").toLowerCase().includes(q) ||
            (p.affiliate_email || "").toLowerCase().includes(q) ||
            (p.reference || "").toLowerCase().includes(q) ||
            (p.method || "").toLowerCase().includes(q)
        );
    });

    const summary = rows.reduce(
        (acc, p) => {
            const amt = Number(p.amount) || 0;
            acc[p.status] = (acc[p.status] || 0) + amt;
            acc.total += amt;
            return acc;
        },
        { total: 0 }
    );

    const selected = affiliates.find((a) => String(a.id) === String(selectedAff));

    return (
        <div className="space-y-6 p-6">
            {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 ring-1 ring-indigo-100">
                        <TrendingUp className="h-5 w-5 text-indigo-600" strokeWidth={1.8} />
                    </div>
                    <div>
                        <h1 className="text-xl font-bold tracking-tight text-slate-900">
                            Payouts
                        </h1>
                        <p className="text-xs text-slate-500">
                            {role === "owner"
                                ? "Bundle approved commissions and pay out affiliates."
                                : "Your payout history."}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={load}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 shadow-sm hover:bg-slate-50"
                    >
                        <RefreshCw className="h-3.5 w-3.5" /> Refresh
                    </button>
                    {role === "owner" && (
                        <button
                            onClick={() => setShowCreate(true)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-500"
                        >
                            <Plus className="h-4 w-4" /> New Payout
                        </button>
                    )}
                </div>
            </div>

            {/* KPI cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <AffiliateKpiCard
                    label="Total paid out"
                    value={`$${summary.total.toFixed(2)}`}
                    icon={Wallet}
                    accent="indigo"
                    sub={`${rows.length} payout${rows.length === 1 ? "" : "s"} on this page`}
                />
                <AffiliateKpiCard
                    label="Pending"
                    value={`$${(summary.pending || 0).toFixed(2)}`}
                    icon={Clock}
                    accent="amber"
                    sub="Awaiting completion"
                />
                <AffiliateKpiCard
                    label="Paid"
                    value={`$${(summary.paid || 0).toFixed(2)}`}
                    icon={Check}
                    accent="emerald"
                    sub="Completed payouts"
                />
                <AffiliateKpiCard
                    label="Cancelled"
                    value={`$${(summary.cancelled || 0).toFixed(2)}`}
                    icon={X}
                    accent="violet"
                    sub="Released back to approved"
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
                        placeholder="Search affiliate, reference…"
                        className="w-64 rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                    />
                </div>
            </div>

            {/* Table */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                <table className="hidden w-full text-sm md:table">
                    <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wider text-slate-500">
                        <tr>
                            <th className="px-4 py-3 font-semibold">Payout</th>
                            {role === "owner" && (
                                <th className="px-4 py-3 font-semibold">Affiliate</th>
                            )}
                            <th className="px-4 py-3 text-right font-semibold">Amount</th>
                            <th className="px-4 py-3 font-semibold">Method</th>
                            <th className="px-4 py-3 font-semibold">Reference</th>
                            <th className="px-4 py-3 text-right font-semibold">Commissions</th>
                            <th className="px-4 py-3 font-semibold">Status</th>
                            <th className="px-4 py-3 font-semibold">Paid at</th>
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
                                        icon={TrendingUp}
                                        title="No payouts found"
                                        hint={
                                            query || filter !== "all"
                                                ? "Try a different filter or clear the search."
                                                : "Create a payout from approved commissions to get started."
                                        }
                                    />
                                </td>
                            </tr>
                        ) : (
                            visible.map((p) => (
                                <tr key={p.id} className="transition-colors hover:bg-slate-50/70">
                                    <td className="px-4 py-3">
                                        <div className="text-slate-700">
                                            {new Date(p.created_at).toLocaleDateString()}
                                        </div>
                                        <div className="font-mono text-[11px] text-slate-400">
                                            #{p.id}
                                        </div>
                                    </td>
                                    {role === "owner" && (
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-2.5">
                                                <Avatar
                                                    name={p.affiliate_name}
                                                    email={p.affiliate_email}
                                                />
                                                <div className="min-w-0">
                                                    <div className="truncate font-medium text-slate-900">
                                                        {p.affiliate_name ||
                                                            p.affiliate_email ||
                                                            `#${p.affiliate_id}`}
                                                    </div>
                                                    <div className="truncate font-mono text-[11px] text-slate-400">
                                                        {p.referral_code}
                                                    </div>
                                                </div>
                                            </div>
                                        </td>
                                    )}
                                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                                        ${Number(p.amount).toFixed(2)}
                                        <span className="ml-1 text-[10px] font-normal text-slate-400">
                                            {p.currency}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3">
                                        {p.method ? (
                                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium capitalize text-slate-700">
                                                {p.method}
                                            </span>
                                        ) : (
                                            <span className="text-slate-300">—</span>
                                        )}
                                    </td>
                                    <td className="max-w-[160px] truncate px-4 py-3 font-mono text-xs text-slate-500">
                                        {p.reference || "—"}
                                    </td>
                                    <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                                        {p.commission_count}
                                    </td>
                                    <td className="px-4 py-3">
                                        <StatusBadge status={p.status} />
                                    </td>
                                    <td className="px-4 py-3 text-slate-500">
                                        {p.paid_at
                                            ? new Date(p.paid_at).toLocaleDateString()
                                            : "—"}
                                    </td>
                                    {role === "owner" && (
                                        <td className="px-4 py-3">
                                            <div className="flex justify-end gap-1">
                                                {p.status === "pending" && (
                                                    <>
                                                        <button
                                                            onClick={() =>
                                                                act(p.id, "mark_paid")
                                                            }
                                                            disabled={busy === p.id}
                                                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200 hover:bg-emerald-100 disabled:opacity-50"
                                                        >
                                                            {busy === p.id ? (
                                                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                            ) : (
                                                                <Check className="h-3.5 w-3.5" />
                                                            )}
                                                            Mark paid
                                                        </button>
                                                        <button
                                                            onClick={() =>
                                                                act(p.id, "cancel")
                                                            }
                                                            disabled={busy === p.id}
                                                            className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200 hover:bg-rose-100 disabled:opacity-50"
                                                        >
                                                            <X className="h-3.5 w-3.5" />
                                                            Cancel
                                                        </button>
                                                    </>
                                                )}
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
                                    icon={TrendingUp}
                                    title="No payouts found"
                                    hint="Try a different filter or clear the search."
                                />
                            )
                            : visible.map((p) => (
                                <div key={p.id} className="space-y-2 p-4">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <div className="text-xs text-slate-500">
                                                Payout #{p.id} ·{" "}
                                                {new Date(p.created_at).toLocaleDateString()}
                                            </div>
                                            {role === "owner" && (
                                                <div className="mt-1.5 flex items-center gap-2">
                                                    <Avatar
                                                        name={p.affiliate_name}
                                                        email={p.affiliate_email}
                                                        size={28}
                                                    />
                                                    <span className="truncate text-sm font-medium text-slate-900">
                                                        {p.affiliate_name ||
                                                            p.affiliate_email ||
                                                            `#${p.affiliate_id}`}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                        <StatusBadge status={p.status} />
                                    </div>
                                    <div className="flex items-baseline justify-between">
                                        <span className="text-2xl font-bold tabular-nums text-slate-900">
                                            ${Number(p.amount).toFixed(2)}
                                        </span>
                                        <span className="text-xs text-slate-500">
                                            {p.commission_count} commissions
                                        </span>
                                    </div>
                                    {role === "owner" && p.status === "pending" && (
                                        <div className="flex gap-2 pt-1">
                                            <button
                                                onClick={() => act(p.id, "mark_paid")}
                                                disabled={busy === p.id}
                                                className="flex-1 rounded-lg bg-emerald-50 py-2 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200 hover:bg-emerald-100 disabled:opacity-50"
                                            >
                                                Mark paid
                                            </button>
                                            <button
                                                onClick={() => act(p.id, "cancel")}
                                                disabled={busy === p.id}
                                                className="flex-1 rounded-lg bg-rose-50 py-2 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200 hover:bg-rose-100 disabled:opacity-50"
                                            >
                                                Cancel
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

            {/* Create payout modal */}
            <Modal
                open={showCreate}
                onClose={() => !creating && setShowCreate(false)}
                title="Create payout"
                subtitle="Bundle all approved, unpaid commissions into a single payout."
                footer={
                    <>
                        <button
                            onClick={() => setShowCreate(false)}
                            disabled={creating}
                            className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={createPayout}
                            disabled={!selectedAff || creating || loadingAff}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-500 disabled:opacity-50"
                        >
                            {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                            Create payout
                        </button>
                    </>
                }
            >
                {loadingAff ? (
                    <div className="space-y-2">
                        <Skeleton className="h-10 w-full" />
                        <Skeleton className="h-10 w-full" />
                    </div>
                ) : affiliates.length === 0 ? (
                    <div className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-700 ring-1 ring-inset ring-amber-200">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                        No affiliates have approved, unpaid commissions right now.
                    </div>
                ) : (
                    <>
                        <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            Affiliate
                        </label>
                        <select
                            value={selectedAff}
                            onChange={(e) => setSelectedAff(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                        >
                            <option value="">— Select affiliate —</option>
                            {affiliates.map((a) => (
                                <option key={a.id} value={a.id}>
                                    {a.name || a.email} · {a.referral_code} · $
                                    {Number(a.unpaid).toFixed(2)} unpaid
                                </option>
                            ))}
                        </select>

                        {selected && (
                            <div className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
                                <div className="flex items-center gap-3">
                                    <Avatar
                                        name={selected.name}
                                        email={selected.email}
                                        size={40}
                                    />
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-semibold text-slate-900">
                                            {selected.name || selected.email}
                                        </p>
                                        <p className="truncate font-mono text-[11px] text-slate-500">
                                            {selected.referral_code}
                                        </p>
                                    </div>
                                </div>
                                <div className="mt-3 flex items-center justify-between border-t border-indigo-100 pt-3">
                                    <span className="text-xs font-medium text-slate-600">
                                        Payout amount
                                    </span>
                                    <span className="text-lg font-bold tabular-nums text-indigo-600">
                                        ${Number(selected.unpaid).toFixed(2)}
                                    </span>
                                </div>
                            </div>
                        )}

                        <p className="mt-4 text-[11px] text-slate-500">
                            This will mark all approved, unpaid commissions for the
                            selected affiliate as{" "}
                            <span className="font-semibold text-slate-700">paid</span>{" "}
                            and create a payout record in{" "}
                            <span className="font-semibold text-slate-700">pending</span>{" "}
                            status.
                        </p>
                    </>
                )}
            </Modal>
        </div>
    );
}