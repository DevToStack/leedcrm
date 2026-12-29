// app/dashboard/affiliate/pipeline/page.jsx
"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import RequireAffiliateMode from "@/components/affiliate/RequireAffiliateMode";
import {
    Plus, RefreshCw, Loader2, Check, X, GripVertical,
    ChevronUp, ChevronDown, Trash2, Palette, Trophy, XCircle,
} from "lucide-react";
import { useUser } from "@/hooks/UserContext"; // if you have context
// or: fetch /api/auth/me for user.id if no context

const COLOR_PRESETS = [
    "#6366f1", "#0ea5e9", "#10b981", "#f59e0b",
    "#f97316", "#ef4444", "#8b5cf6", "#ec4899",
];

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

export default function AffiliatePipelinePage() {
    // Resolve userId (context or /api/auth/me)
    const ctx = useUser?.();
    const [userId, setUserId] = useState(ctx?.user?.id ?? null);
    useEffect(() => {
        if (userId) return;
        (async () => {
            try {
                const res = await fetch("/api/auth/me", { cache: "no-store" });
                const json = await res.json();
                if (json.success) setUserId(json.user?.id ?? null);
            } catch { }
        })();
    }, [userId]);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [stages, setStages] = useState([]);
    const [leadsByStage, setLeadsByStage] = useState({});
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState([]);
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState("");
    const [dragging, setDragging] = useState(null);

    const load = useCallback(async () => {
        try {
            setLoading(true);
            setError("");
            // stages + counts
            const [stagesRes, leadsRes] = await Promise.all([
                fetch("/api/affiliate/stages", { cache: "no-store" }),
                fetch("/api/affiliate/leads?pageSize=100", { cache: "no-store" }),
            ]);
            const stagesJson = await stagesRes.json();
            const leadsJson = await leadsRes.json();

            if (!stagesJson.success) throw new Error("Failed to load stages");
            const stageList = stagesJson.stages || [];
            const leads = leadsJson.leads || [];

            const grouped = {};
            for (const s of stageList) grouped[s.status_key] = [];
            for (const l of leads) {
                const k = l.stage_key || "new";
                if (!grouped[k]) grouped[k] = [];
                grouped[k].push(l);
            }

            setStages(stageList);
            setLeadsByStage(grouped);
            setDraft(stageList.map((s) => ({ ...s })));
        } catch (e) {
            setError(e.message || "Failed to load pipeline");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { load(); }, [load]);

    /* ── Drag & drop ── */
    const onDragStart = (leadId, fromStage) => {
        setDragging({ leadId, fromStage });
    };
    const onDragEnd = () => setDragging(null);
    const onDragOver = (e) => e.preventDefault();

    const onDrop = async (toStage) => {
        if (!dragging) return;
        const { leadId, fromStage } = dragging;
        if (fromStage === toStage) {
            setDragging(null);
            return;
        }

        // Optimistic move
        setLeadsByStage((prev) => {
            const next = { ...prev };
            const from = (next[fromStage] || []).filter((l) => l.id !== leadId);
            const lead = (next[fromStage] || []).find((l) => l.id === leadId);
            next[fromStage] = from;
            next[toStage] = [{ ...lead, stage_key: toStage }, ...(next[toStage] || [])];
            return next;
        });
        setDragging(null);

        try {
            const res = await fetch(`/api/affiliate/leads/${leadId}/stage`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ stage_key: toStage }),
            });
            const json = await res.json();
            if (!json.success) throw new Error(json.message || "Move failed");
        } catch (e) {
            setError(e.message || "Failed to move referral");
            load(); // revert by reloading
        }
    };

    /* ── Edit stages ── */
    const startEdit = () => {
        setDraft(stages.map((s) => ({ ...s })));
        setSaveError("");
        setEditing(true);
    };
    const cancelEdit = () => {
        setEditing(false);
        setSaveError("");
    };

    const updateDraft = (idx, patch) => {
        setDraft((d) => d.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
    };
    const moveDraft = (idx, dir) => {
        setDraft((d) => {
            const j = idx + dir;
            if (j < 0 || j >= d.length) return d;
            const copy = [...d];
            [copy[idx], copy[j]] = [copy[j], copy[idx]];
            return copy;
        });
    };
    const removeDraft = (idx) => {
        setDraft((d) => d.filter((_, i) => i !== idx));
    };
    const addDraft = () => {
        setDraft((d) => [
            ...d,
            {
                id: null,
                status_key: `stage_${d.length + 1}_${Date.now().toString(36)}`,
                name: "New stage",
                color: COLOR_PRESETS[d.length % COLOR_PRESETS.length],
                is_won: 0,
                is_lost: 0,
            },
        ]);
    };

    const saveDraft = async () => {
        setSaving(true);
        setSaveError("");
        try {
            const res = await fetch("/api/affiliate/stages", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ stages: draft }),
            });
            const json = await res.json();
            if (!json.success) throw new Error(json.message || "Save failed");
            setEditing(false);
            await load(); // refetch everything with new stages/counts
        } catch (e) {
            setSaveError(e.message || "Failed to save pipeline");
        } finally {
            setSaving(false);
        }
    };

    return (
        <RequireAffiliateMode userId={userId}>
            <div className="space-y-6">
                <PageHeader
                    title="Pipeline"
                    description="Move referrals between stages to track their lifecycle."
                    action={
                        <div className="flex items-center gap-2">
                            {editing ? (
                                <>
                                    <button
                                        onClick={cancelEdit}
                                        disabled={saving}
                                        className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                                    >
                                        <X className="h-4 w-4" /> Cancel
                                    </button>
                                    <button
                                        onClick={saveDraft}
                                        disabled={saving}
                                        className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                                    >
                                        {saving ? (
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                        ) : (
                                            <Check className="h-4 w-4" />
                                        )}
                                        Save stages
                                    </button>
                                </>
                            ) : (
                                <>
                                    <button
                                        onClick={startEdit}
                                        className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
                                    >
                                        <Palette className="h-4 w-4" /> Edit stages
                                    </button>
                                    <button
                                        onClick={load}
                                        disabled={loading}
                                        className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                                    >
                                        <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                                        <span className="hidden sm:inline">Refresh</span>
                                    </button>
                                </>
                            )}
                        </div>
                    }
                />

                {error && (
                    <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                        <span>{error}</span>
                        <button onClick={() => setError("")} className="rounded p-1 hover:bg-rose-100">
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                )}

                {loading && stages.length === 0 ? (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {Array.from({ length: 4 }).map((_, i) => (
                            <div key={i} className="h-72 animate-pulse rounded-2xl border border-slate-200/70 bg-white" />
                        ))}
                    </div>
                ) : editing ? (
                    <StageEditor
                        draft={draft}
                        updateDraft={updateDraft}
                        moveDraft={moveDraft}
                        removeDraft={removeDraft}
                        addDraft={addDraft}
                        saveError={saveError}
                    />
                ) : (
                    <Board
                        stages={stages}
                        leadsByStage={leadsByStage}
                        dragging={dragging}
                        onDragStart={onDragStart}
                        onDragEnd={onDragEnd}
                        onDragOver={onDragOver}
                        onDrop={onDrop}
                    />
                )}
            </div>
        </RequireAffiliateMode>
    );
}

