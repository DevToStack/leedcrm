"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import {
    ArrowLeft,
    RefreshCw,
    Loader2,
    X,
    Calendar,
    Clock,
    CheckCircle2,
    XCircle,
    Sparkles,
    RotateCcw,
    Pause,
    Play,
    Receipt,
    Users,
    GitBranch,
    TrendingUp,
} from "lucide-react";
import ConfirmDialog from "@/components/ConfirmDialog";
import { useToast } from "@/components/Toast";

/* ────────────────────────────────────────────────────────────── */
const PLAN_LABELS = {
    free: "Free",
    starter: "Starter",
    pro: "Pro",
    enterprise: "Enterprise",
};

const PLAN_DOTS = {
    free: "bg-slate-500",
    starter: "bg-sky-500",
    pro: "bg-indigo-500",
    enterprise: "bg-violet-500",
};

const STATUS_META = {
    active: { label: "Active", icon: CheckCircle2, tone: "text-emerald-700 bg-emerald-50 ring-emerald-200" },
    paused: { label: "Paused", icon: Clock, tone: "text-slate-700 bg-slate-100 ring-slate-200" },
    cancelled: { label: "Cancelled", icon: XCircle, tone: "text-rose-700 bg-rose-50 ring-rose-200" },
    expired: { label: "Expired", icon: Clock, tone: "text-amber-700 bg-amber-50 ring-amber-200" },
    past_due: { label: "Past due", icon: Clock, tone: "text-amber-700 bg-amber-50 ring-amber-200" },
    trial: { label: "Trial", icon: Sparkles, tone: "text-sky-700 bg-sky-50 ring-sky-200" },
};

function fmtDate(v) {
    if (!v) return "—";
    return new Date(v).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
    });
}

