// app/admin/users/[id]/page.jsx
"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
    ArrowLeft,
    Mail,
    Building2,
    Shield,
    Calendar,
    Target,
    CheckSquare,
    Activity,
    Handshake,
    Trash2,
    Save,
    UserX,
    UserCheck,
    Loader2,
} from "lucide-react";
import { adminMutate } from "@/lib/use-admin-api";

function timeAgo(date) {
    if (!date) return "—";
    const diff = (Date.now() - new Date(date).getTime()) / 1000;
    if (diff < 60) return "just now";
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    if (diff < 2592000) return `${Math.floor(diff / 86400)}d ago`;
    return new Date(date).toLocaleDateString();
}

function fmtDate(date) {
    if (!date) return "—";
    return new Date(date).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
    });
}

const ROLE_STYLES = {
    owner: "bg-purple-500/15 text-purple-400 border-purple-500/20",
    admin: "bg-blue-500/15 text-blue-400 border-blue-500/20",
    agent: "bg-emerald-500/15 text-emerald-400 border-emerald-500/20",
    affiliate: "bg-amber-500/15 text-amber-400 border-amber-500/20",
};

const STATUS_STYLES = {
    new: "bg-blue-500/15 text-blue-400 border-blue-500/20",
    won: "bg-emerald-500/15 text-emerald-400 border-emerald-500/20",
    lost: "bg-red-500/15 text-red-400 border-red-500/20",
    pending: "bg-amber-500/15 text-amber-400 border-amber-500/20",
    completed: "bg-emerald-500/15 text-emerald-400 border-emerald-500/20",
};

