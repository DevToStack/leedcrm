"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import {
    Plus,
    Pencil,
    Trash2,
    X,
    GitBranch,
    Users,
    IndianRupee,
    Loader2,
    RefreshCw,
    Check,
    Palette,
    Layers,
    Star,
    AlertTriangle,
    ChevronDown,
    GripVertical,
} from "lucide-react";
import ConfirmDialog from "@/components/ConfirmDialog";
import { useToast } from "@/components/Toast";

const DEFAULT_COLOR = "#6366f1";
const COLOR_RE = /^#[0-9A-Fa-f]{6}$/;
const SWATCHES = [
    "#6366f1", "#8b5cf6", "#ec4899", "#ef4444", "#f97316",
    "#eab308", "#22c55e", "#14b8a6", "#0ea5e9", "#64748b",
];

const INR = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
});
const fmt = (v) => INR.format(Number.isFinite(Number(v)) ? Number(v) : 0);
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

/* Truthy-coerce a DB boolean (true / 1 / "1" / "true") into a real JS boolean. */
const toBool = (v) => v === true || v === 1 || v === "1" || v === "true";

/* Normalize a possibly-missing count. Returns null when unknown, a number otherwise. */
const toCount = (v) =>
    v === undefined || v === null || v === ""
        ? null
        : Number.isFinite(Number(v))
            ? Number(v)
            : null;

/* "3 stages" / "1 stage" / "—" */
const plural = (n, word) =>
    n == null ? "—" : `${n} ${word}${n === 1 ? "" : "s"}`;

function safeColor(c) {
    return COLOR_RE.test(c || "") ? c : DEFAULT_COLOR;
}

/* ──────────────────────────────────────────────────────────────
   Page
   ────────────────────────────────────────────────────────────── */
