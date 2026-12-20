"use client";

import { useState, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import {
    ArrowLeft,
    User,
    Mail,
    Phone,
    Building2,
    Briefcase,
    Globe,
    DollarSign,
    FileText,
    Plus,
    Loader2,
    X,
    AlertCircle,
    Check,
    GitBranch,
    UserCircle2,
    ChevronDown,
} from "lucide-react";

const PRIORITIES = [
    { key: "low", label: "Low", dot: "bg-slate-400", tone: "text-slate-600" },
    { key: "medium", label: "Medium", dot: "bg-amber-500", tone: "text-amber-700" },
    { key: "high", label: "High", dot: "bg-rose-500", tone: "text-rose-700" },
];

const SOURCES = [
    "Website",
    "Referral",
    "LinkedIn",
    "Facebook",
    "Email campaign",
    "Cold call",
    "Event",
    "Other",
];

const EMPTY_FORM = {
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    company: "",
    job_title: "",
    source: "",
    priority: "medium",
    value: "",
    notes: "",
    pipeline_id: "",
    assigned_to: "",
};

/* ────────────────────────────────────────────────────────────── */
export default function NewLeadPage() {
    const router = useRouter();

    const [form, setForm] = useState({ ...EMPTY_FORM });
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);

    // Track touched fields — show errors only after the user interacts
    const [touched, setTouched] = useState({});

    // ── Pipelines ──
    const [pipelines, setPipelines] = useState([]);
    const [loadingPipelines, setLoadingPipelines] = useState(true);

    // ── Assignable users ──
    const [users, setUsers] = useState([]);
    const [canAssign, setCanAssign] = useState(false);
    const [loadingUsers, setLoadingUsers] = useState(true);

    const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
    const markTouched = (k) => () => setTouched((t) => ({ ...t, [k]: true }));

    // Reset on mount — defends against Next.js / bfcache state reuse
    useEffect(() => {
        setForm({ ...EMPTY_FORM });
        setTouched({});
        setError("");
        setSaving(false);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Load pipelines
    useEffect(() => {
        (async () => {
            try {
                const res = await fetch("/api/pipelines");
                const data = await res.json();
                const list = data.pipelines || data || [];
                setPipelines(list);
                if (list.length > 0) {
                    setForm((f) => ({ ...f, pipeline_id: String(list[0].id) }));
                }
            } catch {
                // ignore
            } finally {
                setLoadingPipelines(false);
            }
        })();
    }, []);

    // Load assignable users
    useEffect(() => {
        (async () => {
            try {
                const res = await fetch("/api/users/assignable");
                if (!res.ok) return;
                const data = await res.json();
                setUsers(data.users || []);
                setCanAssign(Boolean(data.canAssign));
            } catch {
                // ignore
            } finally {
                setLoadingUsers(false);
            }
        })();
    }, []);

    /* ── Per-field validation: only first_name is required ── */
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const fieldErrors = useMemo(() => {
        const errs = {};
        if (!form.first_name.trim()) {
            errs.first_name = "First name is required.";
        }
        // email is optional — only validate format if the user typed something
        if (form.email.trim() && !emailRegex.test(form.email.trim())) {
            errs.email = "Enter a valid email address, or leave it blank.";
        }
        return errs;
    }, [form.first_name, form.email]);

    /* ── Form validity (disables submit until first_name is filled) ── */
    const canSubmit = useMemo(() => {
        return (
            form.first_name.trim().length > 0 &&
            Boolean(form.pipeline_id) &&
            // if email is typed, it must be valid
            (!form.email.trim() || emailRegex.test(form.email.trim()))
        );
    }, [form.first_name, form.email, form.pipeline_id]);

    async function submit(e) {
        e.preventDefault();
        setError("");

        // Mark required field(s) touched so errors show
        setTouched((t) => ({ ...t, first_name: true }));

        if (Object.keys(fieldErrors).length > 0) {
            setError("Please fix the highlighted fields below.");
            return;
        }
        if (!form.pipeline_id) {
            setError("Please select a pipeline.");
            return;
        }

        setSaving(true);
        try {
            const res = await fetch("/api/leads", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    ...form,
                    value: Number(form.value) || 0,
                    pipeline_id: Number(form.pipeline_id),
                    assigned_to: form.assigned_to || null,
                }),
            });
            const data = await res.json();
            if (!data.success) {
                throw new Error(data.message || "Failed to create lead");
            }
            // Clear form after success — defends against state reuse
            setForm({ ...EMPTY_FORM });
            setTouched({});
            router.push(`/dashboard/leads/${data.id}`);
        } catch (e) {
            setError(e.message || "Something went wrong");
        } finally {
            setSaving(false);
        }
    }

    const fullName =
        [form.first_name, form.last_name].filter(Boolean).join(" ") || "New lead";
    const initials =
        `${form.first_name?.[0] || ""}${form.last_name?.[0] || ""}`.toUpperCase() ||
        "?";
    const prioMeta = PRIORITIES.find((p) => p.key === form.priority) || PRIORITIES[1];

    return (
        <div className="space-y-6">
            <div>
                <Link
                    href="/dashboard/leads"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
                >
                    <ArrowLeft className="h-4 w-4" /> Back to leads
                </Link>
            </div>

            <PageHeader
                title="New lead"
                description="Add a new prospect to your pipeline."
            />

            {error && (
                <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    <span className="flex items-center gap-2">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        {error}
                    </span>
                    <button
                        onClick={() => setError("")}
                        className="rounded p-1 hover:bg-rose-100"
                        type="button"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>
            )}

            <form onSubmit={submit} autoComplete="off">
                <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
                    {/* ── Left: form ── */}
                    <div className="space-y-6">
                        <Section
                            title="Contact information"
                            description="How to reach this person."
                            icon={User}
                            accent="indigo"
                        >
                            <div className="grid gap-4 sm:grid-cols-2">
                                <Field
                                    label="First name"
                                    value={form.first_name}
                                    onChange={set("first_name")}
                                    onBlur={markTouched("first_name")}
                                    placeholder="Jane"
                                    required
                                    error={touched.first_name ? fieldErrors.first_name : undefined}
                                />
                                <Field
                                    label="Last name"
                                    value={form.last_name}
                                    onChange={set("last_name")}
                                    placeholder="Doe"
                                />
                                <Field
                                    label="Email"
                                    type="email"
                                    icon={Mail}
                                    value={form.email}
                                    onChange={set("email")}
                                    onBlur={markTouched("email")}
                                    placeholder="jane@acme.com (optional)"
                                    error={touched.email ? fieldErrors.email : undefined}
                                    autoComplete="new-password"
                                />
                                <Field
                                    label="Phone"
                                    type="tel"
                                    icon={Phone}
                                    value={form.phone}
                                    onChange={set("phone")}
                                    placeholder="+1 (555) 000-0000 (optional)"
                                    autoComplete="new-password"
                                />
                            </div>
                        </Section>

                        <Section
                            title="Company"
                            description="Where they work and what they do."
                            icon={Building2}
                            accent="violet"
                        >
                            <div className="grid gap-4 sm:grid-cols-2">
                                <Field
                                    label="Company name"
                                    icon={Building2}
                                    value={form.company}
                                    onChange={set("company")}
                                    placeholder="Acme Corp"
                                />
                                <Field
                                    label="Job title"
                                    icon={Briefcase}
                                    value={form.job_title}
                                    onChange={set("job_title")}
                                    placeholder="Head of Sales"
                                />
                            </div>
                        </Section>

                        <Section
                            title="Deal details"
                            description="How this lead came in and what it's worth."
                            icon={DollarSign}
                            accent="emerald"
                        >
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="sm:col-span-2">
                                    <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                        Pipeline
                                    </label>
                                    <div className="relative">
                                        <GitBranch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        <select
                                            value={form.pipeline_id}
                                            onChange={set("pipeline_id")}
                                            disabled={loadingPipelines}
                                            className="h-10 w-full appearance-none rounded-lg border border-slate-200 bg-slate-50/60 pl-9 pr-8 text-sm text-slate-700 outline-none transition-all focus:border-indigo-300 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 disabled:opacity-60"
                                        >
                                            {loadingPipelines ? (
                                                <option value="">Loading pipelines…</option>
                                            ) : pipelines.length === 0 ? (
                                                <option value="">No pipelines available</option>
                                            ) : (
                                                pipelines.map((p) => (
                                                    <option key={p.id} value={String(p.id)}>
                                                        {p.name}
                                                    </option>
                                                ))
                                            )}
                                        </select>
                                        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                    </div>
                                </div>

                                {canAssign && (
                                    <div className="sm:col-span-2">
                                        <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                            Assign to
                                        </label>
                                        <div className="relative">
                                            <UserCircle2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            <select
                                                value={form.assigned_to}
                                                onChange={set("assigned_to")}
                                                disabled={loadingUsers}
                                                className="h-10 w-full appearance-none rounded-lg border border-slate-200 bg-slate-50/60 pl-9 pr-8 text-sm text-slate-700 outline-none transition-all focus:border-indigo-300 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 disabled:opacity-60"
                                            >
                                                <option value="">Unassigned</option>
                                                {users.map((u) => (
                                                    <option key={u.id} value={String(u.id)}>
                                                        {u.name}
                                                    </option>
                                                ))}
                                            </select>
                                            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        </div>
                                    </div>
                                )}

                                <div>
                                    <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                        Source
                                    </label>
                                    <div className="relative">
                                        <Globe className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        <input
                                            list="lead-sources"
                                            value={form.source}
                                            onChange={set("source")}
                                            required
                                            placeholder="Website, referral…"
                                            className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50/60 pl-9 pr-3 text-sm text-slate-700 placeholder:text-slate-400 outline-none transition-all focus:border-indigo-300 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                                        />
                                        <datalist id="lead-sources">
                                            {SOURCES.map((s) => (
                                                <option key={s} value={s} />
                                            ))}
                                        </datalist>
                                    </div>
                                </div>

                                <div>
                                    <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                        Estimated value
                                    </label>
                                    <div className="relative">
                                        <DollarSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        <input
                                            type="number"
                                            min="0"
                                            step="1"
                                            value={form.value}
                                            onChange={set("value")}
                                            placeholder="0"
                                            className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50/60 pl-9 pr-3 text-sm text-slate-700 placeholder:text-slate-400 outline-none transition-all focus:border-indigo-300 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                                        />
                                    </div>
                                </div>

                                <div className="sm:col-span-2">
                                    <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                        Priority
                                    </label>
                                    <div className="flex gap-2">
                                        {PRIORITIES.map((p) => {
                                            const active = form.priority === p.key;
                                            return (
                                                <button
                                                    key={p.key}
                                                    type="button"
                                                    onClick={() =>
                                                        setForm({ ...form, priority: p.key })
                                                    }
                                                    className={`inline-flex flex-1 items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-medium transition-all ${active
                                                        ? "border-slate-900 bg-slate-900 text-white shadow-sm"
                                                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                                                        }`}
                                                >
                                                    <span
                                                        className={`h-2 w-2 rounded-full ${p.dot} ${active ? "ring-2 ring-white/40" : ""}`}
                                                    />
                                                    {p.label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        </Section>

                        <Section
                            title="Notes"
                            description="Anything worth remembering about this lead."
                            icon={FileText}
                            accent="amber"
                        >
                            <textarea
                                value={form.notes}
                                onChange={set("notes")}
                                rows={4}
                                placeholder="Context, next steps, anything relevant…"
                                className="w-full resize-none rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-sm text-slate-700 placeholder:text-slate-400 outline-none transition-all focus:border-indigo-300 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                            />
                        </Section>

                        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <p className="text-xs text-slate-500">
                                Fields marked <span className="text-rose-500">*</span> are required.
                            </p>
                            <div className="flex flex-col-reverse gap-2 sm:flex-row">
                                <button
                                    type="button"
                                    onClick={() => router.back()}
                                    className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving || !canSubmit}
                                    className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 text-sm font-medium text-white shadow-sm transition-all hover:bg-slate-800 active:scale-[0.98] disabled:opacity-50"
                                >
                                    {saving ? (
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                        <Plus className="h-4 w-4" />
                                    )}
                                    Create lead
                                </button>
                            </div>
                        </div>
                    </div>

                    <aside className="hidden lg:block">
                        <div className="sticky top-6 space-y-4">
                            <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                                <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-400">
                                    Preview
                                </p>

                                <div className="rounded-xl bg-slate-50/70 p-4">
                                    <div className="flex items-start gap-3">
                                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-sm font-bold text-white shadow-sm">
                                            {initials}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-semibold text-slate-900">
                                                {fullName}
                                            </p>
                                            <p className="truncate text-xs text-slate-500">
                                                {[form.job_title, form.company]
                                                    .filter(Boolean)
                                                    .join(" · ") || "No company"}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="mt-4 flex flex-wrap gap-1.5">
                                        <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700 ring-1 ring-inset ring-sky-200">
                                            <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                                            New
                                        </span>
                                        <span
                                            className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${prioMeta.tone} bg-slate-50 ring-slate-200`}
                                        >
                                            <span className={`h-1.5 w-1.5 rounded-full ${prioMeta.dot}`} />
                                            {prioMeta.label}
                                        </span>
                                        {Number(form.value) > 0 && (
                                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                                                <DollarSign className="h-2.5 w-2.5" />
                                                {Number(form.value).toLocaleString()}
                                            </span>
                                        )}
                                    </div>

                                    {(form.email || form.phone) && (
                                        <div className="mt-4 space-y-1.5 border-t border-slate-200 pt-3 text-[11px] text-slate-500">
                                            {form.email && (
                                                <p className="flex items-center gap-1.5 truncate">
                                                    <Mail className="h-3 w-3 shrink-0 text-slate-400" />
                                                    {form.email}
                                                </p>
                                            )}
                                            {form.phone && (
                                                <p className="flex items-center gap-1.5 truncate">
                                                    <Phone className="h-3 w-3 shrink-0 text-slate-400" />
                                                    {form.phone}
                                                </p>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="rounded-2xl border border-slate-200/70 bg-white p-5">
                                <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-400">
                                    Tips
                                </p>
                                <ul className="space-y-2 text-xs text-slate-500">
                                    <li className="flex gap-2">
                                        <Check className="mt-0.5 h-3 w-3 shrink-0 text-emerald-500" />
                                        Only first name is required — the rest is optional.
                                    </li>
                                    <li className="flex gap-2">
                                        <Check className="mt-0.5 h-3 w-3 shrink-0 text-emerald-500" />
                                        Set a value to track this deal in your pipeline total.
                                    </li>
                                    <li className="flex gap-2">
                                        <Check className="mt-0.5 h-3 w-3 shrink-0 text-emerald-500" />
                                        You can assign a teammate after creating the lead.
                                    </li>
                                </ul>
                            </div>
                        </div>
                    </aside>
                </div>
            </form>
        </div>
    );
}

/* ──────────────────────────────────────────────────────────────
   Section
   ────────────────────────────────────────────────────────────── */
const SECTION_ACCENTS = {
    indigo: { bg: "bg-indigo-50", icon: "text-indigo-600", ring: "ring-indigo-100" },
    violet: { bg: "bg-violet-50", icon: "text-violet-600", ring: "ring-violet-100" },
    emerald: { bg: "bg-emerald-50", icon: "text-emerald-600", ring: "ring-emerald-100" },
    amber: { bg: "bg-amber-50", icon: "text-amber-600", ring: "ring-amber-100" },
};

function Section({ title, description, icon: Icon, accent = "indigo", children }) {
    const a = SECTION_ACCENTS[accent];
    return (
        <section className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
            <div className="mb-4 flex items-center gap-2">
                <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${a.bg} ring-1 ${a.ring}`}>
                    <Icon className={`h-4 w-4 ${a.icon}`} strokeWidth={1.8} />
                </div>
                <div>
                    <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
                    {description && (
                        <p className="text-xs text-slate-500">{description}</p>
                    )}
                </div>
            </div>
            {children}
        </section>
    );
}

/* ──────────────────────────────────────────────────────────────
   Field
   ────────────────────────────────────────────────────────────── */
function Field({
    label,
    value,
    onChange,
    onBlur,
    type = "text",
    icon: Icon,
    placeholder,
    required = false,
    error,
    autoComplete = "off",
}) {
    const hasError = Boolean(error);
    return (
        <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {label}
                {required && <span className="ml-1 text-rose-500">*</span>}
            </label>
            <div className="relative">
                {Icon && (
                    <Icon
                        className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${hasError ? "text-rose-400" : "text-slate-400"
                            }`}
                    />
                )}
                <input
                    type={type}
                    value={value}
                    onChange={onChange}
                    onBlur={onBlur}
                    placeholder={placeholder}
                    required={required}
                    autoComplete={autoComplete}
                    aria-invalid={hasError || undefined}
                    aria-describedby={hasError ? `${label}-error` : undefined}
                    className={`h-10 w-full rounded-lg border ${hasError
                        ? "border-rose-300 bg-rose-50/40 focus:border-rose-400 focus:ring-rose-500/10"
                        : "border-slate-200 bg-slate-50/60 focus:border-indigo-300 focus:ring-indigo-500/10 focus:bg-white"
                        } ${Icon ? "pl-9" : "pl-3"} pr-3 text-sm text-slate-700 placeholder:text-slate-400 outline-none transition-all focus:ring-4`}
                />
            </div>
            {hasError && (
                <p
                    id={`${label}-error`}
                    className="mt-1.5 flex items-center gap-1 text-xs text-rose-600"
                >
                    <AlertCircle className="h-3 w-3 shrink-0" />
                    {error}
                </p>
            )}
        </div>
    );
}