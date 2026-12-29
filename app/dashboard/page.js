"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import AffiliateDashboard from "@/components/affiliate/AffiliateDashboard";
import { useAffiliateMode } from "@/hooks/useAffiliateMode";
// If you have UserContext wired, uncomment:
// import { useUser } from "@/lib/UserContext";
import {
    Users,
    Target,
    DollarSign,
    CheckCircle2,
    Plus,
    ArrowRight,
    RefreshCw,
    TrendingUp,
    TrendingDown,
    Clock,
    X,
    Trophy,
    BarChart3,
    Mail,
    Phone,
    Calendar,
    MessageSquare,
    Activity as ActivityIcon,
    Sparkles,
    Zap,
} from "lucide-react";

/* ──────────────────────────────────────────────────────────────
   Meta
   ────────────────────────────────────────────────────────────── */
const ACTIVITY_META = {
    note: { icon: MessageSquare, bg: "bg-slate-100", text: "text-slate-600", label: "Note" },
    call: { icon: Phone, bg: "bg-sky-100", text: "text-sky-700", label: "Call" },
    email: { icon: Mail, bg: "bg-violet-100", text: "text-violet-700", label: "Email" },
    meeting: { icon: Calendar, bg: "bg-amber-100", text: "text-amber-700", label: "Meeting" },
    status_change: { icon: RefreshCw, bg: "bg-emerald-100", text: "text-emerald-700", label: "Status change" },
    task: { icon: CheckCircle2, bg: "bg-emerald-100", text: "text-emerald-700", label: "Task" },
};

const STATUS_META = {
    new: { label: "New", color: "#0ea5e9", dot: "bg-sky-500" },
    contacted: { label: "Contacted", color: "#f59e0b", dot: "bg-amber-500" },
    qualified: { label: "Qualified", color: "#8b5cf6", dot: "bg-violet-500" },
    proposal: { label: "Proposal", color: "#f97316", dot: "bg-orange-500" },
    won: { label: "Won", color: "#10b981", dot: "bg-emerald-500" },
    lost: { label: "Lost", color: "#ef4444", dot: "bg-rose-500" },
};

const FUNNEL_ORDER = ["new", "contacted", "qualified", "proposal", "won", "lost"];

const INR = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
});
const fmt = (v) => INR.format(Number.isFinite(Number(v)) ? Number(v) : 0);
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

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

/* ──────────────────────────────────────────────────────────────
   Page
   ────────────────────────────────────────────────────────────── */
