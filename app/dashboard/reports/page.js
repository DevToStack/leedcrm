"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import PageHeader from "@/components/PageHeader";
import RadarChart from "@/components/RadarChart";
import {
    BarChart3,
    RefreshCw,
    Loader2,
    X,
    Target,
    Globe,
    Users,
    TrendingUp,
    DollarSign,
    Trophy,
    ChevronDown,
    GitBranch,
} from "lucide-react";

/* ── Fallback stage metadata (used when a stage_key isn't known) ── */
const FALLBACK_STAGE_META = {
    new: { label: "New", color: "#0ea5e9" },
    contacted: { label: "Contacted", color: "#f59e0b" },
    qualified: { label: "Qualified", color: "#8b5cf6" },
    proposal: { label: "Proposal", color: "#f97316" },
    won: { label: "Won", color: "#10b981" },
    lost: { label: "Lost", color: "#ef4444" },
};

/* Friendly label for unknown stage keys (snake_case → Title Case) */
function prettyStage(key) {
    if (!key) return "Unknown";
    if (FALLBACK_STAGE_META[key]) return FALLBACK_STAGE_META[key].label;
    return String(key)
        .replace(/[_-]+/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
}

function stageColor(key, index) {
    if (FALLBACK_STAGE_META[key]?.color) return FALLBACK_STAGE_META[key].color;
    // Deterministic palette for unknown stages
    const palette = [
        "#6366f1", "#ec4899", "#14b8a6", "#f59e0b",
        "#8b5cf6", "#06b6d4", "#ef4444", "#84cc16",
    ];
    return palette[index % palette.length];
}

/* ── Page ─────────────────────────────────────────────────── */
export default function ReportsPage() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [chartMode, setChartMode] = useState("count"); // "count" | "value"

    // Pipeline filter — "" means "all pipelines"
    const [pipelineId, setPipelineId] = useState("");

    const load = useCallback(async () => {
        try {
            setLoading(true);
            setError("");
            const qs = pipelineId ? `?pipeline_id=${pipelineId}` : "";
            const res = await fetch(`/api/reports${qs}`, { cache: "no-store" });
            const json = await res.json();
            if (!json.success) throw new Error(json.message || "Failed to load reports");
            setData(json);
        } catch (e) {
            setError(e.message || "Failed to load reports");
        } finally {
            setLoading(false);
        }
    }, [pipelineId]);

    useEffect(() => {
        load();
    }, [load]);

    /* Pipelines list (from the API — always available) */
    const pipelines = data?.pipelines || [];

    /* Ordered stage keys — from pipeline_stages, deduped, in position order.
       If the API returned no stages (shouldn't happen), fall back to whatever
       keys appear in byStatus. */
    const stageKeys = useMemo(() => {
        const apiStages = data?.stages || [];
        if (apiStages.length > 0) {
            const seen = new Set();
            const ordered = [];
            for (const s of apiStages) {
                if (!seen.has(s.statusKey)) {
                    seen.add(s.statusKey);
                    ordered.push(s.statusKey);
                }
            }
            return ordered;
        }
        // Fallback: derive from byStatus rows
        const keys = (data?.byStatus || []).map((r) => r.status);
        return [...new Set(keys)];
    }, [data]);

    /* Aggregate byStatus across pipelines (if "all pipelines" is selected).
       If a single pipeline is selected, rows are already per-pipeline. */
    const aggregatedStatus = useMemo(() => {
        const map = new Map();
        for (const row of data?.byStatus || []) {
            const key = row.status;
            const prev = map.get(key) || { status: key, count: 0, total_value: 0 };
            prev.count += Number(row.count) || 0;
            prev.total_value += Number(row.total_value) || 0;
            map.set(key, prev);
        }
        return map;
    }, [data]);

    /* Radar data — one entry per stage in position order, 0 for missing */
    const radarData = useMemo(() => {
        if (!data) return [];
        return stageKeys.map((key, idx) => {
            const row = aggregatedStatus.get(key) || { count: 0, total_value: 0 };
            return {
                label: prettyStage(key),
                value:
                    chartMode === "count"
                        ? Number(row.count) || 0
                        : Math.round(Number(row.total_value) || 0),
                color: stageColor(key, idx),
            };
        });
    }, [data, stageKeys, aggregatedStatus, chartMode]);

    /* Stat-card totals — from API (already pipeline-filtered) */
    const totals = useMemo(() => {
        return data?.totals || { leads: 0, value: 0, won: 0, wonValue: 0 };
    }, [data]);

    return (
        <div className="space-y-6">
            <PageHeader
                title="Reports"
                description="Understand how your pipeline is performing."
                action={
                    <div className="flex items-center gap-2">
                        {/* Pipeline filter */}
                        <div className="relative">
                            <GitBranch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <select
                                value={pipelineId}
                                onChange={(e) => setPipelineId(e.target.value)}
                                className="h-10 appearance-none rounded-lg border border-slate-200 bg-white pl-9 pr-9 text-sm font-medium text-slate-700 outline-none transition-all focus:border-indigo-300 focus:ring-4 focus:ring-indigo-500/10"
                                aria-label="Filter by pipeline"
                            >
                                <option value="">All pipelines</option>
                                {pipelines.map((p) => (
                                    <option key={p.id} value={String(p.id)}>
                                        {p.name}
                                    </option>
                                ))}
                            </select>
                            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        </div>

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

            {/* Active filter chip */}
            {data?.filter?.pipelineId && (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span>Showing:</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 font-medium text-indigo-700 ring-1 ring-inset ring-indigo-200">
                        <GitBranch className="h-3 w-3" />
                        {data.filter.pipelineName || `Pipeline #${data.filter.pipelineId}`}
                        <button
                            onClick={() => setPipelineId("")}
                            className="ml-1 rounded hover:bg-indigo-100"
                            aria-label="Clear filter"
                        >
                            <X className="h-3 w-3" />
                        </button>
                    </span>
                </div>
            )}

            {/* Summary stats */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Stat label="Total leads" value={totals.leads} icon={Users} accent="indigo" />
                <Stat
                    label="Pipeline value"
                    value={`$${totals.value.toLocaleString()}`}
                    icon={Target}
                    accent="violet"
                />
                <Stat label="Won deals" value={totals.won} icon={Trophy} accent="emerald" />
                <Stat
                    label="Won value"
                    value={`$${totals.wonValue.toLocaleString()}`}
                    icon={DollarSign}
                    accent="amber"
                />
            </div>

            {/* Radar chart + source breakdown */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
                <section className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)] lg:col-span-3">
                    <div className="mb-4 flex items-center justify-between">
                        <div>
                            <h2 className="text-sm font-semibold text-slate-900">
                                Lead distribution
                            </h2>
                            <p className="mt-0.5 text-xs text-slate-500">
                                Across {stageKeys.length} pipeline stage{stageKeys.length === 1 ? "" : "s"}
                            </p>
                        </div>
                        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                            <button
                                onClick={() => setChartMode("count")}
                                className={`rounded-md px-2.5 py-1 font-medium transition-colors ${chartMode === "count"
                                    ? "bg-white text-slate-900 shadow-sm"
                                    : "text-slate-500 hover:text-slate-700"
                                    }`}
                            >
                                Count
                            </button>
                            <button
                                onClick={() => setChartMode("value")}
                                className={`rounded-md px-2.5 py-1 font-medium transition-colors ${chartMode === "value"
                                    ? "bg-white text-slate-900 shadow-sm"
                                    : "text-slate-500 hover:text-slate-700"
                                    }`}
                            >
                                Value
                            </button>
                        </div>
                    </div>

                    {loading && !data ? (
                        <div className="flex h-[340px] items-center justify-center">
                            <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
                        </div>
                    ) : totals.leads === 0 ? (
                        <div className="flex h-[340px] flex-col items-center justify-center text-center">
                            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
                                <Target className="h-5 w-5 text-slate-400" />
                            </div>
                            <p className="mt-3 text-sm font-medium text-slate-700">
                                No data yet
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                                Add leads{data?.filter?.pipelineId ? " to this pipeline" : ""} to see this chart fill in.
                            </p>
                        </div>
                    ) : (
                        <div className="flex items-center justify-center">
                            <RadarChart
                                data={radarData}
                                size={360}
                                color="#6366f1"
                                levels={4}
                            />
                        </div>
                    )}

                    {!loading && totals.leads > 0 && (
                        <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-4 sm:grid-cols-3">
                            {radarData.map((d, i) => (
                                <div key={`${d.label}-${i}`} className="flex items-center gap-2 text-xs">
                                    <span
                                        className="h-2 w-2 rounded-full"
                                        style={{ backgroundColor: d.color }}
                                    />
                                    <span className="truncate text-slate-600">{d.label}</span>
                                    <span className="ml-auto font-semibold tabular-nums text-slate-900">
                                        {chartMode === "value"
                                            ? `$${d.value.toLocaleString()}`
                                            : d.value}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                <section className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)] lg:col-span-2">
                    <div className="mb-4 flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 ring-1 ring-indigo-100">
                            <Globe className="h-4 w-4 text-indigo-600" />
                        </div>
                        <div>
                            <h2 className="text-sm font-semibold text-slate-900">
                                Leads by source
                            </h2>
                            <p className="text-xs text-slate-500">Where they came from</p>
                        </div>
                    </div>

                    {loading && !data ? (
                        <SourcesSkeleton />
                    ) : (data?.bySource || []).length === 0 ? (
                        <p className="py-8 text-center text-xs text-slate-400">
                            No source data yet.
                        </p>
                    ) : (
                        <SourceBars rows={data.bySource} />
                    )}
                </section>
            </div>

            {/* Status table + Agent performance */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <section className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                    <div className="mb-4 flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 ring-1 ring-violet-100">
                            <BarChart3 className="h-4 w-4 text-violet-600" />
                        </div>
                        <div>
                            <h2 className="text-sm font-semibold text-slate-900">
                                Leads by status
                            </h2>
                            <p className="text-xs text-slate-500">Pipeline stage breakdown</p>
                        </div>
                    </div>

                    {loading && !data ? (
                        <TableSkeleton cols={3} />
                    ) : aggregatedStatus.size === 0 ? (
                        <p className="py-8 text-center text-xs text-slate-400">
                            No status data yet.
                        </p>
                    ) : (
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b border-slate-100 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    <th className="pb-2">Status</th>
                                    <th className="pb-2 text-right">Count</th>
                                    <th className="pb-2 text-right">Value</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {stageKeys.map((key, idx) => {
                                    const row = aggregatedStatus.get(key);
                                    if (!row) return null;
                                    return (
                                        <tr key={key} className="hover:bg-slate-50/60">
                                            <td className="py-2.5">
                                                <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                                                    <span
                                                        className="h-2 w-2 rounded-full"
                                                        style={{ backgroundColor: stageColor(key, idx) }}
                                                    />
                                                    {prettyStage(key)}
                                                </span>
                                            </td>
                                            <td className="py-2.5 text-right text-xs font-semibold tabular-nums text-slate-900">
                                                {Number(row.count) || 0}
                                            </td>
                                            <td className="py-2.5 text-right text-xs font-semibold tabular-nums text-slate-900">
                                                ${Number(row.total_value || 0).toLocaleString()}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    )}
                </section>

                <section className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                    <div className="mb-4 flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 ring-1 ring-emerald-100">
                            <Users className="h-4 w-4 text-emerald-600" />
                        </div>
                        <div>
                            <h2 className="text-sm font-semibold text-slate-900">
                                Agent performance
                            </h2>
                            <p className="text-xs text-slate-500">Leads and won value</p>
                        </div>
                    </div>

                    {loading && !data ? (
                        <TableSkeleton cols={3} />
                    ) : (data?.byAgent || []).length === 0 ? (
                        <p className="py-8 text-center text-xs text-slate-400">
                            No agent data yet.
                        </p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[300px] text-sm">
                                <thead>
                                    <tr className="border-b border-slate-100 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                        <th className="pb-2">Agent</th>
                                        <th className="pb-2 text-right">Leads</th>
                                        <th className="pb-2 text-right">Won</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {(data.byAgent || []).map((r) => {
                                        const initials = (r.agent || "?")
                                            .split(" ")
                                            .map((x) => x[0])
                                            .join("")
                                            .slice(0, 2)
                                            .toUpperCase();
                                        return (
                                            <tr key={r.agent} className="hover:bg-slate-50/60">
                                                <td className="py-2.5">
                                                    <div className="flex items-center gap-2">
                                                        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-[10px] font-semibold text-white">
                                                            {initials}
                                                        </div>
                                                        <span className="text-xs font-medium text-slate-700">
                                                            {r.agent}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="py-2.5 text-right text-xs font-semibold tabular-nums text-slate-900">
                                                    {Number(r.count) || 0}
                                                </td>
                                                <td className="py-2.5 text-right text-xs font-semibold tabular-nums text-slate-900">
                                                    ${Number(r.won_value || 0).toLocaleString()}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            </div>
        </div>
    );
}

/* ── Sub-components (unchanged) ─────────────────────────────── */
const ACCENTS = {
    indigo: { bg: "bg-indigo-50", icon: "text-indigo-600", ring: "ring-indigo-100" },
    violet: { bg: "bg-violet-50", icon: "text-violet-600", ring: "ring-violet-100" },
    emerald: { bg: "bg-emerald-50", icon: "text-emerald-600", ring: "ring-emerald-100" },
    amber: { bg: "bg-amber-50", icon: "text-amber-600", ring: "ring-amber-100" },
};

function Stat({ label, value, icon: Icon, accent = "indigo" }) {
    const a = ACCENTS[accent];
    return (
        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
            <div className="flex items-start justify-between">
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${a.bg} ring-1 ${a.ring}`}>
                    <Icon className={`h-5 w-5 ${a.icon}`} strokeWidth={1.8} />
                </div>
            </div>
            <p className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {label}
            </p>
            <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                {value}
            </p>
        </div>
    );
}

function SourceBars({ rows }) {
    const total = rows.reduce((s, r) => s + (Number(r.count) || 0), 0) || 1;
    const max = Math.max(...rows.map((r) => Number(r.count) || 0), 1);

    return (
        <ul className="space-y-3">
            {rows.map((r) => {
                const count = Number(r.count) || 0;
                const pct = (count / max) * 100;
                const share = ((count / total) * 100).toFixed(0);
                return (
                    <li key={r.source}>
                        <div className="mb-1 flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-700">{r.source}</span>
                            <span className="tabular-nums text-slate-500">
                                {count} · {share}%
                            </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-500"
                                style={{ width: `${Math.max(pct, count > 0 ? 4 : 0)}%` }}
                            />
                        </div>
                    </li>
                );
            })}
        </ul>
    );
}

function TableSkeleton() {
    return (
        <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 py-2">
                    <div className="h-4 w-24 animate-pulse rounded bg-slate-200" />
                    <div className="ml-auto h-4 w-12 animate-pulse rounded bg-slate-100" />
                    <div className="h-4 w-20 animate-pulse rounded bg-slate-100" />
                </div>
            ))}
        </div>
    );
}

function SourcesSkeleton() {
    return (
        <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="space-y-1.5">
                    <div className="flex justify-between">
                        <div className="h-3 w-20 animate-pulse rounded bg-slate-200" />
                        <div className="h-3 w-10 animate-pulse rounded bg-slate-100" />
                    </div>
                    <div className="h-2 w-full animate-pulse rounded-full bg-slate-100" />
                </div>
            ))}
        </div>
    );
}