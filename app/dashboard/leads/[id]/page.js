"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
    ArrowLeft,
    UserCircle2,
    Loader2,
    Trash2,
    Mail,
    Phone,
    Briefcase,
    DollarSign,
    Calendar,
    Clock,
    CheckCircle2,
    X,
    MessageSquare,
    PhoneCall,
    Mail as MailIcon,
    Users,
    Paperclip,
    FileText,
    Plus,
    RefreshCw,
    Tag as TagIcon,
    Check,
    Pencil,
} from "lucide-react";
import ConfirmDialog from "@/components/ConfirmDialog";
import { useToast } from "@/components/Toast";

/* ── Meta ────────────────────────────────────────────────── */
const STATUSES = ["new", "contacted", "qualified", "proposal", "won", "lost"];

const STATUS_META = {
    new: { label: "New", dot: "bg-sky-500" },
    contacted: { label: "Contacted", dot: "bg-amber-500" },
    qualified: { label: "Qualified", dot: "bg-violet-500" },
    proposal: { label: "Proposal", dot: "bg-orange-500" },
    won: { label: "Won", dot: "bg-emerald-500" },
    lost: { label: "Lost", dot: "bg-rose-500" },
};

const PRIORITY_META = {
    low: { label: "Low", dot: "bg-slate-300" },
    medium: { label: "Medium", dot: "bg-amber-500" },
    high: { label: "High", dot: "bg-rose-500" },
};

const ACTIVITY_META = {
    note: { icon: MessageSquare, bg: "bg-slate-100", text: "text-slate-600", label: "Note" },
    call: { icon: PhoneCall, bg: "bg-sky-100", text: "text-sky-700", label: "Call" },
    email: { icon: MailIcon, bg: "bg-violet-100", text: "text-violet-700", label: "Email" },
    meeting: { icon: Users, bg: "bg-amber-100", text: "text-amber-700", label: "Meeting" },
    status_change: { icon: RefreshCw, bg: "bg-emerald-100", text: "text-emerald-700", label: "Status change" },
    task: { icon: CheckCircle2, bg: "bg-emerald-100", text: "text-emerald-700", label: "Task" },
};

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

