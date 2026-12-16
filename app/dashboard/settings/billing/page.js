"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import {
    CreditCard,
    Sparkles,
    Check,
    RefreshCw,
    Loader2,
    X,
    Calendar,
    Clock,
    CheckCircle2,
    XCircle,
    ArrowRight,
    Zap,
    Building2,
} from "lucide-react";

/* ──────────────────────────────────────────────────────────────
   Plan catalogue (display only — no pricing logic on this page)
   ────────────────────────────────────────────────────────────── */
const PLAN_META = {
    free: {
        label: "Free",
        tone: "bg-slate-100 text-slate-700 ring-slate-200",
        dot: "bg-slate-500",
        description: "For trying out the basics.",
        features: ["Up to 100 leads", "1 pipeline", "Email support"],
    },
    pro: {
        label: "Pro",
        tone: "bg-indigo-50 text-indigo-700 ring-indigo-200",
        dot: "bg-indigo-500",
        description: "For growing teams that need more room.",
        features: ["Unlimited leads", "Custom pipelines", "Priority support"],
    },
    enterprise: {
        label: "Enterprise",
        tone: "bg-violet-50 text-violet-700 ring-violet-200",
        dot: "bg-violet-500",
        description: "For larger organizations with custom needs.",
        features: ["Everything in Pro", "SSO & audit logs", "Dedicated manager"],
    },
};

const STATUS_META = {
    active: {
        label: "Active",
        icon: CheckCircle2,
        tone: "text-emerald-700 bg-emerald-50 ring-emerald-200",
    },
    cancelled: {
        label: "Cancelled",
        icon: XCircle,
        tone: "text-rose-700 bg-rose-50 ring-rose-200",
    },
    expired: {
        label: "Expired",
        icon: Clock,
        tone: "text-amber-700 bg-amber-50 ring-amber-200",
    },
    past_due: {
        label: "Past due",
        icon: Clock,
        tone: "text-amber-700 bg-amber-50 ring-amber-200",
    },
    trial: {
        label: "Trial",
        icon: Sparkles,
        tone: "text-sky-700 bg-sky-50 ring-sky-200",
    },
};

