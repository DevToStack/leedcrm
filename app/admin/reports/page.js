// app/admin/reports/page.jsx
"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
    ArrowLeft,
    TrendingUp,
    Users,
    Target,
    DollarSign,
    Handshake,
    CreditCard,
    Building2,
    Loader2,
} from "lucide-react";
import RadarChart from "@/components/admin/RadarChart";

const RANGES = [
    { key: "7d", label: "7 days" },
    { key: "30d", label: "30 days" },
    { key: "90d", label: "90 days" },
    { key: "1y", label: "1 year" },
];

function fmtCurrency(v) {
    return `$${Number(v || 0).toLocaleString()}`;
}

export default function ReportsPage() {
    const [range, setRange] = useState("30d");
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError(null);
        fetch(`/api/admin/reports?range=${range}`)
            .then((r) => r.json())
            .then((json) => {
                if (cancelled) return;
                if (json.success) setData(json.data);
                else throw new Error(json.error || "Failed to load");
            })
            .catch((e) => !cancelled && setError(e.message))
            .finally(() => !cancelled && setLoading(false));
        return () => {
            cancelled = true;
        };
    }, [range]);

    if (error) {
        return (
            <div className="space-y-4">
                <Link
                    href="/admin"
                    className="inline-flex items-center gap-2 text-sm text-neutral-400 hover:text-white"
                >
                    <ArrowLeft className="h-4 w-4" /> Back to dashboard
                </Link>
                <div className="bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg p-4 text-sm">
                    {error}
                </div>
            </div>
        );
    }

    const radar = data?.radar ?? [];
    const kpis = data?.kpis ?? {};
    const breakdowns = data?.breakdowns ?? {};

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-start justify-between gap-4">
                <div>
                    <h1 className="text-xl font-semibold tracking-tight text-white">
                        Reports
                    </h1>
                    <p className="text-sm text-neutral-500 mt-1">
                        Platform performance overview.
                    </p>
                </div>
                <div className="flex items-center gap-1 bg-white/[0.03] border border-white/[0.08] rounded-lg p-1">
                    {RANGES.map((r) => (
                        <button
                            key={r.key}
                            onClick={() => setRange(r.key)}
                            className={`px-3 py-1.5 text-xs rounded-md transition-colors ${range === r.key
                                    ? "bg-white text-black font-medium"
                                    : "text-neutral-400 hover:text-white hover:bg-white/[0.06]"
                                }`}
                        >
                            {r.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* KPI grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <KpiCard
                    icon={Building2}
                    label="Tenants"
                    value={loading ? "—" : kpis.tenants}
                />
                <KpiCard
                    icon={Users}
                    label="Active users"
                    value={loading ? "—" : kpis.users}
                />
                <KpiCard
                    icon={Target}
                    label="Leads"
                    value={loading ? "—" : kpis.leads}
                    sub={loading ? null : `${kpis.wonLeads} won`}
                />
                <KpiCard
                    icon={DollarSign}
                    label="Revenue"
                    value={loading ? "—" : fmtCurrency(kpis.revenue)}
                    accent
                />
            </div>

            {/* Radar + breakdowns */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Radar */}
                <div className="lg:col-span-1 bg-[#0a0a0a] rounded-lg border border-white/[0.08] p-5">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-sm font-medium text-white">
                            Platform Health
                        </h2>
                        <span className="text-[11px] text-neutral-500">
                            0–100 normalized
                        </span>
                    </div>
                    {loading ? (
                        <div className="flex items-center justify-center h-[320px]">
                            <Loader2 className="h-6 w-6 text-neutral-600 animate-spin" />
                        </div>
                    ) : (
                        <div className="flex justify-center">
                            <RadarChart data={radar} size={320} />
                        </div>
                    )}
                    <div className="mt-4 pt-4 border-t border-white/[0.08] space-y-1.5">
                        {radar.map((r) => (
                            <div
                                key={r.key}
                                className="flex items-center justify-between text-xs"
                            >
                                <span className="text-neutral-400">
                                    {r.label}
                                </span>
                                <span className="text-white font-medium">
                                    {r.value}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Lead status */}
                <div className="bg-[#0a0a0a] rounded-lg border border-white/[0.08] p-5">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-sm font-medium text-white">
                            Leads by status
                        </h2>
                        <Link
                            href="/admin/leads"
                            className="text-xs text-neutral-500 hover:text-white"
                        >
                            View all →
                        </Link>
                    </div>
                    {loading ? (
                        <SkeletonList rows={4} />
                    ) : (
                        <div className="space-y-3">
                            {(breakdowns.leadByStatus ?? []).map((b) => {
                                const total =
                                    (breakdowns.leadByStatus ?? []).reduce(
                                        (s, x) => s + Number(x.count),
                                        0
                                    ) || 1;
                                const pct = (Number(b.count) / total) * 100;
                                return (
                                    <div key={b.status}>
                                        <div className="flex items-center justify-between text-xs mb-1">
                                            <span className="text-neutral-300 capitalize">
                                                {b.status}
                                            </span>
                                            <span className="text-neutral-500">
                                                {b.count} · {pct.toFixed(0)}%
                                            </span>
                                        </div>
                                        <div className="h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-white/70 rounded-full"
                                                style={{ width: `${pct}%` }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                            {(breakdowns.leadByStatus ?? []).length === 0 && (
                                <p className="text-xs text-neutral-500">
                                    No leads
                                </p>
                            )}
                        </div>
                    )}
                </div>

                {/* Plans */}
                <div className="bg-[#0a0a0a] rounded-lg border border-white/[0.08] p-5">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-sm font-medium text-white">
                            Tenants by plan
                        </h2>
                        <Link
                            href="/admin/tenants"
                            className="text-xs text-neutral-500 hover:text-white"
                        >
                            View all →
                        </Link>
                    </div>
                    {loading ? (
                        <SkeletonList rows={3} />
                    ) : (
                        <div className="space-y-3">
                            {(breakdowns.tenantsByPlan ?? []).map((p) => {
                                const total =
                                    (breakdowns.tenantsByPlan ?? []).reduce(
                                        (s, x) => s + Number(x.count),
                                        0
                                    ) || 1;
                                const pct = (Number(p.count) / total) * 100;
                                return (
                                    <div key={p.plan}>
                                        <div className="flex items-center justify-between text-xs mb-1">
                                            <span className="text-neutral-300 capitalize">
                                                {p.plan}
                                            </span>
                                            <span className="text-neutral-500">
                                                {p.count} · {pct.toFixed(0)}%
                                            </span>
                                        </div>
                                        <div className="h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-white/70 rounded-full"
                                                style={{ width: `${pct}%` }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                            {(breakdowns.tenantsByPlan ?? []).length === 0 && (
                                <p className="text-xs text-neutral-500">
                                    No tenants
                                </p>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Top tenants */}
            <div className="bg-[#0a0a0a] rounded-lg border border-white/[0.08]">
                <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
                    <h2 className="text-sm font-medium text-white">
                        Top tenants by revenue
                    </h2>
                    <Link
                        href="/admin/tenants"
                        className="text-xs text-neutral-500 hover:text-white"
                    >
                        View all →
                    </Link>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="bg-white/[0.02] border-b border-white/[0.08]">
                            <tr>
                                <th className="px-5 py-3 text-left text-[11px] uppercase tracking-wider text-neutral-500">
                                    Tenant
                                </th>
                                <th className="px-5 py-3 text-left text-[11px] uppercase tracking-wider text-neutral-500">
                                    Plan
                                </th>
                                <th className="px-5 py-3 text-right text-[11px] uppercase tracking-wider text-neutral-500">
                                    Leads
                                </th>
                                <th className="px-5 py-3 text-right text-[11px] uppercase tracking-wider text-neutral-500">
                                    Revenue
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                Array.from({ length: 3 }).map((_, i) => (
                                    <tr key={i} className="border-b border-white/[0.05]">
                                        {[0, 1, 2, 3].map((c) => (
                                            <td key={c} className="px-5 py-3">
                                                <div className="h-4 w-3/4 bg-white/[0.06] rounded animate-pulse" />
                                            </td>
                                        ))}
                                    </tr>
                                ))
                            ) : (breakdowns.topTenants ?? []).length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={4}
                                        className="px-5 py-8 text-center text-xs text-neutral-500"
                                    >
                                        No tenants yet
                                    </td>
                                </tr>
                            ) : (
                                breakdowns.topTenants.map((t) => (
                                    <tr
                                        key={t.id}
                                        className="border-b border-white/[0.05] last:border-0 hover:bg-white/[0.02]"
                                    >
                                        <td className="px-5 py-3 text-neutral-100">
                                            {t.name}
                                        </td>
                                        <td className="px-5 py-3">
                                            <span className="text-[11px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/[0.06] text-neutral-300 border border-white/[0.08]">
                                                {t.plan}
                                            </span>
                                        </td>
                                        <td className="px-5 py-3 text-right text-neutral-300">
                                            {t.leads}
                                        </td>
                                        <td className="px-5 py-3 text-right text-white font-medium">
                                            {fmtCurrency(t.revenue)}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}

function KpiCard({ icon: Icon, label, value, sub, accent }) {
    return (
        <div className="bg-[#0a0a0a] rounded-lg border border-white/[0.08] p-5">
            <div className="flex items-start justify-between">
                <div>
                    <p className="text-[11px] uppercase tracking-wider text-neutral-500">
                        {label}
                    </p>
                    <p
                        className={`text-2xl font-semibold tracking-tight mt-1.5 ${accent ? "text-white" : "text-white"
                            }`}
                    >
                        {value}
                    </p>
                    {sub && (
                        <p className="text-xs text-neutral-500 mt-1">{sub}</p>
                    )}
                </div>
                <div className="h-9 w-9 rounded-md bg-white/[0.06] border border-white/[0.08] flex items-center justify-center shrink-0">
                    <Icon className="h-4 w-4 text-neutral-300" />
                </div>
            </div>
        </div>
    );
}

function SkeletonList({ rows = 3 }) {
    return (
        <div className="space-y-3">
            {Array.from({ length: rows }).map((_, i) => (
                <div key={i} className="h-6 bg-white/[0.06] rounded animate-pulse" />
            ))}
        </div>
    );
}