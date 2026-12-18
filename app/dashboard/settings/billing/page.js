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
    Users,
    GitBranch,
    TrendingUp,
    AlertTriangle,
} from "lucide-react";
import ConfirmDialog from "@/components/ConfirmDialog";
import { useToast } from "@/components/Toast";
import { PLAN_PRICES } from "@/lib/planConstants";

/* ──────────────────────────────────────────────────────────────
   Ashfree SDK loader — lazy, avoids bloating initial bundle
   ────────────────────────────────────────────────────────────── */
async function loadAshfree() {
    if (typeof window === "undefined") return null;
    if (window.Cashfree) return window.Cashfree;

    await new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = "https://sdk.cashfree.com/js/v3/cashfree.js";
        s.async = true;
        s.onload = resolve;
        s.onerror = () => reject(new Error("Failed to load payment SDK"));
        document.body.appendChild(s);
    });

    return window.Cashfree;
}

/* ──────────────────────────────────────────────────────────────
   Plan catalogue (display) — prices derived from lib/plans.js
   ────────────────────────────────────────────────────────────── */
const PLAN_META = {
    free: {
        label: "Free",
        tone: "bg-slate-100 text-slate-700 ring-slate-200",
        dot: "bg-slate-500",
        description: "Get started with the essentials.",
        period: "forever",
        features: [
            "1 owner + 1 agent",
            "100 leads",
            "1 pipeline",
            "Basic lead management",
            "Custom tags",
            "Basic task assignments",
            "Activity records & notes",
            "Basic search & filtering",
        ],
    },
    starter: {
        label: "Starter",
        tone: "bg-sky-50 text-sky-700 ring-sky-200",
        dot: "bg-sky-500",
        description: "For small teams getting organized.",
        period: "per month",
        features: [
            "1 owner + 2 agents",
            "1,000 leads",
            "2 pipelines with stages",
            "Drag & drop progression",
            "Task management page",
            "Full activity tracking",
            "Advanced filtering",
        ],
    },
    pro: {
        label: "Pro",
        tone: "bg-indigo-50 text-indigo-700 ring-indigo-200",
        dot: "bg-indigo-500",
        description: "For growing teams that need more room.",
        period: "per month",
        features: [
            "1 owner + 5 agents",
            "5,000 leads",
            "5 pipelines",
            "Multi-team invitations",
            "Advanced task assignment",
            "Team activity tracking",
            "Customizable pipelines",
            "Enhanced pipeline management",
        ],
    },
    enterprise: {
        label: "Enterprise",
        tone: "bg-violet-50 text-violet-700 ring-violet-200",
        dot: "bg-violet-500",
        description: "For larger organizations with custom needs.",
        period: "contact us",
        features: [
            "1 owner + 15 agents",
            "20,000 leads",
            "Unlimited pipelines",
            "File attachments",
            "Advanced permissions",
            "Advanced activity history",
            "Team management",
        ],
    },
};

const PLAN_ORDER = ["free", "starter", "pro", "enterprise"];

// Derive display price from the single source of truth (lib/plans.js)
function priceLabel(key) {
    if (key === "enterprise") return "Custom";
    const amount = PLAN_PRICES?.[key];
    if (amount == null) return "—";
    return `₹${amount}`;
}

const STATUS_META = {
    active: { label: "Active", icon: CheckCircle2, tone: "text-emerald-700 bg-emerald-50 ring-emerald-200" },
    cancelled: { label: "Cancelled", icon: XCircle, tone: "text-rose-700 bg-rose-50 ring-rose-200" },
    expired: { label: "Expired", icon: Clock, tone: "text-amber-700 bg-amber-50 ring-amber-200" },
    past_due: { label: "Past due", icon: Clock, tone: "text-amber-700 bg-amber-50 ring-amber-200" },
    trial: { label: "Trial", icon: Sparkles, tone: "text-sky-700 bg-sky-50 ring-sky-200" },
};

