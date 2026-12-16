"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import {
    Plus,
    Calendar,
    CheckCircle2,
    Clock,
    AlertTriangle,
    UserCircle2,
    Loader2,
    RefreshCw,
    X,
    ListChecks,
} from "lucide-react";

/* ──────────────────────────────────────────────────────────────
   Helpers
   ────────────────────────────────────────────────────────────── */
function startOfToday() {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
}

function formatDue(date) {
    if (!date) return null;
    const d = new Date(date);
    const today = startOfToday();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const day = new Date(d);
    day.setHours(0, 0, 0, 0);

    if (day.getTime() === today.getTime()) {
        return {
            label: `Today · ${d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
            tone: "amber",
        };
    }
    if (day.getTime() === tomorrow.getTime()) {
        return { label: "Tomorrow", tone: "amber" };
    }
    if (day.getTime() < today.getTime()) {
        return { label: `Overdue · ${d.toLocaleDateString()}`, tone: "rose" };
    }
    return { label: d.toLocaleDateString(), tone: "slate" };
}

const DUE_TONES = {
    amber: "bg-amber-50 text-amber-700 ring-amber-200",
    rose: "bg-rose-50 text-rose-700 ring-rose-200",
    slate: "bg-slate-50 text-slate-600 ring-slate-200",
};

/* ──────────────────────────────────────────────────────────────
   Page
   ────────────────────────────────────────────────────────────── */
export default function TasksPage() {
    const [tasks, setTasks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [filter, setFilter] = useState("pending");

    const [title, setTitle] = useState("");
    const [dueDate, setDueDate] = useState("");
    const [saving, setSaving] = useState(false);
    const [completingId, setCompletingId] = useState(null);

    const load = useCallback(async () => {
        try {
            setLoading(true);
            setError("");
            const res = await fetch("/api/tasks", { cache: "no-store" });
            const data = await res.json();
            if (!data.success) throw new Error("Failed to load tasks");
            setTasks(data.tasks || []);
        } catch (e) {
            setError(e.message || "Failed to load tasks");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    async function addTask(e) {
        e.preventDefault();
        const clean = title.trim();
        if (!clean) return;
        try {
            setSaving(true);
            setError("");
            const res = await fetch("/api/tasks", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    title: clean,
                    due_date: dueDate || null,
                }),
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.message || "Failed to add task");
            setTitle("");
            setDueDate("");
            await load();
        } catch (e) {
            setError(e.message);
        } finally {
            setSaving(false);
        }
    }

    async function complete(id) {
        setCompletingId(id);
        // Optimistic — flip locally first
        setTasks((prev) =>
            prev.map((t) => (t.id === id ? { ...t, status: "completed" } : t))
        );
        try {
            const res = await fetch(`/api/tasks/${id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status: "completed" }),
            });
            if (!res.ok) throw new Error("Failed to complete");
            await load();
        } catch {
            await load();
        } finally {
            setCompletingId(null);
        }
    }

    /* ── Derived ─────────────────────────────────────────────── */
    const now = Date.now();
    const counts = useMemo(() => {
        const c = { pending: 0, completed: 0, overdue: 0 };
        for (const t of tasks) {
            if (t.status === "completed") c.completed += 1;
            else {
                c.pending += 1;
                if (t.due_date && new Date(t.due_date).getTime() < now) c.overdue += 1;
            }
        }
        return c;
    }, [tasks, now]);

    const visible = useMemo(() => {
        if (filter === "all") return tasks;
        if (filter === "completed")
            return tasks.filter((t) => t.status === "completed");
        if (filter === "overdue")
            return tasks.filter(
                (t) =>
                    t.status !== "completed" &&
                    t.due_date &&
                    new Date(t.due_date).getTime() < now
            );
        // pending (default) — pending + overdue
        return tasks.filter((t) => t.status !== "completed");
    }, [tasks, filter, now]);

    const filters = [
        { key: "pending", label: "Pending", count: counts.pending },
        { key: "overdue", label: "Overdue", count: counts.overdue },
        { key: "completed", label: "Completed", count: counts.completed },
        { key: "all", label: "All", count: tasks.length },
    ];

    return (
        <div className="space-y-6">
            <PageHeader
                title="Tasks"
                description="Follow-ups and reminders across your leads."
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

            {/* Stats */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Stat
                    label="Pending"
                    value={counts.pending}
                    icon={Clock}
                    accent="indigo"
                />
                <Stat
                    label="Overdue"
                    value={counts.overdue}
                    icon={AlertTriangle}
                    accent="rose"
                />
                <Stat
                    label="Completed"
                    value={counts.completed}
                    icon={CheckCircle2}
                    accent="emerald"
                />
            </div>

            {/* Add form */}
            <form
                onSubmit={addTask}
                className="rounded-2xl border border-slate-200/70 bg-white p-3 shadow-[0_1px_0_0_rgba(15,23,42,0.03)]"
            >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="relative flex-1">
                        <ListChecks className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="What needs to be done?"
                            className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50/60 pl-9 pr-3 text-sm text-slate-700 placeholder:text-slate-400 outline-none transition-all focus:border-indigo-300 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                        />
                    </div>
                    <div className="relative">
                        <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                            type="datetime-local"
                            value={dueDate}
                            onChange={(e) => setDueDate(e.target.value)}
                            className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50/60 pl-9 pr-3 text-sm text-slate-700 outline-none transition-all focus:border-indigo-300 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 sm:w-56"
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={saving || !title.trim()}
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white shadow-sm transition-all hover:bg-slate-800 active:scale-[0.98] disabled:opacity-50"
                    >
                        {saving ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                            <Plus className="h-4 w-4" />
                        )}
                        Add task
                    </button>
                </div>
            </form>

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

            {/* Filter pills + list */}
            <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 px-4 py-3">
                    {filters.map((f) => {
                        const active = filter === f.key;
                        return (
                            <button
                                key={f.key}
                                onClick={() => setFilter(f.key)}
                                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all ${active
                                        ? "bg-slate-900 text-white"
                                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                    }`}
                            >
                                {f.label}
                                <span
                                    className={`rounded-full px-1.5 text-[10px] ${active
                                            ? "bg-white/20"
                                            : "bg-white text-slate-500"
                                        }`}
                                >
                                    {f.count}
                                </span>
                            </button>
                        );
                    })}
                </div>

                {loading ? (
                    <TaskListSkeleton />
                ) : visible.length === 0 ? (
                    <EmptyState filter={filter} />
                ) : (
                    <ul className="divide-y divide-slate-100">
                        {visible.map((t) => {
                            const due = formatDue(t.due_date);
                            const isCompleted = t.status === "completed";
                            return (
                                <li
                                    key={t.id}
                                    className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50/60"
                                >
                                    <button
                                        onClick={() => !isCompleted && complete(t.id)}
                                        disabled={isCompleted || completingId === t.id}
                                        aria-label={
                                            isCompleted
                                                ? "Completed"
                                                : "Mark complete"
                                        }
                                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-all ${isCompleted
                                                ? "border-emerald-500 bg-emerald-500 text-white"
                                                : "border-slate-300 bg-white hover:border-emerald-500 hover:bg-emerald-50"
                                            } disabled:cursor-default`}
                                    >
                                        {completingId === t.id ? (
                                            <Loader2 className="h-3 w-3 animate-spin text-slate-400" />
                                        ) : isCompleted ? (
                                            <CheckCircle2 className="h-3.5 w-3.5" />
                                        ) : null}
                                    </button>

                                    <div className="min-w-0 flex-1">
                                        <p
                                            className={`truncate text-sm font-medium ${isCompleted
                                                    ? "text-slate-400 line-through"
                                                    : "text-slate-900"
                                                }`}
                                        >
                                            {t.title}
                                        </p>
                                        <p className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                                            {t.first_name ? (
                                                <Link
                                                    href={`/dashboard/leads/${t.lead_id}`}
                                                    className="font-medium text-indigo-600 hover:underline"
                                                >
                                                    {t.first_name} {t.last_name}
                                                </Link>
                                            ) : (
                                                <span className="text-slate-400">
                                                    No lead
                                                </span>
                                            )}
                                            {t.assigned_name && (
                                                <>
                                                    <span className="text-slate-300">
                                                        ·
                                                    </span>
                                                    <span className="inline-flex items-center gap-1">
                                                        <UserCircle2 className="h-3 w-3" />
                                                        {t.assigned_name}
                                                    </span>
                                                </>
                                            )}
                                        </p>
                                    </div>

                                    {due && (
                                        <span
                                            className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${DUE_TONES[due.tone]
                                                }`}
                                        >
                                            {due.label}
                                        </span>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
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
    rose: { bg: "bg-rose-50", icon: "text-rose-600", ring: "ring-rose-100" },
};

function Stat({ label, value, icon: Icon, accent = "indigo" }) {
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
        </div>
    );
}

/* ──────────────────────────────────────────────────────────────
   Empty state
   ────────────────────────────────────────────────────────────── */
function EmptyState({ filter }) {
    const copy = {
        pending: {
            title: "You're all caught up",
            body: "No pending tasks. Nice work.",
            icon: CheckCircle2,
            tone: "emerald",
        },
        overdue: {
            title: "Nothing overdue",
            body: "Every task is on schedule.",
            icon: CheckCircle2,
            tone: "emerald",
        },
        completed: {
            title: "No completed tasks yet",
            body: "Completed tasks will appear here.",
            icon: CheckCircle2,
            tone: "slate",
        },
        all: {
            title: "No tasks yet",
            body: "Add your first task using the form above.",
            icon: ListChecks,
            tone: "indigo",
        },
    }[filter] || { title: "No tasks", body: "", icon: ListChecks, tone: "slate" };

    const toneMap = {
        emerald: "bg-emerald-50 text-emerald-500",
        indigo: "bg-indigo-50 text-indigo-500",
        slate: "bg-slate-100 text-slate-400",
    };
    const Icon = copy.icon;

    return (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div
                className={`flex h-14 w-14 items-center justify-center rounded-full ${toneMap[copy.tone]}`}
            >
                <Icon className="h-6 w-6" />
            </div>
            <p className="mt-4 text-base font-semibold text-slate-900">
                {copy.title}
            </p>
            <p className="mt-1 max-w-sm text-sm text-slate-500">{copy.body}</p>
        </div>
    );
}

/* ──────────────────────────────────────────────────────────────
   Skeleton
   ────────────────────────────────────────────────────────────── */
function TaskListSkeleton() {
    return (
        <ul className="divide-y divide-slate-100">
            {Array.from({ length: 5 }).map((_, i) => (
                <li key={i} className="flex items-center gap-3 px-4 py-3">
                    <div className="h-5 w-5 animate-pulse rounded-md bg-slate-200" />
                    <div className="flex-1 space-y-1.5">
                        <div className="h-4 w-48 animate-pulse rounded bg-slate-200" />
                        <div className="h-3 w-32 animate-pulse rounded bg-slate-100" />
                    </div>
                    <div className="h-6 w-24 animate-pulse rounded-full bg-slate-100" />
                </li>
            ))}
        </ul>
    );
}