function Pill({ children, kind = "role", value }) {
    const map = kind === "role" ? ROLE_STYLES : STATUS_STYLES;
    const cls =
        map[value] ?? "bg-white/[0.06] text-neutral-400 border-white/[0.1]";
    return (
        <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${cls}`}
        >
            {children}
        </span>
    );
}

export default function UserDetailPage() {
    const params = useParams();
    const router = useRouter();
    const id = params.id;

    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [saving, setSaving] = useState(false);
    const [toast, setToast] = useState(null);

    // Editable fields
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [role, setRole] = useState("");

    async function load() {
        setLoading(true);
        setError(null);
        try {
            const res = await fetch(`/api/admin/users/${id}`);
            const json = await res.json();
            if (!json.success) throw new Error(json.error || "Failed to load");
            setData(json.data);
            setName(json.data.user.name || "");
            setEmail(json.data.user.email || "");
            setRole(json.data.user.role || "");
        } catch (e) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id]);

    function showToast(msg, type = "success") {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 2500);
    }

    async function save() {
        setSaving(true);
        try {
            const patch = {};
            if (name !== data.user.name) patch.name = name;
            if (email !== data.user.email) patch.email = email;
            if (role !== data.user.role) patch.role = role;
            if (Object.keys(patch).length === 0) {
                showToast("Nothing to save", "info");
                return;
            }
            await adminMutate(`/api/admin/users/${id}`, "PATCH", patch);
            showToast("Changes saved");
            await load();
        } catch (e) {
            showToast(e.message, "error");
        } finally {
            setSaving(false);
        }
    }

    async function toggleActive() {
        const next = !data.user.is_active;
        try {
            await adminMutate(`/api/admin/users/${id}`, "PATCH", {
                is_active: next,
            });
            showToast(next ? "User activated" : "User deactivated");
            await load();
        } catch (e) {
            showToast(e.message, "error");
        }
    }

    async function remove() {
        if (
            !confirm(
                `Delete ${data.user.name}? This cannot be undone.`
            )
        )
            return;
        try {
            await adminMutate(`/api/admin/users/${id}`, "DELETE");
            router.push("/admin/users");
        } catch (e) {
            showToast(e.message, "error");
        }
    }

    if (loading) {
        return (
            <div className="space-y-6">
                <div className="h-6 w-40 bg-white/[0.06] rounded animate-pulse" />
                <div className="bg-[#0a0a0a] border border-white/[0.08] rounded-lg p-6">
                    <div className="h-12 w-12 rounded-full bg-white/[0.06] animate-pulse mb-4" />
                    <div className="h-5 w-48 bg-white/[0.06] rounded animate-pulse mb-2" />
                    <div className="h-4 w-64 bg-white/[0.06] rounded animate-pulse" />
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="space-y-4">
                <Link
                    href="/admin/users"
                    className="inline-flex items-center gap-2 text-sm text-neutral-400 hover:text-white"
                >
                    <ArrowLeft className="h-4 w-4" /> Back to users
                </Link>
                <div className="bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg p-4 text-sm">
                    {error}
                </div>
            </div>
        );
    }

    const { user, tenant, affiliate, leads, tasks, activity, counts, permissions } = data;

    const dirty =
        name !== user.name || email !== user.email || role !== user.role;

    return (
        <div className="space-y-6">
            {/* Breadcrumb */}
            <div className="flex items-center justify-between">
                <Link
                    href="/admin/users"
                    className="inline-flex items-center gap-2 text-sm text-neutral-400 hover:text-white transition-colors"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Back to users
                </Link>
                <div className="flex items-center gap-2">
                    {permissions.canDeactivate && (
                        <button
                            onClick={toggleActive}
                            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm border transition-colors ${user.is_active
                                    ? "border-red-500/30 text-red-400 hover:bg-red-500/10"
                                    : "border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10"
                                }`}
                        >
                            {user.is_active ? (
                                <>
                                    <UserX className="h-4 w-4" /> Deactivate
                                </>
                            ) : (
                                <>
                                    <UserCheck className="h-4 w-4" /> Activate
                                </>
                            )}
                        </button>
                    )}
                    {permissions.canDelete && (
                        <button
                            onClick={remove}
                            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm border border-white/10 text-neutral-400 hover:text-red-400 hover:border-red-500/30 transition-colors"
                        >
                            <Trash2 className="h-4 w-4" /> Delete
                        </button>
                    )}
                </div>
            </div>

            {/* Profile header */}
            <div className="bg-[#0a0a0a] rounded-lg border border-white/[0.08] p-6">
                <div className="flex items-start gap-4">
                    <div className="h-14 w-14 rounded-full bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-lg font-semibold text-neutral-300 shrink-0">
                        {(user.name || "?")
                            .split(" ")
                            .map((s) => s[0])
                            .slice(0, 2)
                            .join("")
                            .toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 flex-wrap">
                            <h1 className="text-xl font-semibold tracking-tight text-white truncate">
                                {user.name}
                            </h1>
                            <Pill kind="role" value={user.role}>
                                {user.role}
                            </Pill>
                            <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${user.is_active
                                        ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/20"
                                        : "bg-red-500/15 text-red-400 border-red-500/20"
                                    }`}
                            >
                                {user.is_active ? "Active" : "Inactive"}
                            </span>
                        </div>
                        <div className="flex items-center gap-4 mt-2 text-sm text-neutral-400 flex-wrap">
                            <span className="inline-flex items-center gap-1.5">
                                <Mail className="h-3.5 w-3.5" />
                                {user.email}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <Building2 className="h-3.5 w-3.5" />
                                {tenant?.name ?? "—"}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <Calendar className="h-3.5 w-3.5" />
                                Joined {fmtDate(user.created_at)}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Stats row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-[#0a0a0a] rounded-lg border border-white/[0.08] p-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-[11px] uppercase tracking-wider text-neutral-500">
                                Leads
                            </p>
                            <p className="text-2xl font-semibold text-white mt-1">
                                {counts.leads_count}
                            </p>
                        </div>
                        <Target className="h-5 w-5 text-neutral-500" />
                    </div>
                </div>
                <div className="bg-[#0a0a0a] rounded-lg border border-white/[0.08] p-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-[11px] uppercase tracking-wider text-neutral-500">
                                Tasks
                            </p>
                            <p className="text-2xl font-semibold text-white mt-1">
                                {counts.tasks_count}
                            </p>
                        </div>
                        <CheckSquare className="h-5 w-5 text-neutral-500" />
                    </div>
                </div>
                <div className="bg-[#0a0a0a] rounded-lg border border-white/[0.08] p-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-[11px] uppercase tracking-wider text-neutral-500">
                                Activity
                            </p>
                            <p className="text-2xl font-semibold text-white mt-1">
                                {counts.activity_count}
                            </p>
                        </div>
                        <Activity className="h-5 w-5 text-neutral-500" />
                    </div>
                </div>
            </div>

            {/* Two-column: edit form + tenant/affiliate */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Edit form */}
                <div className="lg:col-span-2 bg-[#0a0a0a] rounded-lg border border-white/[0.08]">
                    <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
                        <h2 className="text-sm font-medium text-white">
                            Edit details
                        </h2>
                        {dirty && (
                            <span className="text-[11px] text-amber-400">
                                Unsaved changes
                            </span>
                        )}
                    </div>
                    <div className="p-5 space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-[11px] uppercase tracking-wider text-neutral-500 mb-1.5">
                                    Name
                                </label>
                                <input
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    className="admin-input w-full"
                                />
                            </div>
                            <div>
                                <label className="block text-[11px] uppercase tracking-wider text-neutral-500 mb-1.5">
                                    Email
                                </label>
                                <input
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="admin-input w-full"
                                    type="email"
                                />
                            </div>
                        </div>
                        <div>
                            <label className="block text-[11px] uppercase tracking-wider text-neutral-500 mb-1.5">
                                <Shield className="inline h-3 w-3 mr-1" />
                                Role
                            </label>
                            <select
                                value={role}
                                onChange={(e) => setRole(e.target.value)}
                                disabled={!permissions.canChangeRole}
                                className="admin-select w-full disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <option value="owner">owner</option>
                                <option value="admin">admin</option>
                                <option value="agent">agent</option>
                                <option value="affiliate">affiliate</option>
                            </select>
                            {!permissions.canChangeRole && (
                                <p className="text-[11px] text-neutral-500 mt-1.5">
                                    You don't have permission to change this user's role.
                                </p>
                            )}
                        </div>
                        <div className="flex items-center justify-end gap-2 pt-2">
                            <button
                                onClick={() => {
                                    setName(user.name);
                                    setEmail(user.email);
                                    setRole(user.role);
                                }}
                                disabled={!dirty || saving}
                                className="px-3 py-1.5 rounded-md text-sm border border-white/10 text-neutral-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                            >
                                Reset
                            </button>
                            <button
                                onClick={save}
                                disabled={!dirty || saving}
                                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm bg-white text-black font-medium hover:bg-neutral-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                            >
                                {saving ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                    <Save className="h-4 w-4" />
                                )}
                                Save changes
                            </button>
                        </div>
                    </div>
                </div>

                {/* Sidebar context */}
                <div className="space-y-4">
                    {/* Tenant */}
                    <div className="bg-[#0a0a0a] rounded-lg border border-white/[0.08] p-5">
                        <h2 className="text-sm font-medium text-white mb-3">
                            Tenant
                        </h2>
                        {tenant ? (
                            <div className="space-y-2">
                                <Link
                                    href={`/admin/tenants?q=${encodeURIComponent(
                                        tenant.name
                                    )}`}
                                    className="block text-sm text-neutral-200 hover:text-white transition-colors"
                                >
                                    {tenant.name}
                                </Link>
                                <p className="text-xs text-neutral-500">
                                    {tenant.slug}
                                </p>
                                <div className="flex items-center gap-2 pt-1">
                                    <span className="text-[11px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/[0.06] text-neutral-300 border border-white/[0.08]">
                                        {tenant.plan}
                                    </span>
                                    {tenant.industry && (
                                        <span className="text-[11px] text-neutral-500">
                                            {tenant.industry}
                                        </span>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <p className="text-xs text-neutral-500">
                                No tenant assigned
                            </p>
                        )}
                    </div>

                    {/* Affiliate */}
                    {affiliate && (
                        <div className="bg-[#0a0a0a] rounded-lg border border-white/[0.08] p-5">
                            <div className="flex items-center gap-2 mb-3">
                                <Handshake className="h-4 w-4 text-neutral-400" />
                                <h2 className="text-sm font-medium text-white">
                                    Affiliate
                                </h2>
                            </div>
                            <div className="space-y-2 text-sm">
                                <div className="flex justify-between">
                                    <span className="text-neutral-500">Code</span>
                                    <span className="text-neutral-200 font-mono text-xs">
                                        {affiliate.referral_code}
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-neutral-500">Rate</span>
                                    <span className="text-neutral-200">
                                        {affiliate.commission_rate}%
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-neutral-500">Referrals</span>
                                    <span className="text-neutral-200">
                                        {affiliate.total_referrals}
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-neutral-500">Earned</span>
                                    <span className="text-neutral-200">
                                        $
                                        {Number(
                                            affiliate.total_earned
                                        ).toLocaleString()}
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-neutral-500">Paid</span>
                                    <span className="text-neutral-200">
                                        $
                                        {Number(
                                            affiliate.total_paid
                                        ).toLocaleString()}
                                    </span>
                                </div>
                            </div>
                            <Link
                                href={`/admin/affiliates?q=${encodeURIComponent(
                                    affiliate.referral_code
                                )}`}
                                className="inline-block mt-3 text-xs text-neutral-400 hover:text-white transition-colors"
                            >
                                View in affiliates →
                            </Link>
                        </div>
                    )}
                </div>
            </div>

            {/* Leads + Tasks + Activity */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Assigned leads */}
                <div className="bg-[#0a0a0a] rounded-lg border border-white/[0.08]">
                    <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
                        <h2 className="text-sm font-medium text-white">
                            Assigned leads
                        </h2>
                        <span className="text-xs text-neutral-500">
                            {counts.leads_count} total
                        </span>
                    </div>
                    <div className="divide-y divide-white/[0.05]">
                        {leads.length === 0 ? (
                            <p className="px-5 py-8 text-center text-xs text-neutral-500">
                                No leads assigned
                            </p>
                        ) : (
                            leads.map((l) => (
                                <Link
                                    key={l.id}
                                    href={`/admin/leads?q=${encodeURIComponent(
                                        [l.first_name, l.last_name]
                                            .filter(Boolean)
                                            .join(" ") || l.email
                                    )}`}
                                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.02] transition-colors"
                                >
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm text-neutral-200 truncate">
                                            {[l.first_name, l.last_name]
                                                .filter(Boolean)
                                                .join(" ") || l.email}
                                        </p>
                                        <p className="text-[11px] text-neutral-500 truncate">
                                            {l.company || l.email}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-3 shrink-0">
                                        <Pill kind="status" value={l.status}>
                                            {l.status}
                                        </Pill>
                                        <span className="text-xs text-neutral-300 w-16 text-right">
                                            ${Number(l.value).toLocaleString()}
                                        </span>
                                    </div>
                                </Link>
                            ))
                        )}
                    </div>
                </div>

                {/* Tasks */}
                <div className="bg-[#0a0a0a] rounded-lg border border-white/[0.08]">
                    <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
                        <h2 className="text-sm font-medium text-white">
                            Assigned tasks
                        </h2>
                        <span className="text-xs text-neutral-500">
                            {counts.tasks_count} total
                        </span>
                    </div>
                    <div className="divide-y divide-white/[0.05]">
                        {tasks.length === 0 ? (
                            <p className="px-5 py-8 text-center text-xs text-neutral-500">
                                No tasks assigned
                            </p>
                        ) : (
                            tasks.map((t) => (
                                <div
                                    key={t.id}
                                    className="px-5 py-3 flex items-center justify-between gap-3"
                                >
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm text-neutral-200 truncate">
                                            {t.title}
                                        </p>
                                        <p className="text-[11px] text-neutral-500">
                                            Due {fmtDate(t.due_date)}
                                        </p>
                                    </div>
                                    <Pill kind="status" value={t.status}>
                                        {t.status}
                                    </Pill>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>

            {/* Activity feed */}
            <div className="bg-[#0a0a0a] rounded-lg border border-white/[0.08]">
                <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
                    <h2 className="text-sm font-medium text-white">
                        Recent activity
                    </h2>
                    <span className="text-xs text-neutral-500">
                        {counts.activity_count} total
                    </span>
                </div>
                <div className="divide-y divide-white/[0.05]">
                    {activity.length === 0 ? (
                        <p className="px-5 py-8 text-center text-xs text-neutral-500">
                            No activity recorded
                        </p>
                    ) : (
                        activity.map((a) => (
                            <div
                                key={a.id}
                                className="px-5 py-3 flex items-start gap-3"
                            >
                                <div className="h-6 w-6 rounded-full bg-white/[0.06] flex items-center justify-center shrink-0 mt-0.5">
                                    <Activity className="h-3 w-3 text-neutral-400" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm text-neutral-200">
                                        <span className="text-neutral-400 capitalize">
                                            {a.type}
                                        </span>{" "}
                                        {a.lead_id && (
                                            <>
                                                on lead{" "}
                                                <Link
                                                    href={`/admin/leads?q=${encodeURIComponent(
                                                        [a.first_name, a.last_name]
                                                            .filter(Boolean)
                                                            .join(" ")
                                                    )}`}
                                                    className="text-white hover:underline"
                                                >
                                                    {[a.first_name, a.last_name]
                                                        .filter(Boolean)
                                                        .join(" ") || `#${a.lead_id}`}
                                                </Link>
                                            </>
                                        )}
                                    </p>
                                    <p className="text-xs text-neutral-500 mt-0.5 line-clamp-2">
                                        {a.content}
                                    </p>
                                </div>
                                <span className="text-[11px] text-neutral-500 shrink-0">
                                    {timeAgo(a.created_at)}
                                </span>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* Toast */}
            {toast && (
                <div
                    className={`fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-lg text-sm border shadow-lg ${toast.type === "error"
                            ? "bg-red-500/10 border-red-500/30 text-red-400"
                            : toast.type === "info"
                                ? "bg-white/[0.06] border-white/10 text-neutral-300"
                                : "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                        }`}
                >
                    {toast.msg}
                </div>
            )}
        </div>
    );
}