/* ────────────────────────────────────────────────────────────── */
export default function BillingPage() {
    const toast = useToast();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [busyPlan, setBusyPlan] = useState(null);
    const [paymentInFlight, setPaymentInFlight] = useState(false);
    const [confirmPlan, setConfirmPlan] = useState(null);
    const [confirmCancel, setConfirmCancel] = useState(false);
    const [cancelling, setCancelling] = useState(false);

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

    // Handle return-from-redirect (if Ashfree ever redirects instead of modal)
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const orderId = params.get("order_id");
        if (!orderId) return;

        (async () => {
            try {
                const res = await fetch("/api/billing/verify-payment", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ orderId }),
                });
                const json = await res.json().catch(() => ({}));
                if (json.success) toast.success("Payment confirmed");
                else toast.error(json.message || "Payment not confirmed");
            } catch (e) {
                toast.error(e.message || "Payment verification failed");
            } finally {
                window.history.replaceState({}, "", window.location.pathname);
                await load();
            }
        })();
    }, [load, toast]);

    async function switchPlan(targetPlan) {
        if (!confirmPlan) return;
        setBusyPlan(targetPlan);

        try {
            // Step 1: Create order on server
            const res = await fetch("/api/billing/subscribe", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ plan: targetPlan }),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || json.success === false) {
                throw new Error(json.message || "Failed to switch plan");
            }

            // Step 2: Free plan → done immediately
            if (!json.requiresPayment) {
                toast.success(`Switched to ${PLAN_META[targetPlan]?.label || targetPlan}`);
                setConfirmPlan(null);
                await load();
                return;
            }

            // Step 3: Paid plan → open Ashfree checkout
            setConfirmPlan(null); // close our confirm dialog before opening checkout
            setPaymentInFlight(true);

            const Cashfree = await loadAshfree();
            if (!Cashfree) throw new Error("Payment SDK failed to load");

            const cashfree = Cashfree({
                mode: process.env.NEXT_PUBLIC_ASHFREE_MODE || "sandbox",
            });

            const checkoutResult = await cashfree.checkout({
                paymentSessionId: json.paymentSessionId,
                redirectTarget: "_modal",
            });

            if (checkoutResult?.error) {
                throw new Error(
                    checkoutResult.error.message || "Payment was not completed"
                );
            }

            // Step 4: Verify server-side (never trust client result alone)
            const vRes = await fetch("/api/billing/verify-payment", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ orderId: json.orderId }),
            });
            const vJson = await vRes.json().catch(() => ({}));

            if (!vRes.ok || vJson.success === false) {
                throw new Error(vJson.message || "Payment verification failed");
            }

            toast.success(
                `Upgraded to ${PLAN_META[targetPlan]?.label || targetPlan}`
            );
            await load();
        } catch (e) {
            toast.error(e.message || "Failed to switch plan");
            // Reload to reflect true state (payment may or may not have gone through)
            await load();
        } finally {
            setBusyPlan(null);
            setPaymentInFlight(false);
        }
    }

    async function cancelSubscription() {
        setCancelling(true);
        try {
            const res = await fetch("/api/billing/cancel", { method: "POST" });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || json.success === false) {
                throw new Error(json.message || "Failed to cancel");
            }
            toast.success("Subscription cancelled");
            setConfirmCancel(false);
            await load();
        } catch (e) {
            toast.error(e.message || "Failed to cancel");
        } finally {
            setCancelling(false);
        }
    }

    if (loading && !data) return <BillingSkeleton />;

    const plan = data?.plan || "free";
    const planMeta = PLAN_META[plan] || PLAN_META.free;
    const subscriptions = data?.subscriptions || [];
    const tenant = data?.tenant || {};
    const usage = data?.usage || {};

    const activeSub = subscriptions.find((s) => s.status === "active");
    const expiresAt = activeSub?.expires_at ? new Date(activeSub.expires_at) : null;
    const daysLeft = expiresAt
        ? Math.ceil((expiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
        : null;

    // Usage numbers with sensible fallbacks
    const leadsUsed = Number(usage.leads?.used ?? 0);
    const leadsLimit = usage.leads?.limit ?? null;
    const pipelinesUsed = Number(usage.pipelines?.used ?? 0);
    const pipelinesLimit = usage.pipelines?.limit ?? null;
    const usersUsed = Number(usage.users?.used ?? 0);
    const usersLimit = usage.users?.limit ?? null;

    const anyBusy = busyPlan !== null || paymentInFlight;

    return (
        <div className="space-y-6">
            <PageHeader
                title="Billing"
                description="Your plan, usage, and subscription history."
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
                                    Renews on{" "}
                                    {expiresAt.toLocaleDateString(undefined, {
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

                    <div className="flex flex-wrap items-center gap-2 lg:self-center">
                        {activeSub && plan !== "free" && (
                            <button
                                onClick={() => setConfirmCancel(true)}
                                className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                            >
                                <XCircle className="h-4 w-4" />
                                Cancel subscription
                            </button>
                        )}
                        <Link
                            href="#plans"
                            className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white shadow-sm transition-all hover:bg-slate-800 active:scale-[0.98]"
                        >
                            <Zap className="h-4 w-4" />
                            Change plan
                        </Link>
                    </div>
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

            {/* Usage meters */}
            <section className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                <div className="mb-5 flex items-center justify-between">
                    <div>
                        <h2 className="text-sm font-semibold text-slate-900">
                            Usage this period
                        </h2>
                        <p className="mt-0.5 text-xs text-slate-500">
                            How much of your plan you&apos;re using right now.
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
                    <UsageMeter
                        label="Leads"
                        used={leadsUsed}
                        limit={leadsLimit}
                        icon={TrendingUp}
                        accent="indigo"
                    />
                    <UsageMeter
                        label="Pipelines"
                        used={pipelinesUsed}
                        limit={pipelinesLimit}
                        icon={GitBranch}
                        accent="violet"
                    />
                    <UsageMeter
                        label="Team members"
                        used={usersUsed}
                        limit={usersLimit}
                        icon={Users}
                        accent="emerald"
                    />
                </div>
            </section>

            {/* Plan switcher */}
            <section id="plans" className="scroll-mt-6">
                <div className="mb-4">
                    <h2 className="text-sm font-semibold text-slate-900">
                        Available plans
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                        Upgrades are processed through secure payment. Downgrades apply instantly.
                    </p>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                    {PLAN_ORDER.map((key) => {
                        const m = PLAN_META[key];
                        const isCurrent = key === plan;
                        const isDowngrade =
                            PLAN_ORDER.indexOf(key) < PLAN_ORDER.indexOf(plan);
                        const busy = busyPlan === key;
                        const disabled = anyBusy || isCurrent;
                        return (
                            <div
                                key={key}
                                className={`relative flex flex-col rounded-2xl border bg-white p-5 shadow-[0_1px_0_0_rgba(15,23,42,0.03)] transition-all ${isCurrent
                                    ? "border-indigo-300 ring-2 ring-indigo-500/10"
                                    : "border-slate-200/70 hover:border-slate-300"
                                    }`}
                            >
                                {isCurrent && (
                                    <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full bg-indigo-600 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white shadow-sm">
                                        Current
                                    </span>
                                )}
                                <div className="flex items-start justify-between">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <span className={`h-2 w-2 rounded-full ${m.dot}`} />
                                            <h3 className="text-base font-semibold text-slate-900">
                                                {m.label}
                                            </h3>
                                        </div>
                                        <p className="mt-1 text-xs text-slate-500">
                                            {m.description}
                                        </p>
                                    </div>
                                </div>

                                <div className="mt-4 flex items-baseline gap-1">
                                    <span className="text-2xl font-bold tracking-tight text-slate-900">
                                        {priceLabel(key)}
                                    </span>
                                    <span className="text-xs text-slate-500">
                                        {m.period}
                                    </span>
                                </div>

                                <ul className="mt-4 flex-1 space-y-2">
                                    {m.features.map((f) => (
                                        <li
                                            key={f}
                                            className="flex items-start gap-2 text-xs text-slate-600"
                                        >
                                            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                                            {f}
                                        </li>
                                    ))}
                                </ul>

                                <div className="mt-5">
                                    {isCurrent ? (
                                        <button
                                            disabled
                                            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 text-sm font-medium text-slate-400"
                                        >
                                            <Check className="h-4 w-4" />
                                            Current plan
                                        </button>
                                    ) : key === "enterprise" ? (
                                        <a
                                            href="mailto:sales@example.com"
                                            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                                        >
                                            Contact sales
                                            <ArrowRight className="h-4 w-4" />
                                        </a>
                                    ) : (
                                        <button
                                            onClick={() => setConfirmPlan(key)}
                                            disabled={disabled}
                                            className={`inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg text-sm font-medium transition-all active:scale-[0.98] disabled:opacity-60 ${isDowngrade
                                                ? "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                                                : "bg-slate-900 text-white shadow-sm hover:bg-slate-800"
                                                }`}
                                        >
                                            {(busy || paymentInFlight) && (
                                                <Loader2 className="h-4 w-4 animate-spin" />
                                            )}
                                            {isDowngrade ? "Downgrade to" : "Upgrade to"}{" "}
                                            {m.label}
                                        </button>
                                    )}
                                </div>
                            </div>
                        );
                    })}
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

            {/* Switch-plan confirm dialog */}
            <ConfirmDialog
                open={Boolean(confirmPlan)}
                tone={confirmPlan && PLAN_ORDER.indexOf(confirmPlan) > PLAN_ORDER.indexOf(plan) ? "default" : "warning"}
                title={
                    confirmPlan
                        ? `${PLAN_ORDER.indexOf(confirmPlan) > PLAN_ORDER.indexOf(plan) ? "Upgrade" : "Downgrade"} to ${PLAN_META[confirmPlan]?.label}?`
                        : ""
                }
                description={
                    confirmPlan
                        ? PLAN_ORDER.indexOf(confirmPlan) > PLAN_ORDER.indexOf(plan)
                            ? `You'll be taken to a secure payment page to pay ${priceLabel(confirmPlan)} ${PLAN_META[confirmPlan].period}. Your plan activates as soon as payment is confirmed.`
                            : `You'll move to the ${PLAN_META[confirmPlan].label} plan. Some features and limits will no longer be available.`
                        : ""
                }
                confirmLabel={
                    busyPlan
                        ? "Processing…"
                        : confirmPlan && PLAN_ORDER.indexOf(confirmPlan) > PLAN_ORDER.indexOf(plan)
                            ? "Continue to payment"
                            : "Downgrade"
                }
                loading={busyPlan !== null}
                onConfirm={() => switchPlan(confirmPlan)}
                onCancel={() => {
                    if (busyPlan === null) setConfirmPlan(null);
                }}
            />

            {/* Cancel-subscription confirm dialog */}
            <ConfirmDialog
                open={confirmCancel}
                tone="danger"
                title="Cancel your subscription?"
                description={`Your ${planMeta.label} subscription will be cancelled at the end of the current period${expiresAt
                    ? ` (${expiresAt.toLocaleDateString(undefined, {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                    })})`
                    : ""
                    }. You'll keep access until then, then drop to the Free plan.`}
                confirmLabel={cancelling ? "Cancelling…" : "Cancel subscription"}
                cancelLabel="Keep subscription"
                loading={cancelling}
                onConfirm={cancelSubscription}
                onCancel={() => {
                    if (!cancelling) setConfirmCancel(false);
                }}
            />
        </div>
    );
}

/* ──────────────────────────────────────────────────────────────
   Circular usage meter
   ────────────────────────────────────────────────────────────── */
const METER_ACCENTS = {
    indigo: { stroke: "#6366f1", ring: "ring-indigo-100", bg: "bg-indigo-50", icon: "text-indigo-600" },
    violet: { stroke: "#8b5cf6", ring: "ring-violet-100", bg: "bg-violet-50", icon: "text-violet-600" },
    emerald: { stroke: "#10b981", ring: "ring-emerald-100", bg: "bg-emerald-50", icon: "text-emerald-600" },
};

function UsageMeter({ label, used, limit, icon: Icon, accent = "indigo" }) {
    const a = METER_ACCENTS[accent];
    const hasLimit = limit != null && Number.isFinite(Number(limit)) && Number(limit) > 0;
    const pct = hasLimit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
    const unlimited = !hasLimit;
    const nearLimit = hasLimit && pct >= 85;
    const atLimit = hasLimit && pct >= 100;

    // SVG geometry
    const size = 84;
    const stroke = 8;
    const radius = (size - stroke) / 2;
    const circumference = 2 * Math.PI * radius;
    const dash = (pct / 100) * circumference;

    return (
        <div className="flex items-center gap-4">
            <div className="relative shrink-0" style={{ width: size, height: size }}>
                <svg
                    width={size}
                    height={size}
                    viewBox={`0 0 ${size} ${size}`}
                    className="-rotate-90"
                >
                    {/* Track */}
                    <circle
                        cx={size / 2}
                        cy={size / 2}
                        r={radius}
                        fill="none"
                        stroke="#e2e8f0"
                        strokeWidth={stroke}
                    />
                    {/* Progress */}
                    {!unlimited && (
                        <circle
                            cx={size / 2}
                            cy={size / 2}
                            r={radius}
                            fill="none"
                            stroke={atLimit ? "#e11d48" : nearLimit ? "#f59e0b" : a.stroke}
                            strokeWidth={stroke}
                            strokeLinecap="round"
                            strokeDasharray={`${dash} ${circumference - dash}`}
                            className="transition-all duration-500"
                        />
                    )}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                    {unlimited ? (
                        <>
                            <span className="text-lg font-bold text-slate-900">
                                ∞
                            </span>
                            <span className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                                {used} used
                            </span>
                        </>
                    ) : (
                        <>
                            <span
                                className={`text-lg font-bold tabular-nums ${atLimit
                                    ? "text-rose-600"
                                    : nearLimit
                                        ? "text-amber-600"
                                        : "text-slate-900"
                                    }`}
                            >
                                {pct}%
                            </span>
                            <span className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                                used
                            </span>
                        </>
                    )}
                </div>
            </div>

            <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                    <div
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${a.bg} ring-1 ${a.ring}`}
                    >
                        <Icon className={`h-3.5 w-3.5 ${a.icon}`} />
                    </div>
                    <p className="truncate text-sm font-medium text-slate-900">
                        {label}
                    </p>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                    {unlimited ? (
                        <>
                            <span className="font-semibold text-slate-900">{used}</span>{" "}
                            used · <span className="text-slate-400">unlimited</span>
                        </>
                    ) : (
                        <>
                            <span className="font-semibold text-slate-900">{used}</span>{" "}
                            of{" "}
                            <span className="font-semibold text-slate-900">{limit}</span>{" "}
                            used
                        </>
                    )}
                </p>
                {atLimit && (
                    <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-rose-600">
                        <AlertTriangle className="h-3 w-3" />
                        Limit reached
                    </p>
                )}
                {!atLimit && nearLimit && (
                    <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-amber-600">
                        <AlertTriangle className="h-3 w-3" />
                        Almost full
                    </p>
                )}
            </div>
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
            <div className="h-48 animate-pulse rounded-2xl border border-slate-200/70 bg-white" />
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                {Array.from({ length: 3 }).map((_, i) => (
                    <div
                        key={i}
                        className="h-64 animate-pulse rounded-2xl border border-slate-200/70 bg-white"
                    />
                ))}
            </div>
            <div className="h-64 animate-pulse rounded-2xl border border-slate-200/70 bg-white" />
        </div>
    );
}