export default function DashboardHome() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // ── User id for the affiliate-mode hook ──
    // Option A: from UserContext (requires UserProvider in DashboardChrome)
    // const { user } = useUser();
    // const userId = user?.id ?? null;

    // Option B: fetch /api/auth/me once (works without context)
    const [userId, setUserId] = useState(null);
    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const res = await fetch("/api/auth/me", { cache: "no-store" });
                const json = await res.json();
                if (!cancelled && json.success) {
                    setUserId(json.user?.id ?? null);
                }
            } catch {
                /* ignore */
            }
        })();
        return () => {
            cancelled = true;
        };
    }, []);

    // ── Persistent affiliate mode (shared with Settings via localStorage) ──
    // Must be called before any early return (Rules of Hooks).
    const {
        enabled: affiliateMode,
        ready: affiliateReady,
        setEnabled: setAffiliateMode,
    } = useAffiliateMode(userId);

    // null = checking, true = affiliate, false = not an affiliate
    const [isAffiliate, setIsAffiliate] = useState(null);

    // Lightweight identity check via /api/affiliate/me
    // Only used to decide whether to show the affiliate dashboard.
    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const res = await fetch("/api/affiliate/me", { cache: "no-store" });
                const json = await res.json();
                if (!cancelled) {
                    const flag = Boolean(json?.isAffiliate ?? json?.affiliate);
                    setIsAffiliate(flag);
                    // If the user is not (or no longer) an affiliate,
                    // turn affiliate mode off so we don't render a broken view.
                    if (!flag) setAffiliateMode(false);
                }
            } catch {
                if (!cancelled) setIsAffiliate(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [setAffiliateMode]);

    const load = useCallback(async () => {
        try {
            setLoading(true);
            setError("");
            const res = await fetch("/api/dashboard", { cache: "no-store" });
            const json = await res.json();
            if (!json.success) throw new Error(json.message || "Failed to load");
            setData(json);
        } catch (e) {
            setError(e.message || "Failed to load dashboard");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    // ── Affiliate view takes over completely ──
    // Only when both the persisted flag and the affiliate identity are resolved
    // and true. affiliateReady guards against SSR hydration flicker.
    if (affiliateReady && affiliateMode && isAffiliate) {
        return (
            <div className="space-y-6">
                <PageHeader
                    title="Affiliate"
                    description="Referrals, earnings, and your referral pipeline."
                    
                />
                <AffiliateDashboard />
            </div>
        );
    }

    if (loading && !data) return <DashboardSkeleton />;

    const s = data?.stats || {};
    const recent = data?.recent || [];
    const tasks = data?.tasks || [];
    const statusBreakdown = data?.statusBreakdown || [];
    const topAgents = data?.topAgents || [];

    const total = num(s.total);
    const won = num(s.won_count);
    const lost = num(s.lost_count);
    const conversion = total > 0 ? (won / total) * 100 : 0;
    const avgDeal = num(s.avg_deal);

    // Build funnel data in stage order
    const funnelMap = Object.fromEntries(
        statusBreakdown.map((r) => [r.status, r])
    );
    const funnel = FUNNEL_ORDER.map((key) => ({
        key,
        ...STATUS_META[key],
        count: num(funnelMap[key]?.count),
        value: num(funnelMap[key]?.total_value),
    }));

    return (
        <div className="space-y-6">
            <PageHeader
                title="Overview"
                description="Your pipeline at a glance — leads, value, and momentum."
                action={
                    <div className="flex items-center gap-2">
                        <button
                            onClick={load}
                            disabled={loading}
                            aria-label="Refresh"
                            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-50"
                        >
                            <RefreshCw
                                className={`h-4 w-4 ${loading ? "animate-spin" : ""
                                    }`}
                            />
                            <span className="hidden sm:inline">Refresh</span>
                        </button>
                        <Link
                            href="/dashboard/leads/new"
                            className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white shadow-sm transition-all hover:bg-slate-800 active:scale-[0.98]"
                        >
                            <Plus className="h-4 w-4" /> New lead
                        </Link>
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

            {/* ── KPI strip ── */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <KpiCard
                    label="Total leads"
                    value={total.toLocaleString()}
                    icon={Users}
                    accent="indigo"
                    sub={`${num(s.new_count)} new this stage`}
                    delta={null}
                />
                <KpiCard
                    label="Pipeline value"
                    value={fmt(s.pipeline_value)}
                    icon={Target}
                    accent="violet"
                    sub={`${num(s.qualified_count)} qualified`}
                    delta={null}
                />
                <KpiCard
                    label="Won value"
                    value={fmt(s.won_value)}
                    icon={DollarSign}
                    accent="emerald"
                    sub={`${conversion.toFixed(1)}% conversion`}
                    delta={
                        conversion >= 20
                            ? { value: "Healthy", tone: "up" }
                            : { value: "Watch", tone: "down" }
                    }
                />
                <KpiCard
                    label="Avg deal size"
                    value={fmt(avgDeal)}
                    icon={Sparkles}
                    accent="amber"
                    sub={`${won} won · ${lost} lost`}
                    delta={null}
                />
            </div>

            {/* ── Funnel + Top agents ── */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
                <section className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)] lg:col-span-2">
                    <div className="mb-4 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 ring-1 ring-indigo-100">
                                <BarChart3 className="h-4 w-4 text-indigo-600" />
                            </div>
                            <div>
                                <h2 className="text-sm font-semibold text-slate-900">
                                    Pipeline funnel
                                </h2>
                                <p className="text-xs text-slate-500">
                                    How leads flow through stages
                                </p>
                            </div>
                        </div>
                        <Link
                            href="/dashboard/pipeline"
                            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                        >
                            Open board <ArrowRight className="h-3 w-3" />
                        </Link>
                    </div>
                    <Funnel stages={funnel} total={total} />
                </section>

                <section className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)] lg:col-span-3">
                    <div className="mb-4 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 ring-1 ring-amber-100">
                                <Trophy className="h-4 w-4 text-amber-600" />
                            </div>
                            <div>
                                <h2 className="text-sm font-semibold text-slate-900">
                                    Top agents
                                </h2>
                                <p className="text-xs text-slate-500">
                                    By won value
                                </p>
                            </div>
                        </div>
                        <Link
                            href="/dashboard/team"
                            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                        >
                            View team <ArrowRight className="h-3 w-3" />
                        </Link>
                    </div>
                    <TopAgents agents={topAgents} />
                </section>
            </div>

            {/* ── Activity + Tasks ── */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <section className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                    <div className="mb-4 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 ring-1 ring-violet-100">
                                <ActivityIcon className="h-4 w-4 text-violet-600" />
                            </div>
                            <div>
                                <h2 className="text-sm font-semibold text-slate-900">
                                    Recent activity
                                </h2>
                                <p className="text-xs text-slate-500">
                                    Latest team actions
                                </p>
                            </div>
                        </div>
                        <Link
                            href="/dashboard/leads"
                            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                        >
                            View leads <ArrowRight className="h-3 w-3" />
                        </Link>
                    </div>
                    <ActivityList items={recent} />
                </section>

                <section className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                    <div className="mb-4 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 ring-1 ring-emerald-100">
                                <Clock className="h-4 w-4 text-emerald-600" />
                            </div>
                            <div>
                                <h2 className="text-sm font-semibold text-slate-900">
                                    Upcoming tasks
                                </h2>
                                <p className="text-xs text-slate-500">
                                    Next 3 days
                                </p>
                            </div>
                        </div>
                        <Link
                            href="/dashboard/tasks"
                            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                        >
                            All tasks <ArrowRight className="h-3 w-3" />
                        </Link>
                    </div>
                    <TaskList tasks={tasks} />
                </section>
            </div>
        </div>
    );
}

/* ──────────────────────────────────────────────────────────────
   KPI card
   ────────────────────────────────────────────────────────────── */
const ACCENTS = {
    indigo: { bg: "bg-indigo-50", icon: "text-indigo-600", ring: "ring-indigo-100", bar: "bg-indigo-500" },
    violet: { bg: "bg-violet-50", icon: "text-violet-600", ring: "ring-violet-100", bar: "bg-violet-500" },
    emerald: { bg: "bg-emerald-50", icon: "text-emerald-600", ring: "ring-emerald-100", bar: "bg-emerald-500" },
    amber: { bg: "bg-amber-50", icon: "text-amber-600", ring: "ring-amber-100", bar: "bg-amber-500" },
};

function KpiCard({ label, value, icon: Icon, accent = "indigo", sub, delta }) {
    const a = ACCENTS[accent];
    return (
        <div className="group relative overflow-hidden rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_16px_32px_-16px_rgba(15,23,42,0.18)]">
            <div className="flex items-start justify-between">
                <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${a.bg} ring-1 ${a.ring} transition-transform duration-200 group-hover:scale-105`}
                >
                    <Icon className={`h-5 w-5 ${a.icon}`} strokeWidth={1.8} />
                </div>
                {delta && (
                    <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${delta.tone === "up"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-700"
                            }`}
                    >
                        {delta.tone === "up" ? (
                            <TrendingUp className="h-3 w-3" />
                        ) : (
                            <TrendingDown className="h-3 w-3" />
                        )}
                        {delta.value}
                    </span>
                )}
            </div>
            <p className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {label}
            </p>
            <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                {value}
            </p>
            {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
            <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-slate-100">
                <div className={`h-full w-2/3 ${a.bar} opacity-70`} />
            </div>
        </div>
    );
}

/* ──────────────────────────────────────────────────────────────
   Funnel
   ────────────────────────────────────────────────────────────── */
function Funnel({ stages, total }) {
    if (total === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-10 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
                    <Target className="h-5 w-5 text-slate-400" />
                </div>
                <p className="mt-3 text-sm font-medium text-slate-700">
                    No leads yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                    Add your first lead to see the funnel.
                </p>
            </div>
        );
    }

    const maxCount = Math.max(1, ...stages.map((s) => s.count));

    return (
        <div className="space-y-3">
            {stages.map((stage) => {
                const pct = (stage.count / maxCount) * 100;
                return (
                    <div key={stage.key}>
                        <div className="mb-1.5 flex items-center justify-between text-xs">
                            <div className="flex items-center gap-2">
                                <span
                                    className="h-2 w-2 rounded-full"
                                    style={{ backgroundColor: stage.color }}
                                />
                                <span className="font-medium text-slate-700">
                                    {stage.label}
                                </span>
                            </div>
                            <span className="tabular-nums text-slate-500">
                                {stage.count} · {fmt(stage.value)}
                            </span>
                        </div>
                        <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                                className="h-full rounded-full transition-all duration-500"
                                style={{
                                    width: `${Math.max(pct, stage.count > 0 ? 4 : 0)}%`,
                                    backgroundColor: stage.color,
                                }}
                            />
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

/* ──────────────────────────────────────────────────────────────
   Top agents
   ────────────────────────────────────────────────────────────── */
function TopAgents({ agents }) {
    if (!agents || agents.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-10 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
                    <Trophy className="h-5 w-5 text-slate-400" />
                </div>
                <p className="mt-3 text-sm font-medium text-slate-700">
                    No agent data yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                    Assign leads to teammates to see rankings.
                </p>
            </div>
        );
    }

    const maxWonValue = Math.max(1, ...agents.map((a) => num(a.won_value)));

    return (
        <ul className="space-y-3">
            {agents.map((agent, idx) => {
                const wv = num(agent.won_value);
                const pct = (wv / maxWonValue) * 100;
                const initials = (agent.name || "?")
                    .split(" ")
                    .map((x) => x[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase();
                const isTop = idx === 0 && wv > 0;
                const medalTone =
                    idx === 0
                        ? "bg-amber-50 text-amber-700 ring-amber-200"
                        : idx === 1
                            ? "bg-slate-50 text-slate-600 ring-slate-200"
                            : idx === 2
                                ? "bg-orange-50 text-orange-700 ring-orange-200"
                                : "bg-slate-50 text-slate-500 ring-slate-200";

                return (
                    <li key={agent.name} className="flex items-center gap-3">
                        <div
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ring-1 ${medalTone}`}
                        >
                            {idx < 3 ? idx + 1 : "–"}
                        </div>
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-[10px] font-semibold text-white shadow-sm">
                            {initials}
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-slate-900">
                                {agent.name}
                                {isTop && (
                                    <span className="ml-1.5 inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-700">
                                        <Zap className="h-2 w-2" />
                                        Top
                                    </span>
                                )}
                            </p>
                            <div className="mt-1 flex items-center gap-2">
                                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                                    <div
                                        className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-500"
                                        style={{
                                            width: `${Math.max(pct, wv > 0 ? 4 : 0)}%`,
                                        }}
                                    />
                                </div>
                                <span className="shrink-0 text-[11px] font-medium tabular-nums text-slate-600">
                                    {num(agent.won_leads)} won
                                </span>
                            </div>
                        </div>
                        <div className="shrink-0 text-right">
                            <p className="text-sm font-bold tabular-nums text-slate-900">
                                {fmt(wv)}
                            </p>
                            <p className="text-[10px] text-slate-500">
                                {num(agent.total_leads)} leads
                            </p>
                        </div>
                    </li>
                );
            })}
        </ul>
    );
}

/* ──────────────────────────────────────────────────────────────
   Activity list
   ────────────────────────────────────────────────────────────── */
function ActivityList({ items }) {
    if (!items || items.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-10 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
                    <MessageSquare className="h-5 w-5 text-slate-400" />
                </div>
                <p className="mt-3 text-sm font-medium text-slate-700">
                    Nothing here yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                    Activities will appear as your team works leads.
                </p>
            </div>
        );
    }

    return (
        <ul className="divide-y divide-slate-100">
            {items.map((a) => {
                const meta = ACTIVITY_META[a.type] || ACTIVITY_META.note;
                const Icon = meta.icon;
                const initials = (a.user_name || "S")
                    .split(" ")
                    .map((x) => x[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase();

                return (
                    <li key={a.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-[10px] font-semibold text-white">
                            {initials}
                        </div>
                        <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-sm font-medium text-slate-900">
                                    {a.user_name || "System"}
                                </span>
                                <span
                                    className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium ${meta.bg} ${meta.text}`}
                                >
                                    <Icon className="h-3 w-3" />
                                    {meta.label}
                                </span>
                            </div>
                            <p className="mt-0.5 text-sm text-slate-700">
                                <Link
                                    href={`/dashboard/leads/${a.lead_id}`}
                                    className="font-medium text-indigo-600 hover:text-indigo-700 hover:underline"
                                >
                                    {a.first_name} {a.last_name}
                                </Link>
                                {a.company && (
                                    <span className="text-slate-500">
                                        {" "}
                                        · {a.company}
                                    </span>
                                )}
                            </p>
                            {a.content && (
                                <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">
                                    {a.content}
                                </p>
                            )}
                        </div>
                        <span className="shrink-0 whitespace-nowrap text-[11px] text-slate-400">
                            {timeAgo(a.created_at)}
                        </span>
                    </li>
                );
            })}
        </ul>
    );
}

/* ──────────────────────────────────────────────────────────────
   Task list
   ────────────────────────────────────────────────────────────── */
function TaskList({ tasks }) {
    if (!tasks || tasks.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-10 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50">
                    <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                </div>
                <p className="mt-3 text-sm font-medium text-slate-700">
                    You&apos;re all caught up
                </p>
                <p className="mt-1 text-xs text-slate-500">
                    No pending tasks in the next 3 days.
                </p>
            </div>
        );
    }

    return (
        <ul className="divide-y divide-slate-100">
            {tasks.map((task) => {
                const due = task.due_date ? new Date(task.due_date) : null;
                const overdue = due && due.getTime() < Date.now();
                const dueToday =
                    due && due.toDateString() === new Date().toDateString();
                const isUrgent = overdue || dueToday;

                return (
                    <li
                        key={task.id}
                        className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
                    >
                        <div className="relative">
                            <span
                                className={`block h-2 w-2 shrink-0 rounded-full ${overdue
                                        ? "bg-rose-500"
                                        : dueToday
                                            ? "bg-amber-500"
                                            : "bg-slate-300"
                                    }`}
                            />
                            {isUrgent && (
                                <span
                                    className={`absolute -inset-1 rounded-full ${overdue
                                            ? "bg-rose-500/20"
                                            : "bg-amber-500/20"
                                        }`}
                                />
                            )}
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-slate-900">
                                {task.title}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                                {task.first_name
                                    ? `${task.first_name} ${task.last_name}`
                                    : "No lead"}
                                {task.assigned_name && ` · ${task.assigned_name}`}
                            </p>
                        </div>
                        <span
                            className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${overdue
                                    ? "bg-rose-50 text-rose-700 ring-rose-200"
                                    : dueToday
                                        ? "bg-amber-50 text-amber-700 ring-amber-200"
                                        : "bg-slate-50 text-slate-600 ring-slate-200"
                                }`}
                        >
                            {due
                                ? overdue
                                    ? `Overdue · ${due.toLocaleDateString()}`
                                    : dueToday
                                        ? `Today · ${due.toLocaleTimeString([], {
                                            hour: "2-digit",
                                            minute: "2-digit",
                                        })}`
                                        : due.toLocaleDateString()
                                : "No due date"}
                        </span>
                    </li>
                );
            })}
        </ul>
    );
}

/* ──────────────────────────────────────────────────────────────
   Skeleton
   ────────────────────────────────────────────────────────────── */
function DashboardSkeleton() {
    return (
        <div className="space-y-6">
            <div className="space-y-2">
                <div className="h-8 w-48 animate-pulse rounded-lg bg-slate-200" />
                <div className="h-4 w-72 animate-pulse rounded bg-slate-100" />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                    <div
                        key={i}
                        className="h-36 animate-pulse rounded-2xl border border-slate-200/70 bg-white"
                    />
                ))}
            </div>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
                <div className="h-72 animate-pulse rounded-2xl border border-slate-200/70 bg-white lg:col-span-2" />
                <div className="h-72 animate-pulse rounded-2xl border border-slate-200/70 bg-white lg:col-span-3" />
            </div>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="h-72 animate-pulse rounded-2xl border border-slate-200/70 bg-white" />
                <div className="h-72 animate-pulse rounded-2xl border border-slate-200/70 bg-white" />
            </div>
        </div>
    );
}