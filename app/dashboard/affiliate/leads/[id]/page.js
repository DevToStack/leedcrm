// app/dashboard/affiliate/leads/[id]/page.jsx
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import PageHeader from "@/components/PageHeader";
import RequireAffiliateMode from "@/components/affiliate/RequireAffiliateMode";
import AffiliateLeadRowActions from "@/components/affiliate/AffiliateLeadRowActions";
import {
    ArrowLeft,
    Building2,
    Mail,
    Phone,
    Calendar,
    CreditCard,
    Clock,
    CheckCircle2,
    Circle,
    DollarSign,
    TrendingUp,
    AlertCircle,
    ReceiptText,
    Copy,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";

async function fetchLead(id) {
    const h = await headers();
    const host = h.get("host");
    const proto = h.get("x-forwarded-proto") || "http";
    const cookie = h.get("cookie") || "";

    const res = await fetch(`${proto}://${host}/api/affiliate/leads/${id}`, {
        headers: { cookie },
        cache: "no-store",
    });

    if (res.status === 404) return { notFound: true };
    if (!res.ok) return { error: true };
    return res.json();
}

export default async function AffiliateLeadDetailPage({ params }) {
    const user = await getCurrentUser();
    if (!user) redirect("/login");

    const { id } = await params;
    const data = await fetchLead(id);

    if (data.notFound) notFound();

    if (data.error || !data.success) {
        return (
            <RequireAffiliateMode userId={user.id}>
                <div className="space-y-6">
                    <PageHeader
                        title="Referral"
                        description="Could not load this referral."
                    />
                    <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                        <AlertCircle className="mr-1.5 inline h-4 w-4" />
                        Failed to load referral details.
                    </div>
                </div>
            </RequireAffiliateMode>
        );
    }

    const lead = data.lead;
    const stages = data.stages || [];
    const commissions = data.commissions || [];

    const stageIdx = stages.findIndex((s) => s.status_key === lead.stage_key);
    const stageMeta = stages[stageIdx] || {};
    const stageColor = stageMeta.color || "#6366f1";
    const stageLabel =
        stageMeta.name ||
        (lead.stage_key || "new")
            .replace(/_/g, " ")
            .replace(/\b\w/g, (c) => c.toUpperCase());

    const initials =
        `${lead.first_name?.[0] || ""}${lead.last_name?.[0] || ""}`.toUpperCase() ||
        "?";

    const subStatus = (lead.subscription_status || "").toLowerCase();
    const subTone =
        subStatus === "active"
            ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
            : subStatus === "trialing"
                ? "bg-sky-50 text-sky-700 ring-sky-200"
                : subStatus === "past_due"
                    ? "bg-amber-50 text-amber-700 ring-amber-200"
                    : subStatus === "canceled"
                        ? "bg-rose-50 text-rose-700 ring-rose-200"
                        : "bg-slate-50 text-slate-600 ring-slate-200";

    // Commission totals for this referral
    const commTotals = commissions.reduce(
        (acc, c) => {
            const amt = Number(c.commission_amount) || 0;
            if (c.status === "paid") acc.paid += amt;
            else if (c.status === "approved") acc.approved += amt;
            else if (c.status === "pending") acc.pending += amt;
            return acc;
        },
        { paid: 0, approved: 0, pending: 0 }
    );
    const commTotal = commTotals.paid + commTotals.approved + commTotals.pending;

    return (
        <RequireAffiliateMode userId={user.id}>
            <div className="space-y-6">
                <PageHeader
                    title={`${lead.first_name || ""} ${lead.last_name || ""}`.trim() || "Referral"}
                    description={`Referral · ${lead.email || "no email"}`}
                    action={
                        <div className="flex items-center gap-2">
                            <Link
                                href="/dashboard/affiliate/leads"
                                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm transition-all hover:bg-slate-50 active:scale-[0.98]"
                            >
                                <ArrowLeft className="h-4 w-4" /> All referrals
                            </Link>
                            <AffiliateLeadRowActions lead={lead} />
                        </div>
                    }
                />

                {/* Header card */}
                <section className="relative overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                    <div className="relative h-24 bg-gradient-to-br from-slate-100 via-slate-50 to-white">
                        <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-gradient-to-br from-indigo-200/40 via-violet-200/30 to-fuchsia-200/20 blur-3xl" />
                    </div>

                    <div className="relative px-6 pb-6">
                        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                            <div className="flex items-start gap-4">
                                <div className="-mt-10 flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-2xl font-bold text-white shadow-lg shadow-indigo-500/30 ring-4 ring-white">
                                    {initials}
                                </div>
                                <div className="min-w-0 pt-1">
                                    <h2 className="truncate text-xl font-semibold tracking-tight text-slate-900">
                                        {lead.first_name} {lead.last_name}
                                    </h2>
                                    <p className="mt-0.5 truncate text-sm text-slate-500">
                                        {lead.email}
                                    </p>

                                    <div className="mt-3 flex flex-wrap items-center gap-2">
                                        <span
                                            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset"
                                            style={{
                                                backgroundColor: `${stageColor}15`,
                                                color: stageColor,
                                                boxShadow: `inset 0 0 0 1px ${stageColor}30`,
                                            }}
                                        >
                                            <span
                                                className="h-1.5 w-1.5 rounded-full"
                                                style={{ backgroundColor: stageColor }}
                                            />
                                            {stageLabel}
                                        </span>
                                        {lead.plan && (
                                            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 ring-1 ring-inset ring-slate-200">
                                                <CreditCard className="h-3 w-3" />
                                                {lead.plan}
                                            </span>
                                        )}
                                        {lead.subscription_status && (
                                            <span
                                                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${subTone}`}
                                            >
                                                <span className="capitalize">
                                                    {lead.subscription_status.replace(/_/g, " ")}
                                                </span>
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {lead.referral_code && (
                                <div className="flex flex-col items-start gap-2 self-start sm:items-end">
                                    <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5">
                                        <span className="text-xs font-medium text-slate-500">
                                            Referral code
                                        </span>
                                        <code className="rounded-md bg-white px-2 py-0.5 font-mono text-xs text-slate-700 ring-1 ring-slate-200">
                                            {lead.referral_code}
                                        </code>
                                    </div>
                                    <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                                        <Calendar className="h-3 w-3 text-slate-400" />
                                        Signed up {formatDate(lead.created_at)}
                                    </span>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Stage progress */}
                    {stages.length > 0 && (
                        <div className="border-t border-slate-100 px-6 py-4">
                            <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                Pipeline stage
                            </p>
                            <StageProgress
                                stages={stages}
                                currentKey={lead.stage_key}
                            />
                        </div>
                    )}
                </section>

                {/* Two-column: details + commissions */}
                <div className="grid gap-6 lg:grid-cols-3">
                    {/* Left: contact + subscription details */}
                    <section className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)] lg:col-span-1">
                        <div className="mb-4 flex items-center gap-2">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 ring-1 ring-indigo-100">
                                <Building2 className="h-4 w-4 text-indigo-600" />
                            </div>
                            <div>
                                <h3 className="text-sm font-semibold text-slate-900">
                                    Contact
                                </h3>
                                <p className="text-xs text-slate-500">
                                    Referral details
                                </p>
                            </div>
                        </div>

                        <dl className="space-y-3">
                            <Field
                                label="Email"
                                value={
                                    lead.email ? (
                                        <a
                                            href={`mailto:${lead.email}`}
                                            className="text-indigo-600 hover:underline"
                                        >
                                            {lead.email}
                                        </a>
                                    ) : (
                                        "—"
                                    )
                                }
                                icon={Mail}
                            />
                            <Field
                                label="Phone"
                                value={lead.phone || "—"}
                                icon={Phone}
                            />
                            <Field
                                label="Company"
                                value={lead.company || "—"}
                                icon={Building2}
                            />
                            <Field
                                label="Plan"
                                value={
                                    lead.plan ? (
                                        <span className="capitalize">
                                            {lead.plan}
                                        </span>
                                    ) : (
                                        "—"
                                    )
                                }
                                icon={CreditCard}
                            />
                            <Field
                                label="Subscription"
                                value={
                                    lead.subscription_status ? (
                                        <span
                                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${subTone}`}
                                        >
                                            <span className="capitalize">
                                                {lead.subscription_status.replace(/_/g, " ")}
                                            </span>
                                        </span>
                                    ) : (
                                        "—"
                                    )
                                }
                                icon={Circle}
                            />
                            <Field
                                label="Plan expires"
                                value={formatDate(lead.plan_expires_at)}
                                icon={Calendar}
                            />
                            <Field
                                label="Last commission"
                                value={formatDate(lead.last_commission_at)}
                                icon={DollarSign}
                            />
                        </dl>

                        {lead.notes && (
                            <div className="mt-4 border-t border-slate-100 pt-4">
                                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    Notes
                                </p>
                                <p className="text-sm text-slate-700">
                                    {lead.notes}
                                </p>
                            </div>
                        )}
                    </section>

                    {/* Right: commission summary + table */}
                    <section className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)] lg:col-span-2">
                        <div className="mb-4 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 ring-1 ring-emerald-100">
                                    <ReceiptText className="h-4 w-4 text-emerald-600" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-semibold text-slate-900">
                                        Commissions
                                    </h3>
                                    <p className="text-xs text-slate-500">
                                        Earned from this referral
                                    </p>
                                </div>
                            </div>
                            <span className="text-sm font-bold tabular-nums text-slate-900">
                                {formatMoney(commTotal)}
                            </span>
                        </div>

                        <div className="mb-4 grid grid-cols-3 gap-3">
                            <MiniStat
                                label="Pending"
                                value={formatMoney(commTotals.pending)}
                                tone="bg-amber-50 text-amber-700 ring-amber-200"
                            />
                            <MiniStat
                                label="Approved"
                                value={formatMoney(commTotals.approved)}
                                tone="bg-indigo-50 text-indigo-700 ring-indigo-200"
                            />
                            <MiniStat
                                label="Paid"
                                value={formatMoney(commTotals.paid)}
                                tone="bg-emerald-50 text-emerald-700 ring-emerald-200"
                            />
                        </div>

                        {commissions.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-10 text-center">
                                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
                                    <ReceiptText className="h-5 w-5 text-slate-400" />
                                </div>
                                <p className="mt-3 text-sm font-medium text-slate-700">
                                    No commissions yet
                                </p>
                                <p className="mt-1 text-xs text-slate-500">
                                    Commissions appear after the first billing cycle.
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="border-b border-slate-100 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                            <th className="pb-2 pr-3">Period</th>
                                            <th className="pb-2 pr-3">Event</th>
                                            <th className="pb-2 pr-3">Plan</th>
                                            <th className="pb-2 pr-3 text-right">Sub</th>
                                            <th className="pb-2 pr-3 text-right">Rate</th>
                                            <th className="pb-2 pr-3 text-right">Commission</th>
                                            <th className="pb-2">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {commissions.map((c) => (
                                            <tr key={c.id}>
                                                <td className="py-2 pr-3 font-mono text-xs text-slate-600">
                                                    {c.billing_period}
                                                </td>
                                                <td className="py-2 pr-3 text-xs capitalize text-slate-700">
                                                    {c.event_type?.replace(/_/g, " ") || "—"}
                                                </td>
                                                <td className="py-2 pr-3 text-xs capitalize text-slate-700">
                                                    {c.plan || "—"}
                                                </td>
                                                <td className="py-2 pr-3 text-right text-xs tabular-nums text-slate-600">
                                                    {formatMoney(c.subscription_amount)}
                                                </td>
                                                <td className="py-2 pr-3 text-right text-xs tabular-nums text-slate-600">
                                                    {Number(c.commission_rate) || 0}%
                                                </td>
                                                <td className="py-2 pr-3 text-right text-xs font-semibold tabular-nums text-slate-900">
                                                    {formatMoney(c.commission_amount)}
                                                </td>
                                                <td className="py-2">
                                                    <span
                                                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ring-1 ring-inset ${c.status === "paid"
                                                                ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                                                                : c.status === "approved"
                                                                    ? "bg-indigo-50 text-indigo-700 ring-indigo-200"
                                                                    : c.status === "pending"
                                                                        ? "bg-amber-50 text-amber-700 ring-amber-200"
                                                                        : "bg-slate-50 text-slate-600 ring-slate-200"
                                                            }`}
                                                    >
                                                        {c.status}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </div>
            </div>
        </RequireAffiliateMode>
    );
}

/* ──────────────────────────────────────────────────────────────
   Sub-components
   ────────────────────────────────────────────────────────────── */
function StageProgress({ stages, currentKey }) {
    const currentIdx = stages.findIndex((s) => s.status_key === currentKey);
    const wonStage = stages.find((s) => s.is_won);
    const lostStage = stages.find((s) => s.is_lost);
    const isTerminal =
        currentKey === wonStage?.status_key || currentKey === lostStage?.status_key;

    // Show the linear sequence, but drop the "lost" branch if we're not on it
    const sequence = stages.filter(
        (s) => !s.is_lost || s.status_key === currentKey
    );

    return (
        <ol className="flex flex-wrap items-center gap-2">
            {sequence.map((s, i) => {
                const reached = currentIdx >= 0 && i <= currentIdx;
                const isCurrent = s.status_key === currentKey;
                const color = s.color || "#6366f1";
                return (
                    <li key={s.status_key} className="flex items-center gap-2">
                        <span
                            className={`flex h-7 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium ring-1 ring-inset transition-colors ${isCurrent
                                    ? "text-white"
                                    : reached
                                        ? "bg-slate-50 text-slate-700 ring-slate-200"
                                        : "bg-white text-slate-400 ring-slate-200"
                                }`}
                            style={
                                isCurrent
                                    ? { backgroundColor: color, boxShadow: `inset 0 0 0 1px ${color}` }
                                    : undefined
                            }
                        >
                            {reached ? (
                                <CheckCircle2 className="h-3 w-3" />
                            ) : (
                                <Circle className="h-3 w-3" />
                            )}
                            {s.name}
                        </span>
                        {i < sequence.length - 1 && (
                            <span
                                className={`h-px w-6 ${currentIdx > i
                                        ? "bg-slate-300"
                                        : "bg-slate-200"
                                    }`}
                            />
                        )}
                    </li>
                );
            })}
        </ol>
    );
}

function Field({ label, value, icon: Icon }) {
    return (
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3 last:border-0 last:pb-0">
            <dt className="flex items-center gap-2 text-xs font-medium text-slate-500">
                {Icon && <Icon className="h-3.5 w-3.5 text-slate-400" />}
                {label}
            </dt>
            <dd className="text-right text-sm font-medium text-slate-900">
                {value}
            </dd>
        </div>
    );
}

function MiniStat({ label, value, tone }) {
    return (
        <div className={`rounded-xl px-3 py-2 ring-1 ring-inset ${tone}`}>
            <p className="text-[10px] font-semibold uppercase tracking-wider opacity-80">
                {label}
            </p>
            <p className="mt-0.5 text-sm font-bold tabular-nums">{value}</p>
        </div>
    );
}

function formatDate(date) {
    if (!date) return "—";
    return new Date(date).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
    });
}

const INR = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
});
function formatMoney(v) {
    return INR.format(Number.isFinite(Number(v)) ? Number(v) : 0);
}