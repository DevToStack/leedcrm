"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import AffiliateSwitch from "@/components/affiliate/AffiliateSwitch";
import { useAffiliateMode } from "@/hooks/useAffiliateMode";
import {
    Building2,
    User as UserIcon,
    Mail,
    Shield,
    Crown,
    Hash,
    Sparkles,
    GitBranch,
    CreditCard,
    ChevronRight,
    Loader2,
    RefreshCw,
    X,
    Calendar,
    KeyRound,
    Eye,
    EyeOff,
    CheckCircle2,
    AlertCircle,
} from "lucide-react";

const ROLE_META = {
    owner: {
        label: "Owner",
        icon: Crown,
        pill: "bg-amber-50 text-amber-700 ring-amber-200",
    },
    admin: {
        label: "Admin",
        icon: Shield,
        pill: "bg-violet-50 text-violet-700 ring-violet-200",
    },
    agent: {
        label: "Agent",
        icon: UserIcon,
        pill: "bg-sky-50 text-sky-700 ring-sky-200",
    },
};

const PLAN_META = {
    free: {
        label: "Free",
        tone: "bg-slate-100 text-slate-700 ring-slate-200",
    },
    pro: {
        label: "Pro",
        tone: "bg-indigo-50 text-indigo-700 ring-indigo-200",
    },
    enterprise: {
        label: "Enterprise",
        tone: "bg-violet-50 text-violet-700 ring-violet-200",
    },
};

function initialsOf(name, email) {
    const source = (name || email || "?").trim();
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
        return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return source.slice(0, 2).toUpperCase();
}

function formatJoinDate(date) {
    if (!date) return "—";
    return new Date(date).toLocaleDateString(undefined, {
        month: "short",
        year: "numeric",
    });
}