export default function PipelineSettingsPage() {
    const toast = useToast();

    const [pipelines, setPipelines] = useState([]);
    const [pipelinesLoading, setPipelinesLoading] = useState(true);
    const [selectedPipelineId, setSelectedPipelineId] = useState(null);
    const [limits, setLimits] = useState({
        maxPipelines: 1,
        maxLeadsPerPipeline: 100,
    });
    const [plan, setPlan] = useState("free");
    const [canCreatePipeline, setCanCreatePipeline] = useState(false);

    const [pipelineDropdownOpen, setPipelineDropdownOpen] = useState(false);
    const pipelineDropdownRef = useRef(null);

    const [addingPipeline, setAddingPipeline] = useState(false);
    const [newPipeline, setNewPipeline] = useState({ name: "" });
    const [savingPipeline, setSavingPipeline] = useState(false);

    const [editingPipelineId, setEditingPipelineId] = useState(null);
    const [pipelineDraft, setPipelineDraft] = useState({ name: "" });

    const [deletingPipelineId, setDeletingPipelineId] = useState(null);
    const [pipelineError, setPipelineError] = useState("");
    const [confirmPipeline, setConfirmPipeline] = useState(null);

    const [stages, setStages] = useState([]);
    const [stagesLoading, setStagesLoading] = useState(false);
    const [stagesError, setStagesError] = useState("");
    const [selectedStageId, setSelectedStageId] = useState(null);

    const [addingStage, setAddingStage] = useState(false);
    const [newStage, setNewStage] = useState({ name: "", color: DEFAULT_COLOR });
    const [savingStage, setSavingStage] = useState(false);

    const [editingStageId, setEditingStageId] = useState(null);
    const [stageDraft, setStageDraft] = useState({ name: "", color: DEFAULT_COLOR });

    const [deletingStageId, setDeletingStageId] = useState(null);
    const [confirmStage, setConfirmStage] = useState(null);

    /* ── Drag-to-reorder state ── */
    const [draggingId, setDraggingId] = useState(null);
    const [dropIndex, setDropIndex] = useState(null);
    const listRef = useRef(null);

    const abortStagesRef = useRef(null);
    const mountedRef = useRef(true);

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
            abortStagesRef.current?.abort();
        };
    }, []);

    useEffect(() => {
        if (!pipelineDropdownOpen) return;
        const onDown = (e) => {
            if (
                pipelineDropdownRef.current &&
                !pipelineDropdownRef.current.contains(e.target)
            ) {
                setPipelineDropdownOpen(false);
            }
        };
        const onKey = (e) => {
            if (e.key === "Escape") setPipelineDropdownOpen(false);
        };
        window.addEventListener("mousedown", onDown);
        window.addEventListener("keydown", onKey);
        return () => {
            window.removeEventListener("mousedown", onDown);
            window.removeEventListener("keydown", onKey);
        };
    }, [pipelineDropdownOpen]);

    /* ── Global drag listeners ── */
    useEffect(() => {
        if (draggingId == null) return;

        const onMove = (e) => {
            const clientY = e.touches ? e.touches[0].clientY : e.clientY;
            if (!listRef.current) return;

            const items = Array.from(
                listRef.current.querySelectorAll("[data-stage-row]")
            );
            if (items.length === 0) return;

            let closestIndex = items.length;
            let closestDistance = Infinity;

            items.forEach((el, idx) => {
                const rect = el.getBoundingClientRect();
                const midY = rect.top + rect.height / 2;
                const dist = Math.abs(clientY - midY);
                if (dist < closestDistance) {
                    closestDistance = dist;
                    closestIndex = clientY < midY ? idx : idx + 1;
                }
            });

            setDropIndex(closestIndex);
        };

        const onUp = async () => {
            const fromIndex = stages.findIndex((s) => s.id === draggingId);
            const toIndex = dropIndex;

            setDraggingId(null);
            setDropIndex(null);

            if (
                fromIndex === -1 ||
                toIndex == null ||
                toIndex === fromIndex ||
                toIndex === fromIndex + 1
            ) {
                return;
            }

            const targetIndex = toIndex > fromIndex ? toIndex - 1 : toIndex;
            if (targetIndex === fromIndex) return;

            const reordered = [...stages];
            const [moved] = reordered.splice(fromIndex, 1);
            reordered.splice(targetIndex, 0, moved);

            setStages(reordered);
            await persistReorder(reordered);
        };

        window.addEventListener("mousemove", onMove);
        window.addEventListener("mouseup", onUp);
        window.addEventListener("touchmove", onMove, { passive: false });
        window.addEventListener("touchend", onUp);

        return () => {
            window.removeEventListener("mousemove", onMove);
            window.removeEventListener("mouseup", onUp);
            window.removeEventListener("touchmove", onMove);
            window.removeEventListener("touchend", onUp);
        };
    }, [draggingId, dropIndex, stages]);

    /* ── Load pipelines ── */
    const loadPipelines = useCallback(async () => {
        try {
            setPipelinesLoading(true);
            setPipelineError("");
            const res = await fetch("/api/pipelines", { cache: "no-store" });
            const data = await res.json();
            if (!data.success) throw new Error(data.message || "Failed to load pipelines");

            // Normalize every pipeline row:
            //  - is_default → real boolean (fixes filled-star-on-every-row bug)
            //  - stage_count / lead_count → number | null (fixes "0 instead of —" bug)
            const normalized = (data.pipelines || []).map((p) => ({
                ...p,
                is_default: toBool(p.is_default),
                stage_count: toCount(p.stage_count),
                lead_count: toCount(p.lead_count),
            }));

            setPipelines(normalized);
            setLimits(data.limits || { maxPipelines: 1, maxLeadsPerPipeline: 100 });
            setPlan(data.plan || "free");
            setCanCreatePipeline(Boolean(data.canCreate));

            setSelectedPipelineId((prev) => {
                if (prev && normalized.some((p) => p.id === prev)) {
                    return prev;
                }
                const def = normalized.find((p) => p.is_default) || normalized[0];
                return def?.id ?? null;
            });
        } catch (e) {
            if (mountedRef.current) setPipelineError(e.message || "Failed to load pipelines");
        } finally {
            if (mountedRef.current) setPipelinesLoading(false);
        }
    }, []);

    useEffect(() => {
        loadPipelines();
    }, [loadPipelines]);

    /* ── Load stages ── */
    const loadStages = useCallback(async () => {
        if (!selectedPipelineId) {
            setStages([]);
            return;
        }
        abortStagesRef.current?.abort();
        const c = new AbortController();
        abortStagesRef.current = c;

        try {
            setStagesLoading(true);
            setStagesError("");
            const res = await fetch(
                `/api/pipelines/${selectedPipelineId}/stages`,
                { signal: c.signal, cache: "no-store" }
            );
            const data = await res.json();
            if (!data.success) throw new Error(data.message || "Failed to load stages");
            if (mountedRef.current) {
                const normalizedStages = (data.stages || []).map((s) => ({
                    ...s,
                    lead_count: toCount(s.lead_count),
                    total_value: toCount(s.total_value),
                }));
                setStages(normalizedStages);
                setSelectedStageId((prev) => {
                    if (prev && normalizedStages.some((s) => s.id === prev)) {
                        return prev;
                    }
                    return normalizedStages[0]?.id ?? null;
                });
            }
        } catch (e) {
            if (e.name === "AbortError") return;
            if (mountedRef.current) setStagesError(e.message || "Failed to load stages");
        } finally {
            if (mountedRef.current && !c.signal.aborted) setStagesLoading(false);
        }
    }, [selectedPipelineId]);

    useEffect(() => {
        loadStages();
    }, [loadStages]);

    /* ── Persist reorder ── */
    async function persistReorder(reordered) {
        if (!selectedPipelineId) return;
        try {
            await Promise.all(
                reordered.map((s, idx) =>
                    fetch(`/api/pipelines/${selectedPipelineId}/stages`, {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            stage_id: s.id,
                            position: idx,
                        }),
                    })
                )
            );
        } catch {
            toast.error("Failed to save new order");
            await loadStages();
        }
    }

    /* ── Pipeline CRUD ── */
    async function submitNewPipeline(e) {
        e.preventDefault();
        const name = newPipeline.name.trim();
        if (!name) return;
        try {
            setSavingPipeline(true);
            setPipelineError("");
            const res = await fetch("/api/pipelines", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name }),
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.message || "Failed to create pipeline");
            setNewPipeline({ name: "" });
            setAddingPipeline(false);
            await loadPipelines();
            if (data.id) setSelectedPipelineId(data.id);
            toast.success("Pipeline created");
        } catch (e) {
            setPipelineError(e.message);
            toast.error(e.message);
        } finally {
            if (mountedRef.current) setSavingPipeline(false);
        }
    }

    function startEditPipeline(p) {
        setEditingPipelineId(p.id);
        setPipelineDraft({ name: p.name });
    }
    function cancelEditPipeline() {
        setEditingPipelineId(null);
        setPipelineDraft({ name: "" });
    }
    async function saveEditPipeline(e) {
        e.preventDefault();
        const name = pipelineDraft.name.trim();
        if (!name) return;
        try {
            setSavingPipeline(true);
            setPipelineError("");
            const res = await fetch(`/api/pipelines/${editingPipelineId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name }),
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.message || "Failed to rename");
            cancelEditPipeline();
            await loadPipelines();
            toast.success("Pipeline renamed");
        } catch (e) {
            setPipelineError(e.message);
            toast.error(e.message);
        } finally {
            if (mountedRef.current) setSavingPipeline(false);
        }
    }

    async function setDefaultPipeline(p) {
        try {
            setPipelineError("");
            const res = await fetch(`/api/pipelines/${p.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ is_default: true }),
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.message || "Failed to set default");
            await loadPipelines();
            toast.success(`"${p.name}" is now the default pipeline`);
        } catch (e) {
            setPipelineError(e.message);
            toast.error(e.message);
        }
    }

    async function confirmDeletePipeline() {
        const p = confirmPipeline;
        if (!p) return;
        try {
            setDeletingPipelineId(p.id);
            setPipelineError("");
            const res = await fetch(`/api/pipelines/${p.id}`, { method: "DELETE" });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || data.success === false) {
                throw new Error(data.message || "Failed to delete");
            }
            if (p.id === selectedPipelineId) setSelectedPipelineId(null);
            await loadPipelines();
            setConfirmPipeline(null);
            toast.success(`"${p.name}" deleted`);
        } catch (e) {
            setPipelineError(e.message);
            toast.error(e.message);
        } finally {
            if (mountedRef.current) setDeletingPipelineId(null);
        }
    }

    /* ── Stage CRUD ── */
    async function submitNewStage(e) {
        e.preventDefault();
        const name = newStage.name.trim();
        if (!name || !COLOR_RE.test(newStage.color) || !selectedPipelineId) return;
        try {
            setSavingStage(true);
            setStagesError("");
            const res = await fetch(
                `/api/pipelines/${selectedPipelineId}/stages`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ name, color: newStage.color }),
                }
            );
            const data = await res.json();
            if (!data.success) throw new Error(data.message || "Failed to create stage");
            setNewStage({ name: "", color: DEFAULT_COLOR });
            setAddingStage(false);
            await loadStages();
            await loadPipelines();
            toast.success("Stage added");
        } catch (e) {
            setStagesError(e.message);
            toast.error(e.message);
        } finally {
            if (mountedRef.current) setSavingStage(false);
        }
    }

    function startEditStage(stage) {
        setEditingStageId(stage.id);
        setStageDraft({
            name: stage.name,
            color: safeColor(stage.color),
        });
        setSelectedStageId(stage.id);
    }
    function cancelEditStage() {
        setEditingStageId(null);
        setStageDraft({ name: "", color: DEFAULT_COLOR });
    }
    async function saveEditStage(e) {
        e.preventDefault();
        const name = stageDraft.name.trim();
        if (!name || !COLOR_RE.test(stageDraft.color) || !selectedPipelineId) return;
        try {
            setSavingStage(true);
            setStagesError("");
            const res = await fetch(
                `/api/pipelines/${selectedPipelineId}/stages`,
                {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        stage_id: editingStageId,
                        name,
                        color: stageDraft.color,
                    }),
                }
            );
            const data = await res.json();
            if (!data.success) throw new Error(data.message || "Failed to update stage");
            cancelEditStage();
            await loadStages();
            toast.success("Stage updated");
        } catch (e) {
            setStagesError(e.message);
            toast.error(e.message);
        } finally {
            if (mountedRef.current) setSavingStage(false);
        }
    }

    async function confirmDeleteStage() {
        const stage = confirmStage;
        if (!stage || !selectedPipelineId) return;
        try {
            setDeletingStageId(stage.id);
            setStagesError("");
            const res = await fetch(
                `/api/pipelines/${selectedPipelineId}/stages?stage_id=${stage.id}`,
                { method: "DELETE" }
            );
            const data = await res.json().catch(() => ({}));
            if (!res.ok || data.success === false) {
                throw new Error(data.message || "Failed to delete stage");
            }
            await loadStages();
            await loadPipelines();
            setConfirmStage(null);
            toast.success(`"${stage.name}" deleted`);
        } catch (e) {
            setStagesError(e.message);
            toast.error(e.message);
        } finally {
            if (mountedRef.current) setDeletingStageId(null);
        }
    }

    const totalLeads = stages.reduce((s, x) => s + num(x.lead_count), 0);
    const totalValue = stages.reduce((s, x) => s + num(x.total_value), 0);
    const selectedStage = stages.find((s) => s.id === selectedStageId) || null;
    const selectedPipeline =
        pipelines.find((p) => p.id === selectedPipelineId) || null;

    return (
        <div className="min-h-screen overflow-x-hidden bg-stone-50">
            <div className="mx-auto max-w-7xl px-4 py-5 md:px-8 md:py-8">
                {/* Header */}
                <header className="mb-5 flex flex-col gap-4 md:mb-8 md:flex-row md:items-end md:justify-between">
                    <div className="min-w-0">
                        <p className="mb-1 flex items-center gap-1.5 text-xs font-medium uppercase tracking-widest text-stone-400">
                            <GitBranch className="h-3 w-3 shrink-0" /> Settings · Pipeline
                        </p>
                        <h1 className="text-2xl font-semibold tracking-tight text-stone-900 md:text-3xl">
                            Pipeline settings
                        </h1>
                        <p className="mt-1 text-sm text-stone-500">
                            Manage pipelines and the stages inside each one.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => {
                                loadPipelines();
                                loadStages();
                            }}
                            disabled={pipelinesLoading || stagesLoading}
                            className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-stone-200 bg-white px-3 text-sm font-medium text-stone-600 hover:bg-stone-50 disabled:opacity-50 md:flex-none"
                        >
                            <RefreshCw
                                className={`h-4 w-4 ${pipelinesLoading || stagesLoading ? "animate-spin" : ""}`}
                            />
                            <span className="hidden sm:inline">Refresh</span>
                        </button>
                        <button
                            onClick={() => {
                                setAddingStage(true);
                                setEditingStageId(null);
                            }}
                            disabled={!selectedPipelineId}
                            className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-stone-900 px-4 text-sm font-medium text-white hover:bg-stone-800 active:scale-[0.98] disabled:opacity-50 md:flex-none"
                        >
                            <Plus className="h-4 w-4" /> Add stage
                        </button>
                    </div>
                </header>

                {/* Mobile: pipeline selector */}
                <div className="mb-4 lg:hidden">
                    <div className="relative" ref={pipelineDropdownRef}>
                        <button
                            onClick={() => setPipelineDropdownOpen((v) => !v)}
                            className="flex h-11 w-full min-w-0 items-center justify-between gap-2 rounded-xl border border-stone-200 bg-white px-3 text-sm font-medium text-stone-700 shadow-sm transition-colors hover:bg-stone-50"
                        >
                            <div className="flex min-w-0 flex-1 items-center gap-2">
                                <Layers className="h-4 w-4 shrink-0 text-stone-400" />
                                <span className="truncate">
                                    {selectedPipeline?.name || "Select pipeline"}
                                </span>
                                {selectedPipeline?.is_default && (
                                    <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400" />
                                )}
                            </div>
                            <ChevronDown
                                className={`h-4 w-4 shrink-0 text-stone-400 transition-transform ${pipelineDropdownOpen ? "rotate-180" : ""}`}
                            />
                        </button>

                        {pipelineDropdownOpen && (
                            <div className="absolute left-0 right-0 top-full z-40 mt-1 rounded-xl border border-stone-200 bg-white p-1 shadow-lg">
                                {pipelines.length === 0 ? (
                                    <p className="px-3 py-2 text-xs text-stone-400">
                                        No pipelines yet
                                    </p>
                                ) : (
                                    pipelines.map((p) => {
                                        const active = p.id === selectedPipelineId;
                                        return (
                                            <button
                                                key={p.id}
                                                onClick={() => {
                                                    setSelectedPipelineId(p.id);
                                                    setPipelineDropdownOpen(false);
                                                    setEditingStageId(null);
                                                    setAddingStage(false);
                                                    setSelectedStageId(null);
                                                }}
                                                className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-stone-50"
                                            >
                                                <div
                                                    className={`h-2 w-2 shrink-0 rounded-full ${active ? "bg-stone-900" : "bg-stone-300"}`}
                                                />
                                                <div className="min-w-0 flex-1">
                                                    <p className="truncate font-medium text-stone-900">
                                                        {p.name}
                                                    </p>
                                                    <p className="truncate text-[11px] text-stone-400">
                                                        {plural(p.stage_count, "stage")} ·{" "}
                                                        {plural(p.lead_count, "lead")}
                                                    </p>
                                                </div>
                                                {p.is_default && (
                                                    <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400" />
                                                )}
                                            </button>
                                        );
                                    })
                                )}
                            </div>
                        )}
                    </div>
                </div>

                {/* Grid */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_1fr_320px]">
                    {/* ── Pipeline list ── */}
                    <aside className="min-w-0 space-y-3">
                        <div className="rounded-2xl border border-stone-200 bg-white">
                            <div className="flex items-center justify-between border-b border-stone-100 px-3 py-3">
                                <div className="flex items-center gap-2">
                                    <Layers className="h-3.5 w-3.5 text-stone-400" />
                                    <p className="text-xs font-semibold uppercase tracking-widest text-stone-500">
                                        Pipelines
                                    </p>
                                </div>
                                <span className="rounded-full bg-stone-100 px-1.5 text-[10px] font-semibold text-stone-600">
                                    {pipelines.length}/{limits.maxPipelines}
                                </span>
                            </div>

                            {pipelineError && (
                                <div className="break-words border-b border-rose-100 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                                    {pipelineError}
                                </div>
                            )}

                            {pipelinesLoading ? (
                                <PipelineListSkeleton />
                            ) : pipelines.length === 0 ? (
                                <div className="px-3 py-8 text-center">
                                    <p className="text-xs text-stone-400">
                                        No pipelines yet.
                                    </p>
                                </div>
                            ) : (
                                <ul className="divide-y divide-stone-100">
                                    {pipelines.map((p) => {
                                        const active = p.id === selectedPipelineId;
                                        const isEditing = editingPipelineId === p.id;
                                        const isDefault = p.is_default === true;

                                        if (isEditing) {
                                            return (
                                                <li key={p.id} className="bg-stone-50 px-3 py-3">
                                                    <form
                                                        onSubmit={saveEditPipeline}
                                                        className="space-y-2"
                                                    >
                                                        <input
                                                            autoFocus
                                                            value={pipelineDraft.name}
                                                            onChange={(e) =>
                                                                setPipelineDraft({
                                                                    name: e.target.value,
                                                                })
                                                            }
                                                            className="h-9 w-full rounded-lg border border-stone-300 bg-white px-2 text-sm outline-none focus:border-stone-500"
                                                        />
                                                        <div className="flex justify-end gap-1">
                                                            <button
                                                                type="button"
                                                                onClick={cancelEditPipeline}
                                                                className="rounded px-2 py-1.5 text-xs font-medium text-stone-500 hover:bg-stone-200"
                                                            >
                                                                Cancel
                                                            </button>
                                                            <button
                                                                disabled={savingPipeline}
                                                                className="inline-flex items-center gap-1 rounded bg-stone-900 px-2 py-1.5 text-xs font-medium text-white hover:bg-stone-800 disabled:opacity-50"
                                                            >
                                                                {savingPipeline ? (
                                                                    <Loader2 className="h-3 w-3 animate-spin" />
                                                                ) : (
                                                                    <Check className="h-3 w-3" />
                                                                )}
                                                                Save
                                                            </button>
                                                        </div>
                                                    </form>
                                                </li>
                                            );
                                        }

                                        return (
                                            <li
                                                key={p.id}
                                                className={`group relative ${active ? "bg-stone-50" : ""}`}
                                            >
                                                {/* Row body — clickable to select */}
                                                <button
                                                    onClick={() => {
                                                        setSelectedPipelineId(p.id);
                                                        setEditingStageId(null);
                                                        setAddingStage(false);
                                                        setSelectedStageId(null);
                                                    }}
                                                    className={`flex w-full items-center gap-2 px-3 py-3 pr-[72px] text-left transition-colors ${active
                                                        ? "text-stone-900"
                                                        : "text-stone-600 hover:bg-stone-50"
                                                        }`}
                                                >
                                                    <div
                                                        className={`h-2 w-2 shrink-0 rounded-full ${active ? "bg-stone-900" : "bg-stone-300"}`}
                                                    />
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center gap-1.5">
                                                            <p className="truncate text-sm font-medium">
                                                                {p.name}
                                                            </p>
                                                            {isDefault && (
                                                                <span className="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-amber-700 ring-1 ring-inset ring-amber-200">
                                                                    Default
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="truncate text-[11px] text-stone-400">
                                                            {plural(p.stage_count, "stage")} ·{" "}
                                                            {plural(p.lead_count, "lead")}
                                                        </p>
                                                    </div>
                                                </button>

                                                {/* Row-level CRUD group: Edit + Delete */}
                                                <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            startEditPipeline(p);
                                                        }}
                                                        title="Rename pipeline"
                                                        aria-label={`Rename ${p.name}`}
                                                        className="rounded p-1.5 text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700"
                                                    >
                                                        <Pencil className="h-3.5 w-3.5" />
                                                    </button>

                                                    {!isDefault && (
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setConfirmPipeline(p);
                                                            }}
                                                            disabled={deletingPipelineId === p.id}
                                                            title="Delete pipeline"
                                                            aria-label={`Delete ${p.name}`}
                                                            className="rounded p-1.5 text-stone-400 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                                                        >
                                                            {deletingPipelineId === p.id ? (
                                                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                            ) : (
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                            )}
                                                        </button>
                                                    )}
                                                </div>

                                                {/* Separate default action — its own line, only on non-default rows */}
                                                {!isDefault && (
                                                    <div className="border-t border-stone-100 px-3 py-1.5">
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setDefaultPipeline(p);
                                                            }}
                                                            className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-400 transition-colors hover:text-amber-700"
                                                        >
                                                            <Star className="h-2.5 w-2.5" />
                                                            Set as default
                                                        </button>
                                                    </div>
                                                )}
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}

                            <div className="border-t border-stone-100 p-3">
                                {addingPipeline ? (
                                    <form
                                        onSubmit={submitNewPipeline}
                                        className="space-y-2"
                                    >
                                        <input
                                            autoFocus
                                            value={newPipeline.name}
                                            onChange={(e) =>
                                                setNewPipeline({
                                                    name: e.target.value,
                                                })
                                            }
                                            placeholder="Pipeline name"
                                            className="h-9 w-full rounded-lg border border-stone-300 bg-white px-2 text-sm outline-none focus:border-stone-500"
                                        />
                                        <div className="flex justify-end gap-1">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setAddingPipeline(false);
                                                    setNewPipeline({ name: "" });
                                                }}
                                                className="rounded px-2 py-1.5 text-xs font-medium text-stone-500 hover:bg-stone-200"
                                            >
                                                Cancel
                                            </button>
                                            <button
                                                disabled={
                                                    savingPipeline ||
                                                    !newPipeline.name.trim()
                                                }
                                                className="inline-flex items-center gap-1 rounded bg-stone-900 px-2 py-1.5 text-xs font-medium text-white hover:bg-stone-800 disabled:opacity-50"
                                            >
                                                {savingPipeline ? (
                                                    <Loader2 className="h-3 w-3 animate-spin" />
                                                ) : (
                                                    <Plus className="h-3 w-3" />
                                                )}
                                                Create
                                            </button>
                                        </div>
                                    </form>
                                ) : canCreatePipeline ? (
                                    <button
                                        onClick={() => setAddingPipeline(true)}
                                        className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-stone-300 px-3 py-2.5 text-sm font-medium text-stone-500 transition-colors hover:border-stone-400 hover:bg-stone-50 hover:text-stone-700 md:py-2 md:text-xs"
                                    >
                                        <Plus className="h-3.5 w-3.5" />
                                        New pipeline
                                    </button>
                                ) : (
                                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-800">
                                        <div className="flex items-start gap-1.5">
                                            <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                                            <div className="min-w-0">
                                                <p className="font-semibold">
                                                    Plan limit reached
                                                </p>
                                                <p className="mt-0.5 break-words text-amber-700">
                                                    Your {plan} plan allows{" "}
                                                    {limits.maxPipelines} pipeline
                                                    {limits.maxPipelines === 1 ? "" : "s"}.
                                                    Upgrade to add more.
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </aside>

                    {/* ── Stages list ── */}
                    <div className="min-w-0 space-y-3">
                        {stagesError && (
                            <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                                <span className="min-w-0 break-words">{stagesError}</span>
                                <button
                                    onClick={() => setStagesError("")}
                                    className="shrink-0 rounded p-1 hover:bg-rose-100"
                                >
                                    <X className="h-3 w-3" />
                                </button>
                            </div>
                        )}

                        {addingStage && selectedPipelineId && (
                            <form
                                onSubmit={submitNewStage}
                                className="rounded-2xl border border-stone-200 bg-white p-4 shadow-[0_1px_0_0_rgba(15,23,42,0.03)]"
                            >
                                <div className="mb-3 flex items-center justify-between gap-2">
                                    <p className="min-w-0 truncate text-xs font-semibold uppercase tracking-widest text-stone-400">
                                        New stage in {selectedPipeline?.name}
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => setAddingStage(false)}
                                        className="shrink-0 rounded p-1 text-stone-400 hover:bg-stone-100"
                                    >
                                        <X className="h-4 w-4" />
                                    </button>
                                </div>
                                <div className="flex flex-col gap-2 sm:flex-row">
                                    <input
                                        autoFocus
                                        value={newStage.name}
                                        onChange={(e) =>
                                            setNewStage({
                                                ...newStage,
                                                name: e.target.value,
                                            })
                                        }
                                        placeholder="Stage name"
                                        maxLength={100}
                                        className="h-10 min-w-0 flex-1 rounded-lg border border-stone-200 bg-stone-50 px-3 text-sm outline-none focus:border-stone-400 focus:bg-white"
                                    />
                                    <div className="flex shrink-0 items-center gap-2">
                                        <input
                                            type="color"
                                            value={newStage.color}
                                            onChange={(e) =>
                                                setNewStage({
                                                    ...newStage,
                                                    color: e.target.value,
                                                })
                                            }
                                            className="h-10 w-10 shrink-0 cursor-pointer rounded-lg border border-stone-200 bg-white p-1"
                                        />
                                        <button
                                            disabled={
                                                savingStage || !newStage.name.trim()
                                            }
                                            className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-stone-900 px-4 text-sm font-medium text-white hover:bg-stone-800 disabled:opacity-50 sm:flex-none"
                                        >
                                            {savingStage ? (
                                                <Loader2 className="h-4 w-4 animate-spin" />
                                            ) : (
                                                <Check className="h-4 w-4" />
                                            )}
                                            Add
                                        </button>
                                    </div>
                                </div>
                                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                                    {SWATCHES.map((c) => {
                                        const active =
                                            newStage.color.toLowerCase() ===
                                            c.toLowerCase();
                                        return (
                                            <button
                                                key={c}
                                                type="button"
                                                onClick={() =>
                                                    setNewStage({
                                                        ...newStage,
                                                        color: c,
                                                    })
                                                }
                                                className={`h-7 w-7 rounded-md ring-offset-1 transition-all md:h-6 md:w-6 ${active
                                                    ? "ring-2 ring-stone-900"
                                                    : "hover:scale-110"
                                                    }`}
                                                style={{ backgroundColor: c }}
                                                aria-label={`Color ${c}`}
                                            />
                                        );
                                    })}
                                </div>
                            </form>
                        )}

                        {/* ── Stage list with drag-to-reorder ── */}
                        <div
                            ref={listRef}
                            className="overflow-hidden rounded-2xl border border-stone-200 bg-white"
                        >
                            {!selectedPipelineId ? (
                                <div className="px-6 py-16 text-center">
                                    <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-stone-100">
                                        <Layers className="h-6 w-6 text-stone-500" />
                                    </div>
                                    <p className="text-base font-semibold text-stone-900">
                                        No pipeline selected
                                    </p>
                                    <p className="mt-1 text-sm text-stone-500">
                                        Create a pipeline to get started.
                                    </p>
                                </div>
                            ) : stagesLoading ? (
                                <SkeletonList />
                            ) : stages.length === 0 ? (
                                <EmptyState onAdd={() => setAddingStage(true)} />
                            ) : (
                                <ul className="divide-y divide-stone-100">
                                    {stages.map((stage, index) => {
                                        const c = safeColor(stage.color);
                                        const isEditing = editingStageId === stage.id;
                                        const isSelected = selectedStageId === stage.id;
                                        const isDragging = draggingId === stage.id;
                                        const showDropBefore =
                                            dropIndex === index && !isDragging;
                                        const showDropAfter =
                                            dropIndex === index + 1 &&
                                            index === stages.length - 1 &&
                                            !isDragging;

                                        if (isEditing) {
                                            return (
                                                <li
                                                    key={stage.id}
                                                    className="bg-stone-50/70 px-4 py-4"
                                                >
                                                    <form
                                                        onSubmit={saveEditStage}
                                                        className="flex flex-col gap-3"
                                                    >
                                                        <div className="flex items-center gap-3">
                                                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-stone-200 text-xs font-semibold text-stone-600">
                                                                {index + 1}
                                                            </div>
                                                            <input
                                                                autoFocus
                                                                value={stageDraft.name}
                                                                onChange={(e) =>
                                                                    setStageDraft({
                                                                        ...stageDraft,
                                                                        name: e.target.value,
                                                                    })
                                                                }
                                                                className="h-9 min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-3 text-sm outline-none focus:border-stone-500"
                                                            />
                                                            <input
                                                                type="color"
                                                                value={stageDraft.color}
                                                                onChange={(e) =>
                                                                    setStageDraft({
                                                                        ...stageDraft,
                                                                        color: e.target.value,
                                                                    })
                                                                }
                                                                className="h-9 w-10 shrink-0 cursor-pointer rounded-lg border border-stone-300 bg-white p-1"
                                                            />
                                                        </div>
                                                        <div className="flex items-center justify-end gap-2 pl-11">
                                                            <button
                                                                type="button"
                                                                onClick={cancelEditStage}
                                                                className="h-8 rounded-lg px-3 text-xs font-medium text-stone-500 hover:bg-stone-100"
                                                            >
                                                                Cancel
                                                            </button>
                                                            <button
                                                                disabled={savingStage}
                                                                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-stone-900 px-3 text-xs font-medium text-white hover:bg-stone-800 disabled:opacity-50"
                                                            >
                                                                {savingStage ? (
                                                                    <Loader2 className="h-3 w-3 animate-spin" />
                                                                ) : (
                                                                    <Check className="h-3 w-3" />
                                                                )}
                                                                Save
                                                            </button>
                                                        </div>
                                                    </form>
                                                </li>
                                            );
                                        }

                                        return (
                                            <li
                                                key={stage.id}
                                                data-stage-row
                                                className={`group relative flex items-center gap-2 px-4 py-3 transition-colors md:gap-3 ${isDragging
                                                    ? "opacity-40"
                                                    : isSelected
                                                        ? "bg-stone-50"
                                                        : "hover:bg-stone-50/60"
                                                    }`}
                                            >
                                                {showDropBefore && (
                                                    <span className="pointer-events-none absolute -top-px left-4 right-4 h-0.5 rounded-full bg-stone-900" />
                                                )}
                                                {showDropAfter && (
                                                    <span className="pointer-events-none absolute -bottom-px left-4 right-4 h-0.5 rounded-full bg-stone-900" />
                                                )}

                                                <button
                                                    onMouseDown={(e) => {
                                                        e.preventDefault();
                                                        setDraggingId(stage.id);
                                                        setDropIndex(index);
                                                    }}
                                                    onTouchStart={() => {
                                                        setDraggingId(stage.id);
                                                        setDropIndex(index);
                                                    }}
                                                    className={`cursor-grab touch-none rounded p-1 text-stone-300 transition-colors hover:bg-stone-100 hover:text-stone-600 active:cursor-grabbing ${isDragging ? "text-stone-600" : ""}`}
                                                    aria-label={`Reorder ${stage.name}`}
                                                    title="Drag to reorder"
                                                >
                                                    <GripVertical className="h-4 w-4" />
                                                </button>

                                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-xs font-semibold text-stone-600">
                                                    {index + 1}
                                                </div>
                                                <div
                                                    className="h-8 w-1 shrink-0 rounded-full"
                                                    style={{ backgroundColor: c }}
                                                />
                                                <div
                                                    onClick={() => setSelectedStageId(stage.id)}
                                                    className="min-w-0 flex-1 cursor-pointer"
                                                >
                                                    <p className="truncate text-sm font-medium text-stone-900">
                                                        {stage.name}
                                                    </p>
                                                    <p className="truncate text-[11px] text-stone-400">
                                                        {plural(stage.lead_count, "lead")} ·{" "}
                                                        {stage.total_value == null
                                                            ? "—"
                                                            : fmt(stage.total_value)}
                                                    </p>
                                                </div>
                                                <div className="flex shrink-0 items-center gap-0.5">
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            startEditStage(stage);
                                                        }}
                                                        title="Edit"
                                                        className="rounded p-2 text-stone-400 hover:bg-stone-200 hover:text-stone-900 md:p-1.5"
                                                    >
                                                        <Pencil className="h-4 w-4 md:h-3.5 md:w-3.5" />
                                                    </button>
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setConfirmStage(stage);
                                                        }}
                                                        disabled={deletingStageId === stage.id}
                                                        title="Delete"
                                                        className="rounded p-2 text-stone-400 hover:bg-rose-100 hover:text-rose-600 disabled:opacity-30 md:p-1.5"
                                                    >
                                                        {deletingStageId === stage.id ? (
                                                            <Loader2 className="h-4 w-4 animate-spin md:h-3.5 md:w-3.5" />
                                                        ) : (
                                                            <Trash2 className="h-4 w-4 md:h-3.5 md:w-3.5" />
                                                        )}
                                                    </button>
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </div>
                    </div>

                    {/* ── Preview panel ── */}
                    <aside className="min-w-0">
                        <div className="space-y-4 lg:sticky lg:top-6">
                            {selectedPipeline ? (
                                <div className="rounded-2xl border border-stone-200 bg-white p-4">
                                    <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-stone-400">
                                        Pipeline
                                    </p>
                                    <div className="flex items-center gap-2">
                                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 ring-1 ring-indigo-100">
                                            <Layers className="h-4 w-4 text-indigo-600" />
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-semibold text-stone-900">
                                                {selectedPipeline.name}
                                            </p>
                                            {selectedPipeline.is_default && (
                                                <p className="flex items-center gap-1 text-[11px] text-amber-600">
                                                    <Star className="h-2.5 w-2.5 shrink-0 fill-amber-400 text-amber-400" />
                                                    Default pipeline
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                    <dl className="mt-4 space-y-2.5 text-sm">
                                        <div className="flex items-center justify-between">
                                            <dt className="flex items-center gap-2 text-stone-500">
                                                <GitBranch className="h-3.5 w-3.5 shrink-0" /> Stages
                                            </dt>
                                            <dd className="font-semibold text-stone-900">
                                                {stages.length}
                                            </dd>
                                        </div>
                                        <div className="flex items-center justify-between">
                                            <dt className="flex items-center gap-2 text-stone-500">
                                                <Users className="h-3.5 w-3.5 shrink-0" /> Leads
                                            </dt>
                                            <dd className="font-semibold text-stone-900">
                                                {totalLeads}
                                            </dd>
                                        </div>
                                        <div className="flex items-center justify-between">
                                            <dt className="flex items-center gap-2 text-stone-500">
                                                <IndianRupee className="h-3.5 w-3.5 shrink-0" /> Value
                                            </dt>
                                            <dd className="font-semibold text-stone-900">
                                                {fmt(totalValue)}
                                            </dd>
                                        </div>
                                    </dl>
                                </div>
                            ) : null}

                            <PreviewPanel stage={selectedStage} stages={stages} />
                        </div>
                    </aside>
                </div>
            </div>

            {/* Delete pipeline dialog */}
            <ConfirmDialog
                open={Boolean(confirmPipeline)}
                tone="danger"
                title={`Delete "${confirmPipeline?.name || ""}"?`}
                description="This removes the pipeline and all its stages. Leads in those stages must be moved to another pipeline first — deletion will fail if any are still attached."
                confirmLabel={deletingPipelineId ? "Deleting…" : "Delete pipeline"}
                loading={deletingPipelineId !== null}
                onConfirm={confirmDeletePipeline}
                onCancel={() => {
                    if (deletingPipelineId === null) setConfirmPipeline(null);
                }}
            />

            {/* Delete stage dialog */}
            <ConfirmDialog
                open={Boolean(confirmStage)}
                tone="danger"
                title={`Delete "${confirmStage?.name || ""}"?`}
                description={
                    confirmStage
                        ? `This will delete the stage from "${selectedPipeline?.name || "this pipeline"}". ${confirmStage.lead_count > 0
                            ? `${confirmStage.lead_count} lead${confirmStage.lead_count === 1 ? "" : "s"
                            } in this stage will be affected.`
                            : "No leads are currently in this stage."
                        }`
                        : ""
                }
                confirmLabel={deletingStageId ? "Deleting…" : "Delete stage"}
                loading={deletingStageId !== null}
                onConfirm={confirmDeleteStage}
                onCancel={() => {
                    if (deletingStageId === null) setConfirmStage(null);
                }}
            />
        </div>
    );
}

/* ──────────────────────────────────────────────────────────────
   Preview panel
   ────────────────────────────────────────────────────────────── */
function PreviewPanel({ stage, stages }) {
    if (!stage) {
        return (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-6 text-center">
                <Palette className="mx-auto h-6 w-6 text-stone-300" />
                <p className="mt-2 text-sm font-medium text-stone-700">
                    Select a stage
                </p>
                <p className="mt-1 text-xs text-stone-500">
                    Click any row to preview its details.
                </p>
            </div>
        );
    }

    const c = safeColor(stage.color);
    const index = stages.findIndex((s) => s.id === stage.id);

    return (
        <div className="rounded-2xl border border-stone-200 bg-white p-5">
            <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-stone-400">
                Preview
            </p>

            <div className="rounded-xl bg-stone-50 p-4">
                <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                        <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: c }}
                        />
                        <p className="truncate text-sm font-semibold text-stone-900">
                            {stage.name}
                        </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-stone-500 ring-1 ring-stone-200">
                        #{index + 1}
                    </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                    <div className="rounded-lg bg-white p-3">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                            Leads
                        </p>
                        <p className="mt-1 text-lg font-bold tabular-nums text-stone-900">
                            {stage.lead_count == null ? "—" : stage.lead_count}
                        </p>
                    </div>
                    <div className="rounded-lg bg-white p-3">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                            Value
                        </p>
                        <p className="mt-1 text-sm font-bold tabular-nums text-stone-900">
                            {stage.total_value == null
                                ? "—"
                                : fmt(stage.total_value)}
                        </p>
                    </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2">
                    <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                        Key
                    </span>
                    <span className="min-w-0 break-all font-mono text-[11px] text-stone-600">
                        {stage.status_key || "—"}
                    </span>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2">
                    <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                        Color
                    </span>
                    <span className="flex items-center gap-2 font-mono text-xs uppercase text-stone-700">
                        <span
                            className="h-3 w-3 shrink-0 rounded"
                            style={{ backgroundColor: c }}
                        />
                        {c}
                    </span>
                </div>
            </div>
        </div>
    );
}