/* ────────────────────────────────────────────────────────────── */
export default function BillingPage() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const load = useCallback(async () => {
        try {
            setLoading(true);
            setError("");
            const res = await fetch("/api/billing", { cache: "no-store" });
            const json = await res.json();
            if (!json.success) throw new Error(json.message || "Failed to load billing");
            setData(json);
        } catch (e) {
            setError(e.message || "Failed to load billing");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    if (loading && !data) return <BillingSkeleton />;

    const plan = data?.plan || "free";
    const planMeta = PLAN_META[plan] || PLAN_META.free;
    const subscriptions = data?.subscriptions || [];
    const tenant = data?.tenant || {};

    // Active subscription (if any)
    const activeSub = subscriptions.find((s) => s.status === "active");
    const expiresAt = activeSub?.expires_at ? new Date(activeSub.expires_at) : null;
    const daysLeft = expiresAt
        ? Math.ceil((expiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
        : null;

    return (
        <div className="space-y-6">
            <PageHeader
                title="Billing"
                description="Your plan, subscription status, and history."
                action={
                    <button
                        onClick={load}
                        disabled={loading}
                        aria-label="Refresh"
                        className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-50"
                    >
                        <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                        <span className="hidden sm:inline">Refresh</span>
                    </button>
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

            {/* Current plan hero */}
            <section className="relative overflow-hidden rounded-2xl border border-slate-200/70 bg-white p-6 shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-gradient-to-br from-indigo-500/10 to-violet-500/10 blur-2xl" />
                <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex items-start gap-4">
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-900/30">
                            <Sparkles className="h-7 w-7" />
                        </div>
                        <div>
                            <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                                Current plan
                            </p>
                            <div className="mt-1 flex items-center gap-2">
                                <h2 className="text-3xl font-bold tracking-tight text-slate-900">
                                    {planMeta.label}
                                </h2>
                                <span
                                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${planMeta.tone}`}
                                >
                                    <span className={`h-1.5 w-1.5 rounded-full ${planMeta.dot}`} />
                                    {planMeta.label}
                                </span>
                            </div>
                            <p className="mt-1 text-sm text-slate-500">
                                {planMeta.description}
                            </p>

                            {expiresAt && (
                                <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-slate-500">
                                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                    Renews on {expiresAt.toLocaleDateString(undefined, {
                                        year: "numeric",
                                        month: "short",
                                        day: "numeric",
                                    })}
                                    {daysLeft != null && (
                                        <span
                                            className={`ml-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${daysLeft <= 7
                                                    ? "bg-rose-50 text-rose-700"
                                                    : "bg-slate-100 text-slate-600"
                                                }`}
                                        >
                                            {daysLeft > 0
                                                ? `${daysLeft} day${daysLeft === 1 ? "" : "s"} left`
                                                : "Expired"}
                                        </span>
                                    )}
                                </p>
                            )}
                        </div>
                    </div>

                    <Link
                        href="/dashboard/settings/billing"
                        className="inline-flex h-10 items-center gap-2 self-start rounded-lg bg-slate-900 px-4 text-sm font-medium text-white shadow-sm transition-all hover:bg-slate-800 active:scale-[0.98] lg:self-center"
                    >
                        <Zap className="h-4 w-4" />
                        Manage plan
                    </Link>
                </div>

                {/* Feature list */}
                <div className="relative mt-6 grid gap-2 border-t border-slate-100 pt-5 sm:grid-cols-3">
                    {planMeta.features.map((f) => (
                        <div
                            key={f}
                            className="flex items-center gap-2 text-xs text-slate-600"
                        >
                            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                            {f}
                        </div>
                    ))}
                </div>
            </section>

            {/* Stats row */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Stat
                    label="Active subscription"
                    value={activeSub ? "Yes" : "No"}
                    icon={CreditCard}
                    accent={activeSub ? "emerald" : "slate"}
                />
                <Stat
                    label="Total records"
                    value={subscriptions.length}
                    icon={Clock}
                    accent="indigo"
                />
                <Stat
                    label="Tenant"
                    value={tenant.name || "—"}
                    icon={Building2}
                    accent="violet"
                    sub={tenant.slug ? `Slug: ${tenant.slug}` : undefined}
                />
            </div>

            {/* Subscription history */}
            <section className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                    <div>
                        <h2 className="text-sm font-semibold text-slate-900">
                            Subscription history
                        </h2>
                        <p className="mt-0.5 text-xs text-slate-500">
                            Past and current subscriptions for this workspace.
                        </p>
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200">
                        {subscriptions.length} record{subscriptions.length === 1 ? "" : "s"}
                    </span>
                </div>

                {subscriptions.length === 0 ? (
                    <EmptyState />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[600px] text-sm">
                            <thead>
                                <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    <th className="px-5 py-3">Plan</th>
                                    <th className="px-5 py-3">Status</th>
                                    <th className="px-5 py-3">Expires</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {subscriptions.map((s) => {
                                    const sm = STATUS_META[s.status] || STATUS_META.trial;
                                    const StatusIcon = sm.icon;
                                    const pm = PLAN_META[s.plan] || PLAN_META.free;
                                    return (
                                        <tr
                                            key={s.id}
                                            className="transition-colors hover:bg-slate-50/60"
                                        >
                                            <td className="px-5 py-3">
                                                <span className="inline-flex items-center gap-2">
                                                    <span
                                                        className={`h-1.5 w-1.5 rounded-full ${pm.dot}`}
                                                    />
                                                    <span className="font-medium capitalize text-slate-900">
                                                        {s.plan || "—"}
                                                    </span>
                                                </span>
                                            </td>
                                            <td className="px-5 py-3">
                                                <span
                                                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${sm.tone}`}
                                                >
                                                    <StatusIcon className="h-3 w-3" />
                                                    {sm.label}
                                                </span>
                                            </td>
                                            <td className="px-5 py-3">
                                                {s.expires_at ? (
                                                    <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                                                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                                        {new Date(s.expires_at).toLocaleDateString(
                                                            undefined,
                                                            {
                                                                year: "numeric",
                                                                month: "short",
                                                                day: "numeric",
                                                            }
                                                        )}
                                                    </span>
                                                ) : (
                                                    <span className="text-xs text-slate-400">
                                                        —
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            <p className="text-center text-xs text-slate-400">
                Need to change plans or update payment info? Contact support.
            </p>
        </div>
    );
}

/* ──────────────────────────────────────────────────────────────
   Stat card
   ────────────────────────────────────────────────────────────── */
const ACCENTS = {
    indigo: { bg: "bg-indigo-50", icon: "text-indigo-600", ring: "ring-indigo-100" },
    violet: { bg: "bg-violet-50", icon: "text-violet-600", ring: "ring-violet-100" },
    emerald: { bg: "bg-emerald-50", icon: "text-emerald-600", ring: "ring-emerald-100" },
    slate: { bg: "bg-slate-100", icon: "text-slate-500", ring: "ring-slate-200" },
};

function Stat({ label, value, icon: Icon, accent = "indigo", sub }) {
    const a = ACCENTS[accent];
    return (
        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
            <div className="flex items-start justify-between">
                <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${a.bg} ring-1 ${a.ring}`}
                >
                    <Icon className={`h-5 w-5 ${a.icon}`} strokeWidth={1.8} />
                </div>
            </div>
            <p className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {label}
            </p>
            <p className="mt-1 truncate text-xl font-bold tracking-tight text-slate-900">
                {value}
            </p>
            {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
        </div>
    );
}

/* ──────────────────────────────────────────────────────────────
   Empty state
   ────────────────────────────────────────────────────────────── */
function EmptyState() {
    return (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-indigo-50">
                <CreditCard className="h-6 w-6 text-indigo-500" />
            </div>
            <p className="mt-4 text-base font-semibold text-slate-900">
                No subscription records yet
            </p>
            <p className="mt-1 max-w-sm text-sm text-slate-500">
                You&apos;re on the free plan. Upgrade to unlock more features.
            </p>
        </div>
    );
}

/* ──────────────────────────────────────────────────────────────
   Skeleton
   ────────────────────────────────────────────────────────────── */
function BillingSkeleton() {
    return (
        <div className="space-y-6">
            <div className="space-y-2">
                <div className="h-8 w-40 animate-pulse rounded-lg bg-slate-200" />
                <div className="h-4 w-72 animate-pulse rounded bg-slate-100" />
            </div>
            <div className="h-56 animate-pulse rounded-2xl border border-slate-200/70 bg-white" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {Array.from({ length: 3 }).map((_, i) => (
                    <div
                        key={i}
                        className="h-32 animate-pulse rounded-2xl border border-slate-200/70 bg-white"
                    />
                ))}
            </div>
            <div className="h-64 animate-pulse rounded-2xl border border-slate-200/70 bg-white" />
        </div>
    );
}