/* ── Page ────────────────────────────────────────────────── */
export default function LeadDetailPage() {
    const { id } = useParams();
    const router = useRouter();
    const toast = useToast();

    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [assigning, setAssigning] = useState(false);
    const [updatingStatus, setUpdatingStatus] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [logging, setLogging] = useState(false);

    const [activityType, setActivityType] = useState("note");
    const [content, setContent] = useState("");

    const [taskTitle, setTaskTitle] = useState("");
    const [taskDue, setTaskDue] = useState("");
    const [savingTask, setSavingTask] = useState(false);
    const [completingTaskId, setCompletingTaskId] = useState(null);

    // Tags
    const [allTags, setAllTags] = useState([]);
    const [leadTags, setLeadTags] = useState([]);
    const [tagMenuOpen, setTagMenuOpen] = useState(false);
    const [tagBusyId, setTagBusyId] = useState(null);
    const tagMenuRef = useRef(null);

    // Load all tags once
    useEffect(() => {
        fetch("/api/tags")
            .then((r) => r.json())
            .then((d) => {
                if (d.success) setAllTags(d.tags || []);
            })
            .catch(() => { });
    }, []);

    // Close tag menu on outside click / Escape
    useEffect(() => {
        if (!tagMenuOpen) return;
        const onDown = (e) => {
            if (tagMenuRef.current && !tagMenuRef.current.contains(e.target)) {
                setTagMenuOpen(false);
            }
        };
        const onKey = (e) => {
            if (e.key === "Escape") setTagMenuOpen(false);
        };
        window.addEventListener("mousedown", onDown);
        window.addEventListener("keydown", onKey);
        return () => {
            window.removeEventListener("mousedown", onDown);
            window.removeEventListener("keydown", onKey);
        };
    }, [tagMenuOpen]);

    const load = useCallback(async () => {
        try {
            setLoading(true);
            setError("");
            const [leadRes, tagsRes] = await Promise.all([
                fetch(`/api/leads/${id}`, { cache: "no-store" }),
                fetch(`/api/leads/${id}/tags`, { cache: "no-store" }),
            ]);
            const json = await leadRes.json();
            if (!json.success) throw new Error(json.message || "Failed to load lead");
            setData(json);

            const tagsJson = await tagsRes.json().catch(() => ({ success: false }));
            if (tagsJson.success) setLeadTags(tagsJson.tags || []);
        } catch (e) {
            setError(e.message || "Failed to load lead");
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => {
        load();
    }, [load]);

    async function assignLead(newAssigneeId) {
        setAssigning(true);
        try {
            const res = await fetch(`/api/leads/${id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    assigned_to: newAssigneeId === "" ? null : Number(newAssigneeId),
                }),
            });
            const json = await res.json();
            if (!json.success) throw new Error(json.message || "Failed to assign");
            toast.success("Lead reassigned");
            await load();
        } catch (e) {
            toast.error(e.message || "Failed to assign");
        } finally {
            setAssigning(false);
        }
    }

    async function changeStatus(status) {
        setUpdatingStatus(true);
        try {
            const res = await fetch(`/api/leads/${id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status }),
            });
            const json = await res.json();
            if (!json.success) throw new Error(json.message || "Failed to update status");
            toast.success("Status updated");
            await load();
        } catch (e) {
            toast.error(e.message || "Failed to update status");
        } finally {
            setUpdatingStatus(false);
        }
    }

    async function addActivity(e) {
        e.preventDefault();
        if (!content.trim()) return;
        setLogging(true);
        try {
            const res = await fetch(`/api/leads/${id}/activities`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ type: activityType, content }),
            });
            const json = await res.json();
            if (!json.success) throw new Error(json.message || "Failed to log");
            setContent("");
            await load();
        } catch (e) {
            toast.error(e.message || "Failed to log activity");
        } finally {
            setLogging(false);
        }
    }

    async function addLeadTask(e) {
        e.preventDefault();
        const clean = taskTitle.trim();
        if (!clean) return;

        const currentLead = data?.lead;
        if (!currentLead) return;

        setSavingTask(true);
        try {
            const res = await fetch("/api/tasks", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    title: clean,
                    due_date: taskDue || null,
                    lead_id: Number(id),
                    assigned_to: currentLead.assigned_to ?? null,
                }),
            });
            const json = await res.json();
            if (!json.success) throw new Error(json.message || "Failed to add task");
            setTaskTitle("");
            setTaskDue("");
            toast.success("Task added");
            await load();
        } catch (e) {
            toast.error(e.message || "Failed to add task");
        } finally {
            setSavingTask(false);
        }
    }

    async function completeLeadTask(taskId) {
        setCompletingTaskId(taskId);
        try {
            const res = await fetch(`/api/tasks/${taskId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status: "completed" }),
            });
            const json = await res.json();
            if (!json.success) throw new Error(json.message || "Failed to complete task");
            toast.success("Task completed");
            await load();
        } catch (e) {
            toast.error(e.message || "Failed to complete task");
        } finally {
            setCompletingTaskId(null);
        }
    }

    async function toggleTag(tag) {
        const isAttached = leadTags.some((t) => t.id === tag.id);
        setTagBusyId(tag.id);
        try {
            if (isAttached) {
                const res = await fetch(`/api/leads/${id}/tags?tag_id=${tag.id}`, {
                    method: "DELETE",
                });
                if (!res.ok) throw new Error("Failed to detach tag");
                setLeadTags((prev) => prev.filter((t) => t.id !== tag.id));
            } else {
                const res = await fetch(`/api/leads/${id}/tags`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ tag_id: tag.id }),
                });
                const json = await res.json().catch(() => ({}));
                if (!res.ok || !json.success) {
                    throw new Error(json.message || "Failed to attach tag");
                }
                setLeadTags((prev) => [...prev, tag]);
            }
        } catch (e) {
            toast.error(e.message || "Failed to update tags");
        } finally {
            setTagBusyId(null);
        }
    }

    async function remove() {
        setDeleting(true);
        try {
            const res = await fetch(`/api/leads/${id}`, { method: "DELETE" });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || json.success === false) {
                throw new Error(json.message || "Failed to delete");
            }
            toast.success("Lead deleted");
            setConfirmDelete(false);
            router.push("/dashboard/leads");
            router.refresh();
        } catch (e) {
            toast.error(e.message || "Failed to delete");
        } finally {
            setDeleting(false);
        }
    }

    if (loading && !data) return <LeadDetailSkeleton />;

    if (error) {
        return (
            <div className="space-y-6">
                <Link
                    href="/dashboard/leads"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
                >
                    <ArrowLeft className="h-4 w-4" /> Back to leads
                </Link>
                <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    <span>{error}</span>
                    <button
                        onClick={() => setError("")}
                        className="rounded p-1 hover:bg-rose-100"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>
            </div>
        );
    }

    if (!data) return null;

    const { lead, activities, tasks, attachments, assignableUsers = [] } = data;
    const fullName = `${lead.first_name || ""} ${lead.last_name || ""}`.trim() || "this lead";
    const initials =
        `${lead.first_name?.[0] || ""}${lead.last_name?.[0] || ""}`.toUpperCase() || "?";
    const sm = STATUS_META[lead.status] || STATUS_META.new;
    const prio = PRIORITY_META[lead.priority] || PRIORITY_META.medium;

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <Link
                    href="/dashboard/leads"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
                >
                    <ArrowLeft className="h-4 w-4" /> Back to leads
                </Link>
                <button
                    onClick={load}
                    disabled={loading}
                    aria-label="Refresh"
                    className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-50"
                >
                    <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                    <span className="hidden sm:inline">Refresh</span>
                </button>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                {/* ── Left column ── */}
                <div className="space-y-6 lg:col-span-2">
                    {/* Lead header card */}
                    <section className="relative rounded-2xl border border-slate-200/70 bg-white shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                        <div className="relative px-5 pt-5">
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                                <div className="flex items-start gap-4">
                                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-lg font-bold text-white shadow-lg shadow-indigo-500/30">
                                        {initials}
                                    </div>
                                    <div className="min-w-0">
                                        <h1 className="truncate text-xl font-bold tracking-tight text-slate-900">
                                            {lead.first_name} {lead.last_name}
                                        </h1>
                                        {(lead.job_title || lead.company) && (
                                            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-500">
                                                <Briefcase className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                                <span className="truncate">
                                                    {lead.job_title}
                                                    {lead.job_title && lead.company && " · "}
                                                    {lead.company}
                                                </span>
                                            </p>
                                        )}
                                        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                                            {lead.email && (
                                                <a
                                                    href={`mailto:${lead.email}`}
                                                    className="inline-flex items-center gap-1.5 hover:text-indigo-600"
                                                >
                                                    <Mail className="h-3 w-3 text-slate-400" />
                                                    {lead.email}
                                                </a>
                                            )}
                                            {lead.phone && (
                                                <a
                                                    href={`tel:${lead.phone}`}
                                                    className="inline-flex items-center gap-1.5 hover:text-indigo-600"
                                                >
                                                    <Phone className="h-3 w-3 text-slate-400" />
                                                    {lead.phone}
                                                </a>
                                            )}
                                        </div>

                                        {/* ✅ Display attached tags */}
                                        {leadTags.length > 0 && (
                                            <div className="mt-3 flex flex-wrap items-center gap-1.5">
                                                {leadTags.map((t) => (
                                                    <span
                                                        key={t.id}
                                                        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                                                        style={{
                                                            backgroundColor: `${t.color}15`,
                                                            color: t.color,
                                                            boxShadow: `inset 0 0 0 1px ${t.color}30`,
                                                        }}
                                                    >
                                                        <span
                                                            className="h-1.5 w-1.5 rounded-full"
                                                            style={{ backgroundColor: t.color }}
                                                        />
                                                        {t.name}
                                                        <button
                                                            onClick={() => toggleTag(t)}
                                                            className="ml-0.5 rounded-full p-0.5 opacity-60 hover:bg-black/5 hover:opacity-100"
                                                            aria-label={`Remove ${t.name}`}
                                                        >
                                                            <X className="h-2.5 w-2.5" />
                                                        </button>
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 self-start">
                                    <Link
                                        href={`/dashboard/leads/${id}/edit`}
                                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                                    >
                                        <Pencil className="h-3.5 w-3.5" />
                                        Edit
                                    </Link>
                                    <button
                                        onClick={() => setConfirmDelete(true)}
                                        disabled={deleting}
                                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                                    >
                                        {deleting ? (
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        ) : (
                                            <Trash2 className="h-3.5 w-3.5" />
                                        )}
                                        Delete
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 px-5 py-4">
                            <div className="relative">
                                <span
                                    className={`pointer-events-none absolute left-3 top-1/2 z-10 h-2 w-2 -translate-y-1/2 rounded-full ${sm.dot}`}
                                />
                                <select
                                    value={lead.status}
                                    onChange={(e) => changeStatus(e.target.value)}
                                    disabled={updatingStatus}
                                    className="h-9 appearance-none rounded-lg border border-slate-200 bg-white pl-8 pr-7 text-xs font-medium text-slate-700 outline-none transition-colors hover:border-slate-300 focus:border-indigo-300 focus:ring-2 focus:ring-indigo-500/10 disabled:opacity-50"
                                    aria-label="Lead status"
                                >
                                    {STATUSES.map((s) => (
                                        <option key={s} value={s}>
                                            {STATUS_META[s].label}
                                        </option>
                                    ))}
                                </select>
                                {updatingStatus && (
                                    <Loader2 className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 animate-spin text-slate-400" />
                                )}
                            </div>

                            <div className="relative">
                                <UserCircle2 className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                <select
                                    value={lead.assigned_to ?? ""}
                                    onChange={(e) => assignLead(e.target.value)}
                                    disabled={assigning}
                                    className="h-9 appearance-none rounded-lg border border-slate-200 bg-white pl-9 pr-7 text-xs font-medium text-slate-700 outline-none transition-colors hover:border-slate-300 focus:border-indigo-300 focus:ring-2 focus:ring-indigo-500/10 disabled:opacity-50"
                                    aria-label="Assigned to"
                                >
                                    <option value="">Unassigned</option>
                                    {assignableUsers.map((u) => (
                                        <option key={u.id} value={u.id}>
                                            {u.name || u.email}
                                        </option>
                                    ))}
                                </select>
                                {assigning && (
                                    <Loader2 className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 animate-spin text-slate-400" />
                                )}
                            </div>

                            <span className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600">
                                <span className={`h-1.5 w-1.5 rounded-full ${prio.dot}`} />
                                {prio.label}
                            </span>

                            <span className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold tabular-nums text-slate-900">
                                <DollarSign className="h-3.5 w-3.5 text-slate-400" />
                                {Number(lead.value || 0).toLocaleString()}
                            </span>

                            {lead.source && (
                                <span className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600">
                                    <span className="text-slate-400">from</span>
                                    {lead.source}
                                </span>
                            )}

                            {/* ✅ Tag picker */}
                            <div className="relative" ref={tagMenuRef}>
                                <button
                                    type="button"
                                    onClick={() => setTagMenuOpen((v) => !v)}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50"
                                >
                                    <TagIcon className="h-3.5 w-3.5" />
                                    Tags
                                    {leadTags.length > 0 && (
                                        <span className="rounded-full bg-slate-900 px-1.5 text-[10px] font-bold text-white">
                                            {leadTags.length}
                                        </span>
                                    )}
                                </button>

                                {tagMenuOpen && (
                                    <div className="absolute left-0 top-full z-50 mt-1 w-56 rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
                                        {allTags.length === 0 ? (
                                            <p className="px-3 py-2 text-xs text-slate-400">
                                                No tags yet. Create one on the{" "}
                                                <Link href="/dashboard/tags" className="text-indigo-600 underline">
                                                    Tags page
                                                </Link>
                                                .
                                            </p>
                                        ) : (
                                            allTags.map((tag) => {
                                                const attached = leadTags.some((t) => t.id === tag.id);
                                                const busy = tagBusyId === tag.id;
                                                return (
                                                    <button
                                                        key={tag.id}
                                                        type="button"
                                                        onClick={() => toggleTag(tag)}
                                                        disabled={busy}
                                                        className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs hover:bg-slate-50 disabled:opacity-50"
                                                    >
                                                        <span
                                                            className="h-2.5 w-2.5 rounded-full"
                                                            style={{ backgroundColor: tag.color }}
                                                        />
                                                        <span className="flex-1 truncate">{tag.name}</span>
                                                        {busy ? (
                                                            <Loader2 className="h-3 w-3 animate-spin text-slate-400" />
                                                        ) : attached ? (
                                                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                                                        ) : null}
                                                    </button>
                                                );
                                            })
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </section>

                    {/* Timeline */}
                    <section className="rounded-2xl border border-slate-200/70 bg-white shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                            <div>
                                <h2 className="text-sm font-semibold text-slate-900">Timeline</h2>
                                <p className="mt-0.5 text-xs text-slate-500">
                                    {activities.length} activit{activities.length === 1 ? "y" : "ies"}
                                </p>
                            </div>
                        </div>

                        <form onSubmit={addActivity} className="border-b border-slate-100 px-5 py-4">
                            <div className="flex flex-col gap-2 sm:flex-row">
                                <select
                                    value={activityType}
                                    onChange={(e) => setActivityType(e.target.value)}
                                    className="h-10 rounded-lg border border-slate-200 bg-slate-50/60 px-3 text-sm text-slate-700 outline-none transition-colors focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-500/10 sm:w-32"
                                >
                                    <option value="note">Note</option>
                                    <option value="call">Call</option>
                                    <option value="email">Email</option>
                                    <option value="meeting">Meeting</option>
                                </select>
                                <input
                                    value={content}
                                    onChange={(e) => setContent(e.target.value)}
                                    placeholder="What happened?"
                                    className="h-10 flex-1 rounded-lg border border-slate-200 bg-slate-50/60 px-3 text-sm text-slate-700 placeholder:text-slate-400 outline-none transition-colors focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-500/10"
                                />
                                <button
                                    type="submit"
                                    disabled={logging || !content.trim()}
                                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white shadow-sm transition-all hover:bg-slate-800 active:scale-[0.98] disabled:opacity-50"
                                >
                                    {logging ? (
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                        <Plus className="h-4 w-4" />
                                    )}
                                    Log
                                </button>
                            </div>
                        </form>

                        {activities.length === 0 ? (
                            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
                                    <MessageSquare className="h-5 w-5 text-slate-400" />
                                </div>
                                <p className="mt-3 text-sm font-medium text-slate-700">
                                    No activity yet
                                </p>
                                <p className="mt-1 text-xs text-slate-500">
                                    Log your first note, call, or email above.
                                </p>
                            </div>
                        ) : (
                            <ul className="divide-y divide-slate-100">
                                {activities.map((a) => {
                                    const meta = ACTIVITY_META[a.type] || ACTIVITY_META.note;
                                    const Icon = meta.icon;
                                    const initialsA = (a.user_name || "S")
                                        .split(" ")
                                        .map((x) => x[0])
                                        .join("")
                                        .slice(0, 2)
                                        .toUpperCase();
                                    return (
                                        <li key={a.id} className="flex gap-3 px-5 py-4">
                                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-[10px] font-semibold text-white">
                                                {initialsA}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="text-sm font-medium text-slate-900">
                                                        {a.user_name || "System"}
                                                    </span>
                                                    <span
                                                        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium ${meta.bg} ${meta.text}`}
                                                    >
                                                        <Icon className="h-3 w-3" />
                                                        {meta.label}
                                                    </span>
                                                    <span className="text-[11px] text-slate-400">
                                                        {timeAgo(a.created_at)}
                                                    </span>
                                                </div>
                                                {a.content && (
                                                    <p className="mt-1 text-sm text-slate-700">
                                                        {a.content}
                                                    </p>
                                                )}
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </section>
                </div>

                {/* ── Right column ── */}
                <aside className="space-y-6">
                    {/* Tasks */}
                    <section className="rounded-2xl border border-slate-200/70 bg-white shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                            <div className="flex items-center gap-2">
                                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 ring-1 ring-indigo-100">
                                    <CheckCircle2 className="h-3.5 w-3.5 text-indigo-600" />
                                </div>
                                <h2 className="text-sm font-semibold text-slate-900">Tasks</h2>
                            </div>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                                {tasks.length}
                            </span>
                        </div>

                        <form onSubmit={addLeadTask} className="border-b border-slate-100 px-5 py-3">
                            <div className="flex flex-col gap-2">
                                <input
                                    value={taskTitle}
                                    onChange={(e) => setTaskTitle(e.target.value)}
                                    placeholder="Add a task for this lead…"
                                    className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3 text-sm text-slate-700 placeholder:text-slate-400 outline-none focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-500/10"
                                />
                                <div className="flex gap-2">
                                    <input
                                        type="datetime-local"
                                        value={taskDue}
                                        onChange={(e) => setTaskDue(e.target.value)}
                                        className="h-9 flex-1 rounded-lg border border-slate-200 bg-slate-50/60 px-3 text-xs text-slate-700 outline-none focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-500/10"
                                    />
                                    <button
                                        type="submit"
                                        disabled={savingTask || !taskTitle.trim()}
                                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                                    >
                                        {savingTask ? (
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        ) : (
                                            <Plus className="h-3.5 w-3.5" />
                                        )}
                                        Add
                                    </button>
                                </div>
                            </div>
                        </form>

                        {tasks.length === 0 ? (
                            <div className="px-5 py-8 text-center">
                                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-slate-100">
                                    <CheckCircle2 className="h-4 w-4 text-slate-400" />
                                </div>
                                <p className="mt-3 text-xs text-slate-500">
                                    No tasks for this lead yet.
                                </p>
                            </div>
                        ) : (
                            <ul className="divide-y divide-slate-100">
                                {tasks.map((t) => {
                                    const due = t.due_date ? new Date(t.due_date) : null;
                                    const done = t.status === "completed";
                                    const overdue =
                                        due && due.getTime() < Date.now() && !done;
                                    const busy = completingTaskId === t.id;

                                    return (
                                        <li
                                            key={t.id}
                                            className="group flex items-start gap-2 px-5 py-3"
                                        >
                                            <button
                                                onClick={() => !done && completeLeadTask(t.id)}
                                                disabled={done || busy}
                                                aria-label={done ? "Completed" : "Mark complete"}
                                                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-all ${done
                                                    ? "border-emerald-500 bg-emerald-500 text-white"
                                                    : "border-slate-300 bg-white hover:border-emerald-500 hover:bg-emerald-50"
                                                    } disabled:cursor-default`}
                                            >
                                                {busy ? (
                                                    <Loader2 className="h-2.5 w-2.5 animate-spin text-slate-400" />
                                                ) : done ? (
                                                    <CheckCircle2 className="h-3 w-3" />
                                                ) : null}
                                            </button>

                                            <div className="min-w-0 flex-1">
                                                <p
                                                    className={`text-sm font-medium ${done
                                                        ? "text-slate-400 line-through"
                                                        : "text-slate-900"
                                                        }`}
                                                >
                                                    {t.title}
                                                </p>
                                                <p className="mt-0.5 text-[11px] text-slate-500">
                                                    {done ? (
                                                        <span className="text-emerald-600">Completed</span>
                                                    ) : due ? (
                                                        overdue ? (
                                                            <span className="text-rose-600">
                                                                Overdue · {due.toLocaleDateString()}
                                                            </span>
                                                        ) : (
                                                            due.toLocaleString()
                                                        )
                                                    ) : (
                                                        "No due date"
                                                    )}
                                                </p>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </section>

                    {/* Attachments */}
                    <section className="rounded-2xl border border-slate-200/70 bg-white shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                            <div className="flex items-center gap-2">
                                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-50 ring-1 ring-violet-100">
                                    <Paperclip className="h-3.5 w-3.5 text-violet-600" />
                                </div>
                                <h2 className="text-sm font-semibold text-slate-900">
                                    Attachments
                                </h2>
                            </div>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                                {attachments.length}
                            </span>
                        </div>
                        {attachments.length === 0 ? (
                            <p className="px-5 py-8 text-center text-xs text-slate-400">
                                No attachments yet.
                            </p>
                        ) : (
                            <ul className="divide-y divide-slate-100">
                                {attachments.map((a) => (
                                    <li key={a.id} className="px-5 py-3">
                                        <a
                                            href={a.file_url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="group flex items-center gap-2"
                                        >
                                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                                                <FileText className="h-4 w-4" />
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <p className="truncate text-sm font-medium text-slate-900 group-hover:text-indigo-600">
                                                    {a.file_name}
                                                </p>
                                                <p className="text-[11px] text-slate-400">
                                                    {a.created_at
                                                        ? new Date(a.created_at).toLocaleDateString()
                                                        : ""}
                                                </p>
                                            </div>
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>

                    {/* Meta */}
                    <section className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                        <h2 className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-400">
                            Details
                        </h2>
                        <dl className="space-y-3 text-xs">
                            {lead.created_at && (
                                <div className="flex items-center justify-between">
                                    <dt className="flex items-center gap-1.5 text-slate-500">
                                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                        Created
                                    </dt>
                                    <dd className="font-medium text-slate-700">
                                        {new Date(lead.created_at).toLocaleDateString()}
                                    </dd>
                                </div>
                            )}
                            {lead.last_contacted_at && (
                                <div className="flex items-center justify-between">
                                    <dt className="flex items-center gap-1.5 text-slate-500">
                                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                                        Last contacted
                                    </dt>
                                    <dd className="font-medium text-slate-700">
                                        {timeAgo(lead.last_contacted_at)}
                                    </dd>
                                </div>
                            )}
                            {lead.updated_at && (
                                <div className="flex items-center justify-between">
                                    <dt className="flex items-center gap-1.5 text-slate-500">
                                        <RefreshCw className="h-3.5 w-3.5 text-slate-400" />
                                        Updated
                                    </dt>
                                    <dd className="font-medium text-slate-700">
                                        {timeAgo(lead.updated_at)}
                                    </dd>
                                </div>
                            )}
                        </dl>
                    </section>
                </aside>
            </div>

            <ConfirmDialog
                open={confirmDelete}
                tone="danger"
                title={`Delete ${fullName}?`}
                description="This will permanently remove the lead, its activity history, tasks, and attachments. This action cannot be undone."
                confirmLabel={deleting ? "Deleting…" : "Delete lead"}
                loading={deleting}
                onConfirm={remove}
                onCancel={() => setConfirmDelete(false)}
            />
        </div>
    );
}

function LeadDetailSkeleton() {
    return (
        <div className="space-y-6">
            <div className="h-4 w-32 animate-pulse rounded bg-slate-200" />
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <div className="space-y-6 lg:col-span-2">
                    <div className="h-56 animate-pulse rounded-2xl border border-slate-200/70 bg-white" />
                    <div className="h-96 animate-pulse rounded-2xl border border-slate-200/70 bg-white" />
                </div>
                <div className="space-y-6">
                    <div className="h-48 animate-pulse rounded-2xl border border-slate-200/70 bg-white" />
                    <div className="h-48 animate-pulse rounded-2xl border border-slate-200/70 bg-white" />
                    <div className="h-32 animate-pulse rounded-2xl border border-slate-200/70 bg-white" />
                </div>
            </div>
        </div>
    );
}