"use client";

import { useEffect, useState, useCallback } from "react";
import PageHeader from "@/components/PageHeader";
import {
    Users,
    Shield,
    UserCheck,
    UserCog,
    Mail,
    Calendar,
    CheckCircle2,
    XCircle,
    Crown,
    RefreshCw,
    Loader2,
    Plus,
    X,
    Trash2,
    Power,
    AlertTriangle,
} from "lucide-react";

const ROLE_META = {
    owner: { label: "Owner", icon: Crown, pill: "bg-amber-50 text-amber-700 ring-amber-200" },
    admin: { label: "Admin", icon: Shield, pill: "bg-violet-50 text-violet-700 ring-violet-200" },
    agent: { label: "Agent", icon: UserCog, pill: "bg-sky-50 text-sky-700 ring-sky-200" },
};

const ROLE_ORDER = { owner: 0, admin: 1, agent: 2 };

function initialsOf(name, email) {
    const source = (name || email || "?").trim();
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return source.slice(0, 2).toUpperCase();
}

function formatJoined(date) {
    if (!date) return "—";
    return new Date(date).toLocaleDateString(undefined, {
        year: "numeric", month: "short", day: "numeric",
    });
}

/* ────────────────────────────────────────────────────────────── */
export default function TeamPage() {
    const [members, setMembers] = useState([]);
    const [me, setMe] = useState(null);
    const [meLoaded, setMeLoaded] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const [showInvite, setShowInvite] = useState(false);
    const [inviteForm, setInviteForm] = useState({ name: "", email: "", role: "agent" });
    const [inviting, setInviting] = useState(false);
    const [tempPassword, setTempPassword] = useState(null);

    const [busyId, setBusyId] = useState(null);

    const load = useCallback(async () => {
        try {
            setLoading(true);
            setError("");
            const [usersRes, meRes] = await Promise.all([
                fetch("/api/users", { cache: "no-store" }),
                fetch("/api/auth/me", { cache: "no-store" }),
            ]);
            const [usersData, meData] = await Promise.all([usersRes.json(), meRes.json()]);
            if (!usersData.success) throw new Error("Failed to load team");
            setMembers(usersData.users || []);
            setMe(meData.success ? meData.user : null);
            setMeLoaded(true);          // ← NEW
        } catch (e) {
            setError(e.message || "Failed to load team");
        } finally {
            setLoading(false);
            setMeLoaded(true);          // ← also set on error so the banner
            //   doesn't stay hidden forever
        }
    }, []);

    useEffect(() => { load(); }, [load]);

    const isOwner = me?.role === "owner";
    const isAdmin = me?.role === "admin";
    const canManage = isOwner || isAdmin;

    const sorted = [...members].sort((a, b) => {
        const ra = ROLE_ORDER[a.role] ?? 99;
        const rb = ROLE_ORDER[b.role] ?? 99;
        if (ra !== rb) return ra - rb;
        return new Date(a.created_at) - new Date(b.created_at);
    });

    const total = members.length;
    const active = members.filter((m) => m.is_active).length;
    const owners = members.filter((m) => m.role === "owner").length;
    const admins = members.filter((m) => m.role === "admin").length;

    /* ── Invite ── */
    async function submitInvite(e) {
        e.preventDefault();
        try {
            setInviting(true);
            setError("");
            const res = await fetch("/api/users", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(inviteForm),
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.message || "Invite failed");
            setTempPassword(data.tempPassword);
            setInviteForm({ name: "", email: "", role: "agent" });
            await load();
        } catch (e) {
            setError(e.message);
        } finally {
            setInviting(false);
        }
    }

    function closeInvite() {
        setShowInvite(false);
        setTempPassword(null);
        setInviteForm({ name: "", email: "", role: "agent" });
    }

    /* ── Role change ── */
    async function changeRole(member, role) {
        if (busyId) return;
        setBusyId(member.id);
        setError("");
        try {
            const res = await fetch(`/api/users/${member.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ role }),
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.message || "Failed to change role");
            await load();
        } catch (e) {
            setError(e.message);
        } finally {
            setBusyId(null);
        }
    }

    /* ── Toggle active ── */
    async function toggleActive(member) {
        if (busyId) return;
        setBusyId(member.id);
        setError("");
        try {
            const res = await fetch(`/api/users/${member.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ is_active: !member.is_active }),
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.message || "Failed to update status");
            await load();
        } catch (e) {
            setError(e.message);
        } finally {
            setBusyId(null);
        }
    }

    /* ── Delete ── */
    async function removeMember(member) {
        if (busyId) return;
        if (!window.confirm(`Delete ${member.name || member.email}? This cannot be undone.`)) return;
        setBusyId(member.id);
        setError("");
        try {
            const res = await fetch(`/api/users/${member.id}`, { method: "DELETE" });
            const data = await res.json();
            if (!data.success) throw new Error(data.message || "Failed to delete");
            await load();
        } catch (e) {
            setError(e.message);
        } finally {
            setBusyId(null);
        }
    }

    function canEditRow(member) {
        if (!me) return false;
        if (!canManage) return false;
        if (member.id === me.id) return false;
        if (isAdmin && member.role === "owner") return false;
        if (isAdmin && member.role === "admin") return false;
        return true;
    }

    function canDeleteRow(member) {
        if (!me) return false;
        if (!isOwner) return false;
        if (member.id === me.id) return false;
        return true;
    }

    return (
        <div className="space-y-6">
            <PageHeader
                title="Team"
                description="People with access to this workspace."
                action={
                    <div className="flex items-center gap-2">
                        <button
                            onClick={load}
                            disabled={loading}
                            aria-label="Refresh"
                            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-50"
                        >
                            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                            <span className="hidden sm:inline">Refresh</span>
                        </button>
                        {meLoaded && canManage && (
                            <button
                                onClick={() => setShowInvite(true)}
                                className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white shadow-sm transition-all hover:bg-slate-800 active:scale-[0.98]"
                            >
                                <Plus className="h-4 w-4" /> Invite member
                            </button>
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

            {meLoaded && !canManage && (
                <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    You have read-only access to the team. Contact an owner or admin to make changes.
                </div>
            )}

            {/* Stats */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Stat label="Total members" value={total} icon={Users} accent="indigo" />
                <Stat
                    label="Active"
                    value={active}
                    icon={UserCheck}
                    accent="emerald"
                    sub={total > 0 ? `${total - active} inactive` : undefined}
                />
                <Stat
                    label="Admins & owners"
                    value={admins + owners}
                    icon={Shield}
                    accent="violet"
                    sub={`${owners} owner${owners === 1 ? "" : "s"} · ${admins} admin${admins === 1 ? "" : "s"}`}
                />
            </div>

            {/* List */}
            <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                    <div>
                        <h2 className="text-sm font-semibold text-slate-900">Members</h2>
                        <p className="mt-0.5 text-xs text-slate-500">
                            Sorted by role, then join date.
                        </p>
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200">
                        {total} member{total === 1 ? "" : "s"}
                    </span>
                </div>

                {loading ? (
                    <TeamSkeleton />
                ) : total === 0 ? (
                    <EmptyState canManage={canManage} onInvite={() => setShowInvite(true)} />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[860px] text-sm">
                            <thead>
                                <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    <th className="px-5 py-3">Member</th>
                                    <th className="px-5 py-3">Role</th>
                                    <th className="px-5 py-3">Status</th>
                                    <th className="px-5 py-3">Joined</th>
                                            {meLoaded && canManage && (
                                                <th className="px-5 py-3 text-right">Actions</th>
                                            )}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {sorted.map((m) => {
                                    const rm = ROLE_META[m.role] || ROLE_META.agent;
                                    const RoleIcon = rm.icon;
                                    const initials = initialsOf(m.name, m.email);
                                    const isYou = m.id === me?.id;
                                    const editable = canEditRow(m);
                                    const deletable = canDeleteRow(m);
                                    const busy = busyId === m.id;

                                    return (
                                        <tr
                                            key={m.id}
                                            className="group transition-colors hover:bg-slate-50/60"
                                        >
                                            <td className="px-5 py-3">
                                                <div className="flex items-center gap-3">
                                                    <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-xs font-semibold text-white shadow-sm">
                                                        {initials}
                                                        {m.is_active && (
                                                            <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-500" />
                                                        )}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-2">
                                                            <p className="truncate font-medium text-slate-900">
                                                                {m.name || "Unnamed"}
                                                            </p>
                                                            {isYou && (
                                                                <span className="rounded-full bg-slate-900 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                                                                    You
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-slate-500">
                                                            <Mail className="h-3 w-3 shrink-0 text-slate-400" />
                                                            {m.email}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-5 py-3">
                                                {editable ? (
                                                    <select
                                                        value={m.role}
                                                        onChange={(e) => changeRole(m, e.target.value)}
                                                        disabled={busy}
                                                        className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-500/10 disabled:opacity-50"
                                                    >
                                                        {isOwner && <option value="owner">Owner</option>}
                                                        <option value="admin">Admin</option>
                                                        <option value="agent">Agent</option>
                                                    </select>
                                                ) : (
                                                    <span
                                                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${rm.pill}`}
                                                    >
                                                        <RoleIcon className="h-3 w-3" />
                                                        {rm.label}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-5 py-3">
                                                {m.is_active ? (
                                                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                                        Active
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
                                                        <XCircle className="h-3.5 w-3.5" />
                                                        Inactive
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-5 py-3">
                                                <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                                                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                                    {formatJoined(m.created_at)}
                                                </span>
                                            </td>
                                            {meLoaded && canManage && (
                                                <td className="px-5 py-3 text-right">
                                                    {busy ? (
                                                        <Loader2 className="ml-auto h-4 w-4 animate-spin text-slate-400" />
                                                    ) : (
                                                        <div className="flex items-center justify-end gap-1">
                                                            {editable && (
                                                                <button
                                                                    onClick={() => toggleActive(m)}
                                                                    title={m.is_active ? "Deactivate" : "Reactivate"}
                                                                    className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                                                                >
                                                                    <Power className="h-4 w-4" />
                                                                </button>
                                                            )}
                                                            {deletable && (
                                                                <button
                                                                    onClick={() => removeMember(m)}
                                                                    title="Delete member"
                                                                    className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                                                                >
                                                                    <Trash2 className="h-4 w-4" />
                                                                </button>
                                                            )}
                                                        </div>
                                                    )}
                                                </td>
                                            )}
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Invite modal */}
            {showInvite && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <div
                        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
                        onClick={closeInvite}
                    />
                    <div className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
                        {tempPassword ? (
                            <>
                                <div className="mb-4 flex items-center gap-3">
                                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 ring-1 ring-emerald-100">
                                        <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                                    </div>
                                    <div>
                                        <h3 className="text-base font-semibold text-slate-900">
                                            Member invited
                                        </h3>
                                        <p className="text-xs text-slate-500">
                                            Share this temporary password securely.
                                        </p>
                                    </div>
                                </div>
                                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                        Temporary password
                                    </p>
                                    <code className="mt-1 block break-all rounded bg-white px-3 py-2 font-mono text-sm text-slate-900">
                                        {tempPassword}
                                    </code>
                                    <p className="mt-2 text-xs text-slate-500">
                                        This will only be shown once. The user should change it on first login.
                                    </p>
                                </div>
                                <div className="mt-5 flex justify-end">
                                    <button
                                        onClick={closeInvite}
                                        className="inline-flex h-10 items-center rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800"
                                    >
                                        Done
                                    </button>
                                </div>
                            </>
                        ) : (
                            <>
                                <div className="mb-5 flex items-center justify-between">
                                    <div>
                                        <h3 className="text-base font-semibold text-slate-900">
                                            Invite member
                                        </h3>
                                        <p className="mt-0.5 text-xs text-slate-500">
                                            They&apos;ll get a temporary password.
                                        </p>
                                    </div>
                                    <button
                                        onClick={closeInvite}
                                        className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                    >
                                        <X className="h-4 w-4" />
                                    </button>
                                </div>

                                <form onSubmit={submitInvite} className="space-y-4">
                                    <div>
                                        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                                            Full name
                                        </label>
                                        <input
                                            value={inviteForm.name}
                                            onChange={(e) =>
                                                setInviteForm({ ...inviteForm, name: e.target.value })
                                            }
                                            placeholder="Jane Doe"
                                            className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3 text-sm outline-none focus:border-indigo-300 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                                        />
                                    </div>
                                    <div>
                                        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                                            Email
                                        </label>
                                        <input
                                            type="email"
                                            required
                                            value={inviteForm.email}
                                            onChange={(e) =>
                                                setInviteForm({ ...inviteForm, email: e.target.value })
                                            }
                                            placeholder="jane@acme.com"
                                            className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3 text-sm outline-none focus:border-indigo-300 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                                        />
                                    </div>
                                    <div>
                                        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                                            Role
                                        </label>
                                        <select
                                            value={inviteForm.role}
                                            onChange={(e) =>
                                                setInviteForm({ ...inviteForm, role: e.target.value })
                                            }
                                            className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3 text-sm outline-none focus:border-indigo-300 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                                        >
                                            <option value="agent">Agent — manage leads</option>
                                            {isOwner && <option value="admin">Admin — manage team + leads</option>}
                                        </select>
                                    </div>

                                    <div className="flex justify-end gap-2 pt-2">
                                        <button
                                            type="button"
                                            onClick={closeInvite}
                                            className="inline-flex h-10 items-center rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-600 hover:bg-slate-50"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="submit"
                                            disabled={inviting}
                                            className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                                        >
                                            {inviting && <Loader2 className="h-4 w-4 animate-spin" />}
                                            Send invite
                                        </button>
                                    </div>
                                </form>
                            </>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

/* ────────────────────────────────────────────────────────────── */
const ACCENTS = {
    indigo: { bg: "bg-indigo-50", icon: "text-indigo-600", ring: "ring-indigo-100" },
    emerald: { bg: "bg-emerald-50", icon: "text-emerald-600", ring: "ring-emerald-100" },
    violet: { bg: "bg-violet-50", icon: "text-violet-600", ring: "ring-violet-100" },
};

function Stat({ label, value, icon: Icon, accent = "indigo", sub }) {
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
            <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900">{value}</p>
            {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
        </div>
    );
}

function EmptyState({ canManage, onInvite }) {
    return (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-indigo-50">
                <Users className="h-6 w-6 text-indigo-500" />
            </div>
            <p className="mt-4 text-base font-semibold text-slate-900">No team members yet</p>
            <p className="mt-1 max-w-sm text-sm text-slate-500">
                Invite people to your workspace to collaborate on leads.
            </p>
            {canManage && (
                <button
                    onClick={onInvite}
                    className="mt-5 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
                >
                    <Plus className="h-4 w-4" /> Invite member
                </button>
            )}
        </div>
    );
}

function TeamSkeleton() {
    return (
        <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
                <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="px-5 py-3">Member</th>
                        <th className="px-5 py-3">Role</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3">Joined</th>
                        <th className="px-5 py-3"></th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {Array.from({ length: 4 }).map((_, i) => (
                        <tr key={i}>
                            <td className="px-5 py-3">
                                <div className="flex items-center gap-3">
                                    <div className="h-10 w-10 animate-pulse rounded-full bg-slate-200" />
                                    <div className="space-y-1.5">
                                        <div className="h-4 w-32 animate-pulse rounded bg-slate-200" />
                                        <div className="h-3 w-40 animate-pulse rounded bg-slate-100" />
                                    </div>
                                </div>
                            </td>
                            <td className="px-5 py-3"><div className="h-6 w-20 animate-pulse rounded-full bg-slate-100" /></td>
                            <td className="px-5 py-3"><div className="h-4 w-16 animate-pulse rounded bg-slate-100" /></td>
                            <td className="px-5 py-3"><div className="h-4 w-24 animate-pulse rounded bg-slate-100" /></td>
                            <td className="px-5 py-3"><div className="h-6 w-12 animate-pulse rounded bg-slate-100" /></td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}