function fmtDateTime(v) {
    if (!v) return "—";
    return new Date(v).toLocaleString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function daysUntil(v) {
    if (!v) return null;
    return Math.ceil((new Date(v).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

function limitLabel(n) {
    return n == null ? "Unlimited" : Number(n).toLocaleString();
}

/* ────────────────────────────────────────────────────────────── */
export default function BillingHistoryPage() {
    const toast = useToast();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [busyId, setBusyId] = useState(null);
    const [confirm, setConfirm] = useState(null); // { action, sub }

    const load = useCallback(async () => {
        try {
            setLoading(true);
            setError("");
            const res = await fetch("/api/billing", { cache: "no-store" });
            const json = await res.json();
            if (!json.success) throw new Error(json.message || "Failed to load");
            setData(json);
        } catch (e) {
            setError(e.message || "Failed to load history");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    async function runAction(action, sub) {
        setBusyId(sub.id);
        try {
            const url =
                action === "cancel"
                    ? `/api/billing/${sub.id}/cancel`
                    : action === "pause"
                        ? `/api/billing/${sub.id}/pause`
                        : `/api/billing/${sub.id}/resume`;

            const res = await fetch(url, { method: "POST" });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || json.success === false) {
                throw new Error(json.message || `Failed to ${action}`);
            }
            toast.success(
                action === "cancel"
                    ? "Subscription cancelled"
                    : action === "pause"
                        ? "Subscription paused"
                        : "Subscription resumed"
            );
            setConfirm(null);
            await load();
        } catch (e) {
            toast.error(e.message || `Failed to ${action}`);
        } finally {
            setBusyId(null);
        }
    }

    if (loading && !data) return <HistorySkeleton />;

    const subscriptions = data?.subscriptions || [];

    return (
        <div className="space-y-6">
            <PageHeader
                title="Billing history"
                description="All subscriptions, purchases, and status changes for this workspace."
                action={
                    <div className="flex items-center gap-2">
                        <Link
                            href="/dashboard/settings/billing"
                            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50"
                        >
                            <ArrowLeft className="h-4 w-4" />
                            <span className="hidden sm:inline">Back to billing</span>
                        </Link>
                        <button
                            onClick={load}
                            disabled={loading}
                            aria-label="Refresh"
                            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-50"
                        >
                            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                            <span className="hidden sm:inline">Refresh</span>
                        </button>
                    </div>
                }
            />

            {error && (
                <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    <span>{error}</span>
                    <button
                        onClick={() => setError("")}
                        className="rounded p-1 hover:bg-rose-100"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>
            )}

            <section className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                    <div className="flex items-center gap-2">
                        <Receipt className="h-4 w-4 text-slate-400" />
                        <div>
                            <h2 className="text-sm font-semibold text-slate-900">
                                Subscription &amp; purchase history
                            </h2>
                            <p className="mt-0.5 text-xs text-slate-500">
                                Includes status changes, expiry dates, and usage snapshots.
                            </p>
                        </div>
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200">
                        {subscriptions.length} record{subscriptions.length === 1 ? "" : "s"}
                    </span>
                </div>

                {subscriptions.length === 0 ? (
                    <EmptyState />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[1080px] text-sm">
                            <thead>
                                <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    <th className="px-5 py-3">Plan</th>
                                    <th className="px-5 py-3">Status</th>
                                    <th className="px-5 py-3">Started</th>
                                    <th className="px-5 py-3">Expires</th>
                                    <th className="px-5 py-3">Days left</th>
                                    <th className="px-5 py-3">Usage / limits</th>
                                    <th className="px-5 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {subscriptions.map((s) => {
                                    const sm = STATUS_META[s.status] || STATUS_META.trial;
                                    const StatusIcon = sm.icon;
                                    const dot = PLAN_DOTS[s.plan] || "bg-slate-400";
                                    const planLabel = PLAN_LABELS[s.plan] || s.plan || "—";
                                    const dLeft = daysUntil(s.expires_at);
                                    const isActive = s.status === "active";
                                    const isPaused = s.status === "paused";
                                    const canPause = isActive;
                                    const canResume = isPaused && (dLeft == null || dLeft > 0);
                                    const canCancel = isActive || isPaused;
                                    const busy = busyId === s.id;

                                    const u = s.usage || {};
                                    const leads = u.leads || { used: 0, limit: null };
                                    const pipelines = u.pipelines || { used: 0, limit: null };
                                    const users = u.users || { used: 0, limit: null };

                                    return (
                                        <tr
                                            key={s.id}
                                            className="align-top transition-colors hover:bg-slate-50/60"
                                        >
                                            {/* Plan */}
                                            <td className="px-5 py-3">
                                                <span className="inline-flex items-center gap-2">
                                                    <span className={`h-2 w-2 rounded-full ${dot}`} />
                                                    <span className="font-medium text-slate-900">
                                                        {planLabel}
                                                    </span>
                                                </span>
                                                <p className="mt-0.5 text-[11px] text-slate-400">
                                                    #{s.id}
                                                </p>
                                            </td>

                                            {/* Status */}
                                            <td className="px-5 py-3">
                                                <span
                                                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${sm.tone}`}
                                                >
                                                    <StatusIcon className="h-3 w-3" />
                                                    {sm.label}
                                                </span>
                                            </td>

                                            {/* Started */}
                                            <td className="px-5 py-3">
                                                <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                                                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                                    {fmtDate(s.starts_at || s.created_at)}
                                                </span>
                                            </td>

                                            {/* Expires */}
                                            <td className="px-5 py-3">
                                                {s.expires_at ? (
                                                    <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                                                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                                        {fmtDateTime(s.expires_at)}
                                                    </span>
                                                ) : (
                                                    <span className="text-xs text-slate-400">—</span>
                                                )}
                                            </td>

                                            {/* Days left */}
                                            <td className="px-5 py-3">
                                                {dLeft == null ? (
                                                    <span className="text-xs text-slate-400">—</span>
                                                ) : (
                                                    <span
                                                        className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${dLeft <= 0
                                                                ? "bg-rose-50 text-rose-700"
                                                                : dLeft <= 7
                                                                    ? "bg-amber-50 text-amber-700"
                                                                    : "bg-slate-100 text-slate-600"
                                                            }`}
                                                    >
                                                        <Clock className="h-3 w-3" />
                                                        {dLeft > 0 ? `${dLeft}d` : "Expired"}
                                                    </span>
                                                )}
                                            </td>

                                            {/* Usage / limits */}
                                            <td className="px-5 py-3">
                                                <div className="space-y-1 text-[11px] text-slate-600">
                                                    <div className="flex items-center gap-1.5">
                                                        <TrendingUp className="h-3 w-3 text-indigo-500" />
                                                        <span className="font-medium tabular-nums">
                                                            {leads.used}
                                                        </span>
                                                        <span className="text-slate-400">/</span>
                                                        <span className="tabular-nums">
                                                            {limitLabel(leads.limit)}
                                                        </span>
                                                        <span className="text-slate-400">leads</span>
                                                    </div>
                                                    <div className="flex items-center gap-1.5">
                                                        <GitBranch className="h-3 w-3 text-violet-500" />
                                                        <span className="font-medium tabular-nums">
                                                            {pipelines.used}
                                                        </span>
                                                        <span className="text-slate-400">/</span>
                                                        <span className="tabular-nums">
                                                            {limitLabel(pipelines.limit)}
                                                        </span>
                                                        <span className="text-slate-400">pipelines</span>
                                                    </div>
                                                    <div className="flex items-center gap-1.5">
                                                        <Users className="h-3 w-3 text-emerald-500" />
                                                        <span className="font-medium tabular-nums">
                                                            {users.used}
                                                        </span>
                                                        <span className="text-slate-400">/</span>
                                                        <span className="tabular-nums">
                                                            {limitLabel(users.limit)}
                                                        </span>
                                                        <span className="text-slate-400">seats</span>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Actions */}
                                            <td className="px-5 py-3">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    {canResume && (
                                                        <button
                                                            onClick={() =>
                                                                setConfirm({ action: "resume", sub: s })
                                                            }
                                                            disabled={busy}
                                                            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 text-xs font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                                                        >
                                                            {busy ? (
                                                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                            ) : (
                                                                <Play className="h-3.5 w-3.5" />
                                                            )}
                                                            Resume
                                                        </button>
                                                    )}
                                                    {canPause && (
                                                        <button
                                                            onClick={() =>
                                                                setConfirm({ action: "pause", sub: s })
                                                            }
                                                            disabled={busy}
                                                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
                                                        >
                                                            {busy ? (
                                                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                            ) : (
                                                                <Pause className="h-3.5 w-3.5" />
                                                            )}
                                                            Pause
                                                        </button>
                                                    )}
                                                    {canCancel && (
                                                        <button
                                                            onClick={() =>
                                                                setConfirm({ action: "cancel", sub: s })
                                                            }
                                                            disabled={busy}
                                                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                                                        >
                                                            <XCircle className="h-3.5 w-3.5" />
                                                            Cancel
                                                        </button>
                                                    )}
                                                    {!canPause && !canResume && !canCancel && (
                                                        <span className="text-[11px] text-slate-400">
                                                            —
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {/* Action confirm dialog */}
            <ConfirmDialog
                open={Boolean(confirm)}
                tone={
                    confirm?.action === "cancel"
                        ? "danger"
                        : confirm?.action === "pause"
                            ? "warning"
                            : "default"
                }
                title={
                    confirm?.action === "cancel"
                        ? `Cancel ${PLAN_LABELS[confirm.sub?.plan] || ""} subscription?`
                        : confirm?.action === "pause"
                            ? `Pause ${PLAN_LABELS[confirm.sub?.plan] || ""} subscription?`
                            : `Resume ${PLAN_LABELS[confirm?.sub?.plan] || ""} subscription?`
                }
                description={
                    confirm?.action === "cancel"
                        ? `Subscription #${confirm.sub?.id} will be marked cancelled. You'll keep access until ${fmtDate(confirm.sub?.expires_at)}.`
                        : confirm?.action === "pause"
                            ? `Subscription #${confirm.sub?.id} will be paused. Access to its features stops immediately; you can resume it later while it still has time left.`
                            : `Subscription #${confirm?.sub?.id} will become the active plan again.`
                }
                confirmLabel={
                    busyId
                        ? "Processing…"
                        : confirm?.action === "cancel"
                            ? "Cancel subscription"
                            : confirm?.action === "pause"
                                ? "Pause"
                                : "Resume"
                }
                loading={busyId !== null}
                onConfirm={() => confirm && runAction(confirm.action, confirm.sub)}
                onCancel={() => {
                    if (busyId === null) setConfirm(null);
                }}
            />
        </div>
    );
}

/* ────────────────────────────────────────────────────────────── */
function EmptyState() {
    return (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-indigo-50">
                <Receipt className="h-6 w-6 text-indigo-500" />
            </div>
            <p className="mt-4 text-base font-semibold text-slate-900">
                No purchases yet
            </p>
            <p className="mt-1 max-w-sm text-sm text-slate-500">
                When you upgrade or switch plans, the records will appear here.
            </p>
        </div>
    );
}

function HistorySkeleton() {
    return (
        <div className="space-y-6">
            <div className="space-y-2">
                <div className="h-8 w-48 animate-pulse rounded-lg bg-slate-200" />
                <div className="h-4 w-80 animate-pulse rounded bg-slate-100" />
            </div>
            <div className="h-[480px] animate-pulse rounded-2xl border border-slate-200/70 bg-white" />
        </div>
    );
}