"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import {
    Plus,
    Settings,
    DollarSign,
    Building2,
    UserCircle2,
    RefreshCw,
    X,
    KanbanSquare,
    Users,
    Target,
    ChevronDown,
    Check,
    Layers,
} from "lucide-react";

const PRIORITY_DOT = {
    low: "bg-slate-300",
    medium: "bg-amber-500",
    high: "bg-rose-500",
};

const INR = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
});
const fmt = (v) => INR.format(Number.isFinite(Number(v)) ? Number(v) : 0);
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

function safeColor(c, fallback = "#6366f1") {
    return /^#[0-9A-Fa-f]{6}$/.test(c || "") ? c : fallback;
}

const SCOPE_VALUES = ["all", "mine", "created", "assigned"];

export default function PipelineBoardPage() {
    const [pipelines, setPipelines] = useState([]);
    const [pipelineId, setPipelineId] = useState(null);
    const [pipelineMenuOpen, setPipelineMenuOpen] = useState(false);

    const [leads, setLeads] = useState([]);
    const [stages, setStages] = useState([]);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [dragging, setDragging] = useState(null);
    const [dragOver, setDragOver] = useState(null);

    // ── Scope ──
    const [isPrivileged, setIsPrivileged] = useState(false);
    const [scope, setScope] = useState("mine");
    const [scopeReady, setScopeReady] = useState(false);

    /* ── 0. Load current user's role, decide default scope ── */
    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const res = await fetch("/api/auth/me", { cache: "no-store" });
                const data = await res.json();
                const user = data?.user;
                const privileged =
                    user?.role === "admin" ||
                    user?.role === "owner" ||
                    user?.permissions?.includes?.("leads.view_all");
                if (cancelled) return;
                setIsPrivileged(Boolean(privileged));
                setScope(privileged ? "all" : "mine");
            } catch {
                if (!cancelled) setScope("mine");
            } finally {
                if (!cancelled) setScopeReady(true);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, []);

    /* ── 1. Load the list of pipelines once, then select the default ── */
    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const res = await fetch("/api/pipelines", { cache: "no-store" });
                const data = await res.json();
                if (!data.success) throw new Error(data.message || "Failed to load pipelines");
                if (cancelled) return;
                const list = data.pipelines || [];
                setPipelines(list);
                const def = list.find((p) => p.is_default) || list[0];
                setPipelineId(def?.id ?? null);
            } catch (e) {
                if (!cancelled) setError(e.message || "Failed to load pipelines");
            }
        })();
        return () => {
            cancelled = true;
        };
    }, []);

    /* ── 2. Whenever pipelineId or scope changes, load stages + leads ── */
    const load = useCallback(async () => {
        if (!pipelineId || !scopeReady) {
            setStages([]);
            setLeads([]);
            setLoading(false);
            return;
        }
        try {
            setLoading(true);
            setError("");
            const qs = new URLSearchParams({
                pipeline_id: String(pipelineId),
                pageSize: "100",
                scope,
            });
            const [stagesRes, leadsRes] = await Promise.all([
                fetch(`/api/pipelines/${pipelineId}/stages`, { cache: "no-store" }),
                fetch(`/api/leads?${qs.toString()}`, { cache: "no-store" }),
            ]);
            const [stagesData, leadsData] = await Promise.all([
                stagesRes.json(),
                leadsRes.json(),
            ]);
            if (!stagesData.success) throw new Error(stagesData.message || "Failed to load stages");
            if (!leadsData.success) throw new Error(leadsData.message || "Failed to load leads");

            setStages(stagesData.stages || []);
            setLeads(leadsData.leads || []);
        } catch (e) {
            setError(e.message || "Failed to load pipeline");
        } finally {
            setLoading(false);
        }
    }, [pipelineId, scope, scopeReady]);

    useEffect(() => {
        load();
    }, [load]);

    /* ── Drag handlers ── */
    function onDragStart(e, lead) {
        setDragging(lead.id);
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", String(lead.id));
    }
    function onDragEnd() {
        setDragging(null);
        setDragOver(null);
    }
    function onDragOver(e, stageKey) {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        if (dragOver !== stageKey) setDragOver(stageKey);
    }
    function onDrop(e, stageKey) {
        e.preventDefault();
        const id = Number(e.dataTransfer.getData("text/plain")) || dragging;
        setDragOver(null);
        setDragging(null);
        if (!id) return;
        const lead = leads.find((l) => l.id === id);
        if (!lead) return;
        if ((lead.stage_key || "").toLowerCase() === stageKey) return;
        moveLead(id, stageKey);
    }

    async function moveLead(leadId, newStageKey) {
        setLeads((prev) =>
            prev.map((l) =>
                l.id === leadId ? { ...l, stage_key: newStageKey } : l
            )
        );
        try {
            const res = await fetch(`/api/leads/${leadId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ stage_key: newStageKey }),
            });
            const json = await res.json();
            if (!json.success) throw new Error(json.message || "Failed to move");
        } catch (e) {
            alert(e.message || "Failed to move lead");
            await load();
        }
    }

    /* ── Derived ── */
    const orderedStages = useMemo(
        () =>
            [...stages].sort(
                (a, b) => Number(a.position || 0) - Number(b.position || 0)
            ),
        [stages]
    );

    const grouped = useMemo(() => {
        const map = {};
        for (const s of orderedStages) map[s.status_key] = [];
        for (const l of leads) {
            const key = (l.stage_key || "").toLowerCase();
            if (!map[key]) map[key] = [];
            map[key].push(l);
        }
        return map;
    }, [leads, orderedStages]);

    const totalLeads = leads.length;
    const totalValue = leads.reduce((s, l) => s + num(l.value), 0);
    const wonStage = orderedStages.find(
        (s) =>
            s.status_key === "won" ||
            (s.name || "").toLowerCase().includes("won")
    );
    const wonLeads = wonStage ? grouped[wonStage.status_key] || [] : [];
    const wonValue = wonLeads.reduce((s, l) => s + num(l.value), 0);

    const hasStages = orderedStages.length > 0;
    const currentPipeline = pipelines.find((p) => p.id === pipelineId) || null;

    const scopePills = [
        ...(isPrivileged ? [{ key: "all", label: "All leads" }] : []),
        { key: "mine", label: "My leads" },
        { key: "created", label: "Created by me" },
        { key: "assigned", label: "Assigned to me" },
    ];

    return (
        <div className="space-y-6">
            <PageHeader
                title="Pipeline"
                description={
                    currentPipeline
                        ? `Board for ${currentPipeline.name}. Drag leads between stages.`
                        : "Drag leads between stages to update their progress."
                }
                action={
                    <div className="flex items-center gap-2">
                        <button
                            onClick={load}
                            disabled={loading || !pipelineId}
                            aria-label="Refresh"
                            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-50"
                        >
                            <RefreshCw
                                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                            />
                            <span className="hidden sm:inline">Refresh</span>
                        </button>
                        <Link
                            href="/dashboard/settings/pipeline"
                            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50"
                        >
                            <Settings className="h-4 w-4" />
                            <span className="hidden sm:inline">Manage stages</span>
                        </Link>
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

            {/* ── Pipeline selector ── */}
            <section className="rounded-2xl border border-slate-200/70 bg-white p-3 shadow-[0_1px_0_0_rgba(15,23,42,0.03)]">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 ring-1 ring-indigo-100">
                            <Layers className="h-4 w-4 text-indigo-600" />
                        </div>
                        <div>
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                Current pipeline
                            </p>
                            <p className="text-sm font-medium text-slate-900">
                                {currentPipeline?.name || "None selected"}
                            </p>
                        </div>
                    </div>

                    <div className="relative">
                        <button
                            onClick={() => setPipelineMenuOpen((v) => !v)}
                            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
                        >
                            <span className="max-w-[180px] truncate">
                                {currentPipeline?.name || "Select pipeline"}
                            </span>
                            <ChevronDown
                                className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${pipelineMenuOpen ? "rotate-180" : ""}`}
                            />
                        </button>

                        {pipelineMenuOpen && (
                            <>
                                <div
                                    className="fixed inset-0 z-40"
                                    onClick={() => setPipelineMenuOpen(false)}
                                />
                                <div className="absolute right-0 top-full z-50 mt-1 w-64 rounded-lg border border-slate-200 bg-white p-1 shadow-lg ring-1 ring-black/5">
                                    {pipelines.length === 0 ? (
                                        <p className="px-3 py-2 text-xs text-slate-400">
                                            No pipelines yet
                                        </p>
                                    ) : (
                                        pipelines.map((p) => {
                                            const active = p.id === pipelineId;
                                            return (
                                                <button
                                                    key={p.id}
                                                    onClick={() => {
                                                        setPipelineId(p.id);
                                                        setPipelineMenuOpen(false);
                                                    }}
                                                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs hover:bg-slate-50"
                                                >
                                                    <span className="flex-1 truncate">
                                                        {p.name}
                                                    </span>
                                                    {p.is_default && (
                                                        <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-slate-500">
                                                            Default
                                                        </span>
                                                    )}
                                                    {active && (
                                                        <Check className="h-3.5 w-3.5 text-indigo-600" />
                                                    )}
                                                </button>
                                            );
                                        })
                                    )}
                                    <div className="mt-1 border-t border-slate-100 pt-1">
                                        <Link
                                            href="/dashboard/settings/pipeline"
                                            className="flex items-center gap-2 rounded-md px-2 py-1.5 text-xs font-medium text-indigo-600 hover:bg-slate-50"
                                        >
                                            <Settings className="h-3.5 w-3.5" />
                                            Manage pipelines
                                        </Link>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </section>

            {/* ── Scope pills ── */}
            <section className="rounded-2xl border border-slate-200/70 bg-white p-3 shadow-[0_1px_0_0_rgba(15,23,42,0.03)]">
                <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        View
                    </span>
                    {scopePills.map((p) => {
                        const active = scope === p.key;
                        return (
                            <button
                                key={p.key}
                                type="button"
                                onClick={() => setScope(p.key)}
                                disabled={loading}
                                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all ${active
                                    ? "bg-slate-900 text-white"
                                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                    } disabled:opacity-50`}
                            >
                                {p.label}
                            </button>
                        );
                    })}
                </div>
            </section>

            {/* Stats strip */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Stat
                    label="Total leads"
                    value={totalLeads}
                    icon={Users}
                    accent="indigo"
                />
                <Stat
                    label="Pipeline value"
                    value={fmt(totalValue)}
                    icon={Target}
                    accent="violet"
                />
                <Stat
                    label="Won"
                    value={fmt(wonValue)}
                    icon={DollarSign}
                    accent="emerald"
                    sub={`${wonLeads.length} lead${wonLeads.length === 1 ? "" : "s"}`}
                />
            </div>

            {/* Stage rail */}
            {hasStages && (
                <StageRail
                    stages={orderedStages}
                    grouped={grouped}
                    totalLeads={totalLeads}
                />
            )}

            {/* Board */}
            {loading ? (
                <BoardSkeleton />
            ) : !hasStages ? (
                <EmptyState pipelineId={pipelineId} />
            ) : (
                <div className="-mx-4 overflow-x-auto px-4 pb-4">
                    <div className="flex gap-4">
                        {orderedStages.map((stage) => {
                            const key = stage.status_key;
                            const c = safeColor(stage.color);
                            const columnLeads = grouped[key] || [];
                            const columnValue = columnLeads.reduce(
                                (s, l) => s + num(l.value),
                                0
                            );
                            const isOver = dragOver === key;

                            return (
                                <div
                                    key={stage.id}
                                    onDragOver={(e) => onDragOver(e, key)}
                                    onDragLeave={() =>
                                        setDragOver((s) => (s === key ? null : s))
                                    }
                                    onDrop={(e) => onDrop(e, key)}
                                    className={`
                                        flex w-[300px] shrink-0 flex-col rounded-2xl border
                                        transition-all duration-150
                                        ${isOver
                                            ? "border-indigo-300 bg-indigo-50/40 ring-2 ring-indigo-200"
                                            : "border-slate-200/70 bg-slate-50/60"
                                        }
                                    `}
                                >
                                    <div className="flex items-center justify-between px-4 pt-4 pb-3">
                                        <div className="flex items-center gap-2">
                                            <span
                                                className="h-2 w-2 rounded-full"
                                                style={{ backgroundColor: c }}
                                            />
                                            <h2 className="text-sm font-semibold text-slate-900">
                                                {stage.name}
                                            </h2>
                                            <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200">
                                                {columnLeads.length}
                                            </span>
                                        </div>
                                        <span className="text-[11px] font-medium tabular-nums text-slate-500">
                                            {fmt(columnValue)}
                                        </span>
                                    </div>

                                    <div className="flex-1 space-y-2 px-3 pb-3">
                                        {columnLeads.map((l) => (
                                            <LeadCard
                                                key={l.id}
                                                lead={l}
                                                stages={orderedStages}
                                                dragging={dragging === l.id}
                                                onDragStart={onDragStart}
                                                onDragEnd={onDragEnd}
                                                onMove={moveLead}
                                            />
                                        ))}

                                        {columnLeads.length === 0 && (
                                            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300/80 py-8 text-center">
                                                <p className="text-xs text-slate-400">
                                                    {isOver ? "Drop here" : "No leads"}
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}

function StageRail({ stages, grouped, totalLeads }) {
    return (
        <section className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
            <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 ring-1 ring-indigo-100">
                        <KanbanSquare className="h-4 w-4 text-indigo-600" />
                    </div>
                    <div>
                        <h2 className="text-sm font-semibold text-slate-900">
                            Pipeline overview
                        </h2>
                        <p className="text-xs text-slate-500">
                            {totalLeads} lead{totalLeads === 1 ? "" : "s"} across{" "}
                            {stages.length} stage{stages.length === 1 ? "" : "s"}
                        </p>
                    </div>
                </div>
            </div>

            <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
                {stages.map((s) => {
                    const c = safeColor(s.color);
                    const count = (grouped[s.status_key] || []).length;
                    const pct = totalLeads > 0 ? (count / totalLeads) * 100 : 0;
                    if (count === 0) return null;
                    return (
                        <div
                            key={s.id}
                            className="h-full transition-all duration-500"
                            style={{
                                width: `${pct}%`,
                                backgroundColor: c,
                            }}
                            title={`${s.name}: ${count} (${pct.toFixed(0)}%)`}
                        />
                    );
                })}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
                {stages.map((s) => {
                    const c = safeColor(s.color);
                    const count = (grouped[s.status_key] || []).length;
                    return (
                        <div
                            key={s.id}
                            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs"
                        >
                            <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: c }}
                            />
                            <span className="font-medium text-slate-700">
                                {s.name}
                            </span>
                            <span className="rounded-full bg-slate-100 px-1.5 text-[10px] font-semibold text-slate-600">
                                {count}
                            </span>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}

function LeadCard({ lead, stages, dragging, onDragStart, onDragEnd, onMove }) {
    const initials =
        `${lead.first_name?.[0] || ""}${lead.last_name?.[0] || ""}`.toUpperCase() ||
        "?";
    const prio = PRIORITY_DOT[lead.priority] || PRIORITY_DOT.medium;

    return (
        <div
            draggable
            onDragStart={(e) => onDragStart(e, lead)}
            onDragEnd={onDragEnd}
            className={`
                group cursor-grab rounded-xl border border-slate-200/80 bg-white p-3
                shadow-[0_1px_0_0_rgba(15,23,42,0.03)] transition-all
                hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_8px_20px_-12px_rgba(15,23,42,0.25)]
                active:cursor-grabbing
                ${dragging ? "opacity-40" : ""}
            `}
        >
            <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                    <Link
                        href={`/dashboard/leads/${lead.id}`}
                        className="block truncate text-sm font-semibold text-slate-900 hover:text-indigo-600"
                    >
                        {lead.first_name} {lead.last_name}
                    </Link>

                    {lead.company && (
                        <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-slate-500">
                            <Building2 className="h-3 w-3 shrink-0 text-slate-400" />
                            {lead.company}
                        </p>
                    )}
                </div>

                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-[10px] font-semibold text-white shadow-sm">
                    {initials}
                </div>
            </div>

            <div className="mt-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1 font-medium tabular-nums text-slate-900">
                    <DollarSign className="h-3.5 w-3.5 text-slate-400" />
                    {Number(lead.value || 0).toLocaleString()}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                    <span className={`h-1.5 w-1.5 rounded-full ${prio}`} />
                    {lead.priority}
                </span>
            </div>

            {lead.assigned_name && (
                <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-500">
                    <UserCircle2 className="h-3 w-3 text-slate-400" />
                    {lead.assigned_name}
                </div>
            )}

            <select
                value={(lead.stage_key || "").toLowerCase()}
                onChange={(e) => onMove(lead.id, e.target.value)}
                onClick={(e) => e.stopPropagation()}
                className="mt-3 w-full rounded-lg border border-slate-200 bg-slate-50/60 px-2 py-1.5 text-xs text-slate-700 outline-none md:hidden"
                aria-label="Move lead to stage"
            >
                {stages.map((s) => (
                    <option key={s.id} value={s.status_key}>
                        {s.name}
                    </option>
                ))}
            </select>
        </div>
    );
}

const ACCENTS = {
    indigo: { bg: "bg-indigo-50", icon: "text-indigo-600", ring: "ring-indigo-100" },
    violet: { bg: "bg-violet-50", icon: "text-violet-600", ring: "ring-violet-100" },
    emerald: { bg: "bg-emerald-50", icon: "text-emerald-600", ring: "ring-emerald-100" },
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
            <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                {value}
            </p>
            {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
        </div>
    );
}

function EmptyState({ pipelineId }) {
    return (
        <div className="rounded-2xl border border-slate-200/70 bg-white px-6 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-indigo-50">
                <KanbanSquare className="h-6 w-6 text-indigo-500" />
            </div>
            <p className="mt-4 text-base font-semibold text-slate-900">
                No pipeline stages yet
            </p>
            <p className="mt-1 max-w-sm mx-auto text-sm text-slate-500">
                Set up stages for this pipeline to start moving leads through it.
            </p>
            <Link
                href="/dashboard/settings/pipeline"
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-sm transition-all hover:bg-slate-800 active:scale-[0.98]"
            >
                <Settings className="h-4 w-4" /> Configure stages
            </Link>
        </div>
    );
}

function BoardSkeleton() {
    return (
        <div className="flex gap-4 overflow-x-auto pb-4">
            {Array.from({ length: 4 }).map((_, i) => (
                <div
                    key={i}
                    className="w-[300px] shrink-0 space-y-2 rounded-2xl border border-slate-200/70 bg-slate-50/60 p-3"
                >
                    <div className="h-5 w-32 animate-pulse rounded bg-slate-200" />
                    <div className="h-24 animate-pulse rounded-xl bg-white" />
                    <div className="h-24 animate-pulse rounded-xl bg-white" />
                </div>
            ))}
        </div>
    );
}