/* ──────────────────────────────────────────────────────────────
   Empty / skeleton
   ────────────────────────────────────────────────────────────── */
function EmptyState({ onAdd }) {
    return (
        <div className="rounded-2xl border border-stone-200 bg-white px-6 py-16 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-stone-100">
                <GitBranch className="h-6 w-6 text-stone-500" />
            </div>
            <p className="text-base font-semibold text-stone-900">No stages yet</p>
            <p className="mt-1 text-sm text-stone-500">
                Create your first stage to define how leads flow in this pipeline.
            </p>
            <button
                onClick={onAdd}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800"
            >
                <Plus className="h-4 w-4" /> Create stage
            </button>
        </div>
    );
}

function PipelineListSkeleton() {
    return (
        <ul className="divide-y divide-stone-100">
            {Array.from({ length: 3 }).map((_, i) => (
                <li key={i} className="flex items-center gap-2 px-3 py-3">
                    <div className="h-2 w-2 animate-pulse rounded-full bg-stone-200" />
                    <div className="flex-1 space-y-1.5">
                        <div className="h-3.5 w-24 animate-pulse rounded bg-stone-200" />
                        <div className="h-3 w-32 animate-pulse rounded bg-stone-100" />
                    </div>
                </li>
            ))}
        </ul>
    );
}

function SkeletonList() {
    return (
        <ul className="divide-y divide-stone-100">
            {Array.from({ length: 5 }).map((_, i) => (
                <li key={i} className="flex items-center gap-3 px-4 py-3">
                    <div className="h-4 w-4 animate-pulse rounded bg-stone-200" />
                    <div className="h-8 w-8 animate-pulse rounded-lg bg-stone-200" />
                    <div className="h-8 w-1 animate-pulse rounded-full bg-stone-200" />
                    <div className="flex-1 space-y-1.5">
                        <div className="h-4 w-32 animate-pulse rounded bg-stone-200" />
                        <div className="h-3 w-40 animate-pulse rounded bg-stone-100" />
                    </div>
                </li>
            ))}
        </ul>
    );
}