/* ────────────────────────────────────────────────────────────── */
export default function SettingsPage() {
    const [me, setMe] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // ── Affiliate mode ──
    // Must be called unconditionally, before any early return.
    // me?.id is undefined until the profile loads; the hook handles that.
    const {
        enabled: affiliateMode,
        ready: affiliateReady,
        toggle: toggleAffiliateMode,
    } = useAffiliateMode(me?.id);

    // null = checking, true/false = resolved
    const [isAffiliate, setIsAffiliate] = useState(null);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const res = await fetch("/api/affiliate/me", {
                    cache: "no-store",
                });
                const json = await res.json();
                if (!cancelled) setIsAffiliate(Boolean(json?.isAffiliate));
            } catch {
                if (!cancelled) setIsAffiliate(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, []);

    // ── Change password modal ──
    const [showPw, setShowPw] = useState(false);
    const [pwForm, setPwForm] = useState({
        current: "",
        next: "",
        confirm: "",
    });
    const [pwError, setPwError] = useState("");
    const [pwSuccess, setPwSuccess] = useState("");
    const [pwSaving, setPwSaving] = useState(false);
    const [showCurrent, setShowCurrent] = useState(false);
    const [showNext, setShowNext] = useState(false);

    const load = useCallback(async () => {
        try {
            setLoading(true);
            setError("");
            const res = await fetch("/api/auth/me", { cache: "no-store" });
            const data = await res.json();
            if (!data.success) throw new Error("Failed to load profile");
            setMe(data.user);
        } catch (e) {
            setError(e.message || "Failed to load profile");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const openPw = () => {
        setPwForm({ current: "", next: "", confirm: "" });
        setPwError("");
        setPwSuccess("");
        setShowCurrent(false);
        setShowNext(false);
        setShowPw(true);
    };

    const closePw = () => {
        if (pwSaving) return;
        setShowPw(false);
    };

    const submitPw = async (e) => {
        e.preventDefault();
        setPwError("");
        setPwSuccess("");

        if (!pwForm.current || !pwForm.next) {
            setPwError("Please fill in all fields.");
            return;
        }
        if (pwForm.next.length < 8) {
            setPwError("New password must be at least 8 characters.");
            return;
        }
        if (pwForm.next !== pwForm.confirm) {
            setPwError("New passwords do not match.");
            return;
        }
        if (pwForm.next === pwForm.current) {
            setPwError("New password must be different from the current one.");
            return;
        }

        setPwSaving(true);
        try {
            const res = await fetch("/api/auth/change-password", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    current_password: pwForm.current,
                    new_password: pwForm.next,
                }),
            });
            const data = await res.json();
            if (!data.success) {
                throw new Error(data.message || "Failed to change password");
            }
            setPwSuccess("Password updated successfully.");
            setPwForm({ current: "", next: "", confirm: "" });
            setTimeout(() => {
                setShowPw(false);
                setPwSuccess("");
            }, 1200);
        } catch (e) {
            setPwError(e.message || "Something went wrong");
        } finally {
            setPwSaving(false);
        }
    };

    if (loading && !me) return <SettingsSkeleton />;

    if (error) {
        return (
            <div className="space-y-6">
                <PageHeader
                    title="Settings"
                    description="Manage your workspace and account."
                />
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

    if (!me) return null;

    const initials = initialsOf(me.name, me.email);
    const role = ROLE_META[me.role] || ROLE_META.agent;
    const RoleIcon = role.icon;
    const plan = PLAN_META[me.tenant_plan] || PLAN_META.free;

    const settingsLinks = [
        {
            href: "/dashboard/settings/pipeline",
            label: "Pipeline stages",
            description: "Add, rename, reorder, or recolor your sales stages.",
            icon: GitBranch,
            accent: "indigo",
        },
        {
            href: "/dashboard/settings/billing",
            label: "Billing & plan",
            description: "View your current plan and subscription history.",
            icon: CreditCard,
            accent: "violet",
        },
        {
            href: "/dashboard/team",
            label: "Team members",
            description: "See who has access to this workspace.",
            icon: UserIcon,
            accent: "emerald",
        },
    ];

    return (
        <div className="space-y-6">
            <PageHeader
                title="Settings"
                description="Manage your workspace and account."
                action={
                    <div className="flex items-center gap-2">
                        {isAffiliate && (
                            <AffiliateSwitch
                                active={affiliateMode}
                                onToggle={toggleAffiliateMode}
                                disabled={!affiliateReady}
                            />
                        )}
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
                    </div>
                }
            />

            {/* ── Profile header card ───────────────────────────── */}
            <section className="relative overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                {/* Subtle cover */}
                <div className="relative h-28 bg-gradient-to-br from-slate-100 via-slate-50 to-white">
                    <div className="absolute inset-0 opacity-[0.4] [background-image:linear-gradient(to_right,rgba(15,23,42,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.06)_1px,transparent_1px)] [background-size:32px_32px] [mask-image:radial-gradient(ellipse_at_top_left,black_30%,transparent_75%)]" />
                    <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-gradient-to-br from-indigo-200/40 via-violet-200/30 to-fuchsia-200/20 blur-3xl" />
                </div>

                {/* Profile body */}
                <div className="relative px-6 pb-6">
                    <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                        <div className="flex items-start gap-4">
                            <div className="-mt-10 flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-2xl font-bold text-white shadow-lg shadow-indigo-500/30 ring-4 ring-white">
                                {initials}
                            </div>
                            <div className="min-w-0 pt-1">
                                <h2 className="truncate text-xl font-semibold tracking-tight text-slate-900">
                                    {me.name || "Unnamed"}
                                </h2>
                                <p className="mt-0.5 truncate text-sm text-slate-500">
                                    {me.email}
                                </p>

                                <div className="mt-3 flex flex-wrap items-center gap-2">
                                    <span
                                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${role.pill}`}
                                    >
                                        <RoleIcon className="h-3 w-3" />
                                        {role.label}
                                    </span>
                                    {me.tenant_plan && (
                                        <span
                                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${plan.tone}`}
                                        >
                                            <Sparkles className="h-3 w-3" />
                                            {plan.label}
                                        </span>
                                    )}
                                    {me.created_at && (
                                        <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                                            <Calendar className="h-3 w-3 text-slate-400" />
                                            Joined {formatJoinDate(me.created_at)}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Workspace chip */}
                        <div className="flex flex-col items-start gap-2 self-start sm:items-end">
                            <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5">
                                <Building2 className="h-3.5 w-3.5 text-slate-500" />
                                <span className="text-xs font-medium text-slate-700">
                                    {me.tenant_name || "Workspace"}
                                </span>
                            </div>
                            {me.tenant_slug && (
                                <code className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-500">
                                    /{me.tenant_slug}
                                </code>
                            )}
                        </div>
                    </div>
                </div>

                {/* Stats strip */}
                <div className="grid grid-cols-3 divide-x divide-slate-100 border-t border-slate-100">
                    <StatBlock
                        label="Role"
                        value={role.label}
                        icon={RoleIcon}
                        tone={role.pill}
                    />
                    <StatBlock
                        label="Plan"
                        value={plan.label}
                        icon={Sparkles}
                        tone={plan.tone}
                    />
                    <StatBlock
                        label="Workspace"
                        value={me.tenant_name || "—"}
                        icon={Building2}
                        tone="bg-slate-100 text-slate-700 ring-slate-200"
                    />
                </div>
            </section>

            {/* Two-column: Account + Business */}
            <div className="grid gap-6 lg:grid-cols-2">
                {/* My Account */}
                <section className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                    <div className="mb-5 flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 ring-1 ring-indigo-100">
                            <UserIcon className="h-4 w-4 text-indigo-600" />
                        </div>
                        <div>
                            <h3 className="text-sm font-semibold text-slate-900">
                                My account
                            </h3>
                            <p className="text-xs text-slate-500">
                                Your personal details
                            </p>
                        </div>
                    </div>

                    <dl className="space-y-4">
                        <Field
                            label="Full name"
                            value={me.name || "—"}
                            icon={UserIcon}
                        />
                        <Field label="Email" value={me.email} icon={Mail} />
                        <Field
                            label="Role"
                            value={
                                <span
                                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${role.pill}`}
                                >
                                    <RoleIcon className="h-3 w-3" />
                                    {role.label}
                                </span>
                            }
                            icon={Shield}
                        />
                    </dl>

                    {/* Change password */}
                    <div className="mt-5 border-t border-slate-100 pt-4">
                        <button
                            type="button"
                            onClick={openPw}
                            className="group flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left transition-colors hover:border-slate-300 hover:bg-slate-50"
                        >
                            <span className="flex items-center gap-2.5">
                                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 ring-1 ring-amber-100">
                                    <KeyRound className="h-3.5 w-3.5 text-amber-600" />
                                </span>
                                <span>
                                    <span className="block text-xs font-semibold text-slate-900">
                                        Change password
                                    </span>
                                    <span className="block text-[11px] text-slate-500">
                                        Update your account password
                                    </span>
                                </span>
                            </span>
                            <ChevronRight className="h-4 w-4 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-500" />
                        </button>
                    </div>
                </section>

                {/* Business Profile */}
                <section className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                    <div className="mb-5 flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 ring-1 ring-violet-100">
                            <Building2 className="h-4 w-4 text-violet-600" />
                        </div>
                        <div>
                            <h3 className="text-sm font-semibold text-slate-900">
                                Business profile
                            </h3>
                            <p className="text-xs text-slate-500">
                                Workspace details
                            </p>
                        </div>
                    </div>

                    <dl className="space-y-4">
                        <Field
                            label="Business name"
                            value={me.tenant_name || "—"}
                            icon={Building2}
                        />
                        <Field
                            label="Workspace slug"
                            value={
                                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-700">
                                    {me.tenant_slug || "—"}
                                </code>
                            }
                            icon={Hash}
                        />
                        <Field
                            label="Current plan"
                            value={
                                <span
                                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${plan.tone}`}
                                >
                                    <Sparkles className="h-3 w-3" />
                                    {plan.label}
                                </span>
                            }
                            icon={CreditCard}
                        />
                    </dl>
                </section>
            </div>

            {/* Settings navigation */}
            <section className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                <div className="mb-4">
                    <h3 className="text-sm font-semibold text-slate-900">Manage</h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                        Jump to a settings section.
                    </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {settingsLinks.map((item) => {
                        const ItemIcon = item.icon;
                        const accents = {
                            indigo: "bg-indigo-50 text-indigo-600 ring-indigo-100",
                            violet: "bg-violet-50 text-violet-600 ring-violet-100",
                            emerald: "bg-emerald-50 text-emerald-600 ring-emerald-100",
                        };
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                className="group flex items-start gap-3 rounded-xl border border-slate-200/70 bg-white p-4 transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_8px_20px_-12px_rgba(15,23,42,0.25)]"
                            >
                                <div
                                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ${accents[item.accent]}`}
                                >
                                    <ItemIcon className="h-5 w-5" strokeWidth={1.8} />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm font-semibold text-slate-900 group-hover:text-indigo-600">
                                        {item.label}
                                    </p>
                                    <p className="mt-0.5 text-xs text-slate-500">
                                        {item.description}
                                    </p>
                                </div>
                                <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-500" />
                            </Link>
                        );
                    })}
                </div>
            </section>

            <p className="text-center text-xs text-slate-400">
                Need to change something you can&apos;t see here? Contact your
                workspace owner.
            </p>

            {/* ── Change password modal ─────────────────────── */}
            {showPw && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4"
                    role="dialog"
                    aria-modal="true"
                >
                    <div
                        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
                        onClick={closePw}
                    />
                    <div className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl">
                        <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
                            <div className="flex items-center gap-2.5">
                                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 ring-1 ring-amber-100">
                                    <KeyRound className="h-4 w-4 text-amber-600" />
                                </span>
                                <div>
                                    <h3 className="text-sm font-semibold text-slate-900">
                                        Change password
                                    </h3>
                                    <p className="text-xs text-slate-500">
                                        Enter your current password and choose a
                                        new one.
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={closePw}
                                disabled={pwSaving}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
                                aria-label="Close"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={submitPw} className="space-y-4 px-5 py-4">
                            {pwError && (
                                <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                                    {pwError}
                                </div>
                            )}
                            {pwSuccess && (
                                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                    {pwSuccess}
                                </div>
                            )}

                            <PwField
                                label="Current password"
                                value={pwForm.current}
                                onChange={(v) =>
                                    setPwForm({ ...pwForm, current: v })
                                }
                                show={showCurrent}
                                onToggle={() => setShowCurrent((v) => !v)}
                                autoComplete="current-password"
                            />

                            <PwField
                                label="New password"
                                value={pwForm.next}
                                onChange={(v) =>
                                    setPwForm({ ...pwForm, next: v })
                                }
                                show={showNext}
                                onToggle={() => setShowNext((v) => !v)}
                                autoComplete="new-password"
                                hint="At least 8 characters"
                            />

                            <PwField
                                label="Confirm new password"
                                value={pwForm.confirm}
                                onChange={(v) =>
                                    setPwForm({ ...pwForm, confirm: v })
                                }
                                show={showNext}
                                onToggle={() => setShowNext((v) => !v)}
                                autoComplete="new-password"
                            />

                            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                                <button
                                    type="button"
                                    onClick={closePw}
                                    disabled={pwSaving}
                                    className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={pwSaving}
                                    className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white shadow-sm transition-all hover:bg-slate-800 active:scale-[0.98] disabled:opacity-50"
                                >
                                    {pwSaving && (
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                    )}
                                    Update password
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

/* ──────────────────────────────────────────────────────────────
   Field + StatBlock + PwField + Skeleton
   ────────────────────────────────────────────────────────────── */
function Field({ label, value, icon: Icon }) {
    return (
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3 last:border-0 last:pb-0">
            <dt className="flex items-center gap-2 text-xs font-medium text-slate-500">
                {Icon && <Icon className="h-3.5 w-3.5 text-slate-400" />}
                {label}
            </dt>
            <dd className="text-right text-sm font-medium text-slate-900">
                {value}
            </dd>
        </div>
    );
}

function StatBlock({ label, value, icon: Icon, tone }) {
    return (
        <div className="px-5 py-4">
            <div className="flex items-center gap-2">
                <div
                    className={`flex h-7 w-7 items-center justify-center rounded-lg ring-1 ring-inset ${tone}`}
                >
                    <Icon className="h-3.5 w-3.5" />
                </div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    {label}
                </p>
            </div>
            <p className="mt-2 truncate text-sm font-semibold text-slate-900">
                {value}
            </p>
        </div>
    );
}

function PwField({
    label,
    value,
    onChange,
    show,
    onToggle,
    autoComplete,
    hint,
}) {
    return (
        <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {label}
            </label>
            <div className="relative">
                <input
                    type={show ? "text" : "password"}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    autoComplete={autoComplete}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50/60 pl-3 pr-10 text-sm text-slate-700 placeholder:text-slate-400 outline-none transition-all focus:border-indigo-300 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                />
                <button
                    type="button"
                    onClick={onToggle}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    aria-label={show ? "Hide password" : "Show password"}
                >
                    {show ? (
                        <EyeOff className="h-4 w-4" />
                    ) : (
                        <Eye className="h-4 w-4" />
                    )}
                </button>
            </div>
            {hint && (
                <p className="mt-1 text-[11px] text-slate-400">{hint}</p>
            )}
        </div>
    );
}

function SettingsSkeleton() {
    return (
        <div className="space-y-6">
            <div className="space-y-2">
                <div className="h-8 w-40 animate-pulse rounded-lg bg-slate-200" />
                <div className="h-4 w-72 animate-pulse rounded bg-slate-100" />
            </div>
            <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white">
                <div className="h-28 animate-pulse bg-slate-100" />
                <div className="flex items-start gap-4 px-6 pb-6">
                    <div className="-mt-10 h-20 w-20 animate-pulse rounded-2xl bg-slate-200 ring-4 ring-white" />
                    <div className="flex-1 space-y-2 pt-1">
                        <div className="h-5 w-40 animate-pulse rounded bg-slate-200" />
                        <div className="h-4 w-56 animate-pulse rounded bg-slate-100" />
                        <div className="flex gap-2 pt-1">
                            <div className="h-5 w-20 animate-pulse rounded-full bg-slate-100" />
                            <div className="h-5 w-16 animate-pulse rounded-full bg-slate-100" />
                        </div>
                    </div>
                </div>
                <div className="grid grid-cols-3 divide-x divide-slate-100 border-t border-slate-100">
                    {[1, 2, 3].map((i) => (
                        <div key={i} className="px-5 py-4">
                            <div className="h-7 w-7 animate-pulse rounded-lg bg-slate-100" />
                            <div className="mt-2 h-4 w-24 animate-pulse rounded bg-slate-200" />
                        </div>
                    ))}
                </div>
            </div>
            <div className="grid gap-6 lg:grid-cols-2">
                <div className="h-64 animate-pulse rounded-2xl border border-slate-200/70 bg-white" />
                <div className="h-64 animate-pulse rounded-2xl border border-slate-200/70 bg-white" />
            </div>
            <div className="h-48 animate-pulse rounded-2xl border border-slate-200/70 bg-white" />
        </div>
    );
}