/* ──────────────────────────────────────────────────────────────
   Board
   ────────────────────────────────────────────────────────────── */
function Board({ stages, leadsByStage, dragging, onDragStart, onDragEnd, onDragOver, onDrop }) {
    if (stages.length === 0) {
        return (
            <div className="rounded-2xl border border-slate-200/70 bg-white p-10 text-center">
                <p className="text-sm font-medium text-slate-700">
                    No stages yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                    Click "Edit stages" to create your pipeline.
                </p>
            </div>
        );
    }
    return (
        <div className="overflow-x-auto pb-4">
            <div className="flex gap-4" style={{ minWidth: stages.length * 280 }}>
                {stages.map((s) => {
                    const leads = leadsByStage[s.status_key] || [];
                    const color = s.color || "#6366f1";
                    const isDropTarget =
                        dragging && dragging.fromStage !== s.status_key;
                    return (
                        <div
                            key={s.status_key}
                            onDragOver={onDragOver}
                            onDrop={() => onDrop(s.status_key)}
                            className={`flex w-[280px] shrink-0 flex-col rounded-2xl border bg-white shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)] transition-colors ${isDropTarget
                                    ? "border-indigo-300 bg-indigo-50/40"
                                    : "border-slate-200/70"
                                }`}
                        >
                            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                                <div className="flex items-center gap-2">
                                    <span
                                        className="h-2 w-2 rounded-full"
                                        style={{ backgroundColor: color }}
                                    />
                                    <h3 className="text-sm font-semibold text-slate-900">
                                        {s.name}
                                    </h3>
                                    {s.is_won ? (
                                        <Trophy className="h-3.5 w-3.5 text-amber-500" />
                                    ) : null}
                                    {s.is_lost ? (
                                        <XCircle className="h-3.5 w-3.5 text-rose-500" />
                                    ) : null}
                                </div>
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                                    {leads.length}
                                </span>
                            </div>
                            <div className="flex-1 space-y-2 p-3">
                                {leads.length === 0 ? (
                                    <p className="py-6 text-center text-xs text-slate-400">
                                        No referrals here
                                    </p>
                                ) : (
                                    leads.map((l) => (
                                        <LeadCard
                                            key={l.id}
                                            lead={l}
                                            dragging={
                                                dragging?.leadId === l.id
                                            }
                                            onDragStart={() =>
                                                onDragStart(l.id, s.status_key)
                                            }
                                            onDragEnd={onDragEnd}
                                        />
                                    ))
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

function LeadCard({ lead, dragging, onDragStart, onDragEnd }) {
    const initials =
        `${lead.first_name?.[0] || ""}${lead.last_name?.[0] || ""}`.toUpperCase() ||
        (lead.email?.[0] || "?").toUpperCase();
    const name =
        [lead.first_name, lead.last_name].filter(Boolean).join(" ") ||
        lead.email;
    return (
        <div
            draggable
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
            className={`group cursor-grab rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition-all hover:border-slate-300 hover:shadow-md active:cursor-grabbing ${dragging ? "opacity-50" : ""
                }`}
        >
            <Link
                href={`/dashboard/affiliate/leads/${lead.id}`}
                className="flex items-start gap-2"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-[10px] font-semibold text-white">
                    {initials}
                </div>
                <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900 group-hover:text-indigo-600">
                        {name}
                    </p>
                    {lead.company && (
                        <p className="truncate text-[11px] text-slate-500">
                            {lead.company}
                        </p>
                    )}
                </div>
            </Link>
            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                <span>{lead.plan || "—"}</span>
                <span>{timeAgo(lead.created_at)}</span>
            </div>
        </div>
    );
}

/* ──────────────────────────────────────────────────────────────
   Stage editor
   ────────────────────────────────────────────────────────────── */
function StageEditor({ draft, updateDraft, moveDraft, removeDraft, addDraft, saveError }) {
    return (
        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
            <div className="mb-4 flex items-center justify-between">
                <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                        Edit stages
                    </h2>
                    <p className="text-xs text-slate-500">
                        Rename, recolor, reorder, or add stages. Order top to
                        bottom is the board left to right.
                    </p>
                </div>
                <button
                    onClick={addDraft}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800"
                >
                    <Plus className="h-3.5 w-3.5" /> Add stage
                </button>
            </div>

            {saveError && (
                <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {saveError}
                </div>
            )}

            <ul className="space-y-2">
                {draft.map((s, idx) => (
                    <li
                        key={s.id ?? `new-${idx}`}
                        className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/40 p-2"
                    >
                        <GripVertical className="h-4 w-4 shrink-0 text-slate-300" />

                        {/* Color */}
                        <input
                            type="color"
                            value={s.color || "#6366f1"}
                            onChange={(e) =>
                                updateDraft(idx, { color: e.target.value })
                            }
                            className="h-8 w-8 shrink-0 cursor-pointer rounded border border-slate-200 bg-white p-0.5"
                            title="Stage color"
                        />

                        {/* Name */}
                        <input
                            value={s.name}
                            onChange={(e) =>
                                updateDraft(idx, { name: e.target.value })
                            }
                            placeholder="Stage name"
                            className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-indigo-300 focus:ring-4 focus:ring-indigo-500/10"
                        />

                        {/* Key (read-only if existing — changing it orphans leads) */}
                        <input
                            value={s.status_key}
                            onChange={(e) =>
                                updateDraft(idx, {
                                    status_key: e.target.value
                                        .toLowerCase()
                                        .replace(/[^a-z0-9_]/g, "_"),
                                })
                            }
                            disabled={Boolean(s.id)}
                            placeholder="status_key"
                            title={s.id ? "status_key cannot be changed once created" : "Unique key"}
                            className="h-9 w-36 shrink-0 rounded-lg border border-slate-200 bg-white px-2 font-mono text-xs text-slate-600 outline-none disabled:bg-slate-100 disabled:text-slate-400"
                        />

                        {/* Won / Lost toggles */}
                        <button
                            type="button"
                            onClick={() =>
                                updateDraft(idx, {
                                    is_won: s.is_won ? 0 : 1,
                                    is_lost: 0,
                                })
                            }
                            title="Mark as Won"
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${s.is_won
                                    ? "border-amber-200 bg-amber-50 text-amber-600"
                                    : "border-slate-200 bg-white text-slate-400 hover:bg-slate-50"
                                }`}
                        >
                            <Trophy className="h-3.5 w-3.5" />
                        </button>
                        <button
                            type="button"
                            onClick={() =>
                                updateDraft(idx, {
                                    is_lost: s.is_lost ? 0 : 1,
                                    is_won: 0,
                                })
                            }
                            title="Mark as Lost"
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${s.is_lost
                                    ? "border-rose-200 bg-rose-50 text-rose-600"
                                    : "border-slate-200 bg-white text-slate-400 hover:bg-slate-50"
                                }`}
                        >
                            <XCircle className="h-3.5 w-3.5" />
                        </button>

                        {/* Reorder */}
                        <button
                            type="button"
                            onClick={() => moveDraft(idx, -1)}
                            disabled={idx === 0}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 disabled:opacity-40"
                            title="Move up"
                        >
                            <ChevronUp className="h-4 w-4" />
                        </button>
                        <button
                            type="button"
                            onClick={() => moveDraft(idx, 1)}
                            disabled={idx === draft.length - 1}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 disabled:opacity-40"
                            title="Move down"
                        >
                            <ChevronDown className="h-4 w-4" />
                        </button>

                        {/* Delete */}
                        <button
                            type="button"
                            onClick={() => removeDraft(idx)}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                            title="Remove stage"
                        >
                            <Trash2 className="h-4 w-4" />
                        </button>
                    </li>
                ))}
            </ul>
        </div>
    );
}