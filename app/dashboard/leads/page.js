import Link from "next/link";
import { headers } from "next/headers";
import PageHeader from "@/components/PageHeader";
import {
    Plus,
    Search,
    Filter,
    Users,
    Building2,
    Mail,
    DollarSign,
    UserCircle2,
    ArrowUpRight,
    X,
    Tag as TagIcon,
    ChevronLeft,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight,
    Upload,
} from "lucide-react";

import { getCurrentUser } from "@/lib/auth";
import LeadRowActions from "@/components/LeadRowActions";

const STATUSES = ["new", "contacted", "qualified", "proposal", "won", "lost"];

const STATUS_META = {
    new: { label: "New", dot: "bg-sky-500", pill: "bg-sky-50 text-sky-700 ring-sky-200" },
    contacted: { label: "Contacted", dot: "bg-amber-500", pill: "bg-amber-50 text-amber-700 ring-amber-200" },
    qualified: { label: "Qualified", dot: "bg-violet-500", pill: "bg-violet-50 text-violet-700 ring-violet-200" },
    proposal: { label: "Proposal", dot: "bg-orange-500", pill: "bg-orange-50 text-orange-700 ring-orange-200" },
    won: { label: "Won", dot: "bg-emerald-500", pill: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
    lost: { label: "Lost", dot: "bg-rose-500", pill: "bg-rose-50 text-rose-700 ring-rose-200" },
};

const PRIORITY_META = {
    low: { dot: "bg-slate-300", label: "Low" },
    medium: { dot: "bg-amber-500", label: "Medium" },
    high: { dot: "bg-rose-500", label: "High" },
};

const PAGE_SIZES = [10, 20, 50, 100];

const SCOPE_VALUES = ["all", "mine", "created", "assigned"];

async function fetchLeads({ status, q, tagId, page, pageSize, scope }) {
    const h = await headers();
    const host = h.get("host");
    const proto = h.get("x-forwarded-proto") || "http";
    const base = `${proto}://${host}`;

    const url = new URL("/api/leads", base);
    if (status) url.searchParams.set("status", status);
    if (q) url.searchParams.set("q", q);
    if (tagId) url.searchParams.set("tag_id", tagId);
    if (page) url.searchParams.set("page", String(page));
    if (pageSize) url.searchParams.set("pageSize", String(pageSize));
    if (scope) url.searchParams.set("scope", scope);

    const cookie = h.get("cookie") || "";

    const res = await fetch(url, {
        headers: { cookie },
        cache: "no-store",
    });

    if (!res.ok) {
        return { leads: [], total: 0, page: 1, pageSize: 20, totalPages: 1 };
    }
    return res.json();
}

async function fetchAllTags() {
    const h = await headers();
    const host = h.get("host");
    const proto = h.get("x-forwarded-proto") || "http";
    const cookie = h.get("cookie") || "";
    const res = await fetch(`${proto}://${host}/api/tags`, {
        headers: { cookie },
        cache: "no-store",
    });
    if (!res.ok) return { tags: [] };
    return res.json();
}

async function fetchCounts({ q, tagId, scope } = {}) {
    const h = await headers();
    const host = h.get("host");
    const proto = h.get("x-forwarded-proto") || "http";
    const cookie = h.get("cookie") || "";

    const url = new URL("/api/leads/counts", `${proto}://${host}`);
    if (q) url.searchParams.set("q", q);
    if (tagId) url.searchParams.set("tag_id", tagId);
    if (scope) url.searchParams.set("scope", scope);

    const res = await fetch(url, {
        headers: { cookie },
        cache: "no-store",
    });
    if (!res.ok) return { counts: {}, total: 0 };
    return res.json();
}

export default async function LeadsPage({ searchParams }) {
    const {
        status = "",
        q = "",
        tag_id = "",
        page = "1",
        pageSize = "20",
        scope: scopeParam = "",
    } = await searchParams;

    // ── Who is this? ──
    const user = await getCurrentUser();
    const isPrivileged =
        user?.role === "admin" ||
        user?.role === "owner" ||
        user?.permissions?.includes?.("leads.view_all");

    // ── Resolve scope ──
    //   "all"      → every lead in the tenant (privileged only)
    //   "mine"     → created_by = me OR assigned_to = me
    //   "created"  → created_by = me
    //   "assigned" → assigned_to = me
    // Default: privileged → "all", otherwise → "mine"
    let scope;
    if (scopeParam && SCOPE_VALUES.includes(scopeParam)) {
        scope = scopeParam === "all" && !isPrivileged ? "mine" : scopeParam;
    } else {
        scope = isPrivileged ? "all" : "mine";
    }

    const currentPage = Math.max(1, Number(page) || 1);
    const currentSize = PAGE_SIZES.includes(Number(pageSize))
        ? Number(pageSize)
        : 20;

    const [filtered, countsData, tagsData] = await Promise.all([
        fetchLeads({
            status,
            q,
            tagId: tag_id,
            page: currentPage,
            pageSize: currentSize,
            scope,
        }),
        fetchCounts({ q, tagId: tag_id, scope }),   // ← pass q + tagId + scope
        fetchAllTags(),
        ]);

    const leads = filtered.leads || [];
    const total = Number(filtered.total) || 0;
    const totalPages = Number(filtered.totalPages) || 1;
    const safePage = Math.min(currentPage, totalPages);

    const counts = countsData.counts || {};
    const totalCount = Number(countsData.total) || 0;

    const allTags = tagsData.tags || [];
    const hasFilters = Boolean(status || q || tag_id);

    // Build a URL preserving all current params + overrides
    const buildHref = (overrides = {}) => {
        const sp = new URLSearchParams();
        const merged = {
            status,
            q,
            tag_id,
            page: currentPage,
            pageSize: currentSize,
            scope,
            ...overrides,
        };
        for (const [k, v] of Object.entries(merged)) {
            if (v !== "" && v != null && !(k === "page" && Number(v) === 1)) {
                sp.set(k, v);
            }
        }
        // Strip scope for non-privileged users (always "mine")
        if (!isPrivileged) sp.delete("scope");
        else if (!merged.scope) sp.delete("scope");
        const s = sp.toString();
        return `/dashboard/leads${s ? `?${s}` : ""}`;
    };

    // When filters change, reset to page 1
    const buildFilterHref = (overrides = {}) =>
        buildHref({ page: 1, ...overrides });

    const startIndex = total === 0 ? 0 : (safePage - 1) * currentSize + 1;
    const endIndex = Math.min(safePage * currentSize, total);

    // Page numbers to show
    const pageNumbers = buildPageNumbers(safePage, totalPages);

    // Scope pills — all shown to privileged users, only the 3 non-"all"
    // pills shown to agents.
    const scopePills = [
        ...(isPrivileged
            ? [{ key: "all", label: "All leads" }]
            : []),
        { key: "mine", label: "My leads" },
        { key: "created", label: "Created by me" },
        { key: "assigned", label: "Assigned to me" },
    ];

    return (
        <div className="space-y-6">
            <PageHeader
                title="Leads"
                description={`${totalCount} lead${totalCount === 1 ? "" : "s"} in your workspace`}
                action={
                    <div className="flex items-center gap-2">
                        <Link
                            href="/dashboard/leads/import"
                            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm transition-all hover:bg-slate-50 active:scale-[0.98]"
                        >
                            <Upload className="h-4 w-4" /> Import
                        </Link>
                        <Link
                            href="/dashboard/leads/new"
                            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-sm transition-all hover:bg-slate-800 hover:shadow-md active:scale-[0.98]"
                        >
                            <Plus className="h-4 w-4" /> New lead
                        </Link>
                    </div>
                }
            />

            {/* Filter bar */}
            <form
                action="/dashboard/leads"
                className="rounded-2xl border border-slate-200/70 bg-white p-3 shadow-[0_1px_0_0_rgba(15,23,42,0.03)]"
            >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="relative flex-1">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                            name="q"
                            defaultValue={q}
                            placeholder="Search name, email, company…"
                            className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50/60 pl-9 pr-3 text-sm text-slate-700 placeholder:text-slate-400 outline-none transition-all focus:border-indigo-300 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                        />
                    </div>

                    <select
                        name="status"
                        defaultValue={status}
                        className="h-10 rounded-lg border border-slate-200 bg-slate-50/60 px-3 text-sm text-slate-700 outline-none transition-all focus:border-indigo-300 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                    >
                        <option value="">All statuses</option>
                        {STATUSES.map((s) => (
                            <option key={s} value={s}>
                                {STATUS_META[s].label}
                            </option>
                        ))}
                    </select>

                    {tag_id && <input type="hidden" name="tag_id" value={tag_id} />}
                    <input type="hidden" name="page" value="1" />
                    <input type="hidden" name="pageSize" value={currentSize} />
                    {isPrivileged && (
                        <input type="hidden" name="scope" value={scope} />
                    )}

                    <div className="flex items-center gap-2">
                        <button
                            type="submit"
                            className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white shadow-sm transition-all hover:bg-slate-800 active:scale-[0.98]"
                        >
                            <Filter className="h-4 w-4" /> Filter
                        </button>
                        {hasFilters && (
                            <Link
                                href="/dashboard/leads"
                                className="inline-flex h-10 items-center gap-1 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50"
                            >
                                <X className="h-4 w-4" /> Clear
                            </Link>
                        )}
                    </div>
                </div>

                {/* Quick status pills */}
                <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
                    <Link
                        href={buildFilterHref({ status: "" })}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all ${!status
                            ? "bg-slate-900 text-white"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                            }`}
                    >
                        All
                        <span
                            className={`rounded-full px-1.5 text-[10px] ${!status ? "bg-white/20" : "bg-white text-slate-500"
                                }`}
                        >
                            {totalCount}
                        </span>
                    </Link>
                    {STATUSES.map((s) => {
                        const active = status === s;
                        const m = STATUS_META[s];
                        return (
                            <Link
                                key={s}
                                href={buildFilterHref({ status: s })}
                                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all ${active
                                    ? "bg-slate-900 text-white"
                                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                    }`}
                            >
                                <span className={`h-1.5 w-1.5 rounded-full ${m.dot}`} />
                                {m.label}
                                <span
                                    className={`rounded-full px-1.5 text-[10px] ${active ? "bg-white/20" : "bg-white text-slate-500"
                                        }`}
                                >
                                    {counts[s] || 0}
                                </span>
                            </Link>
                        );
                    })}
                </div>

                {/* Tag filter pills */}
                {allTags.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
                        <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                            <TagIcon className="h-3 w-3" />
                            Tags
                        </span>
                        {allTags.map((tag) => {
                            const active = tag_id === String(tag.id);
                            return (
                                <Link
                                    key={tag.id}
                                    href={buildFilterHref({
                                        tag_id: active ? "" : String(tag.id),
                                    })}
                                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-all ${active
                                        ? "bg-slate-900 text-white"
                                        : "bg-slate-50 text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-100"
                                        }`}
                                >
                                    <span
                                        className="h-2 w-2 rounded-full"
                                        style={{ backgroundColor: tag.color }}
                                    />
                                    {tag.name}
                                </Link>
                            );
                        })}
                    </div>
                )}

                {/* Scope pills */}
                <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
                    <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        View
                    </span>
                    {scopePills.map((p) => {
                        const active = scope === p.key;
                        return (
                            <Link
                                key={p.key}
                                href={buildFilterHref({ scope: p.key })}
                                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all ${active
                                    ? "bg-slate-900 text-white"
                                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                    }`}
                            >
                                {p.label}
                            </Link>
                        );
                    })}
                </div>
            </form>

            {/* Table card */}
            <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                {leads.length === 0 ? (
                    <EmptyState hasFilters={hasFilters} q={q} status={status} tagId={tag_id} />
                ) : (
                    <>
                        <div className="overflow-x-auto overflow-y-visible">
                            <table className="w-full min-w-[1000px] text-sm">
                                <thead>
                                    <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                        <th className="px-4 py-3">Lead</th>
                                        <th className="px-4 py-3">Company</th>
                                        <th className="px-4 py-3">Contact</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3">Priority</th>
                                        <th className="px-4 py-3">Tags</th>
                                        <th className="px-4 py-3 text-right">Value</th>
                                        <th className="px-4 py-3">Assigned</th>
                                        <th className="px-4 py-3"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {leads.map((l) => {
                                        const initials =
                                            `${l.first_name?.[0] || ""}${l.last_name?.[0] || ""}`.toUpperCase() ||
                                            "?";
                                        const prio = PRIORITY_META[l.priority] || PRIORITY_META.medium;
                                        const stageKey = (l.stage_key || l.status || "new").toLowerCase();
                                        const sm = STATUS_META[stageKey] || STATUS_META.new;

                                        return (
                                            <tr
                                                key={l.id}
                                                className="group transition-colors hover:bg-slate-50/70"
                                            >
                                                <td className="px-4 py-3">
                                                    <Link
                                                        href={`/dashboard/leads/${l.id}`}
                                                        className="flex items-center gap-3"
                                                    >
                                                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-[11px] font-semibold text-white shadow-sm">
                                                            {initials}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <p className="truncate font-medium text-slate-900 group-hover:text-indigo-600">
                                                                {l.first_name} {l.last_name}
                                                            </p>
                                                            {l.job_title && (
                                                                <p className="truncate text-xs text-slate-500">
                                                                    {l.job_title}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </Link>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center gap-2 text-slate-700">
                                                        {l.company ? (
                                                            <>
                                                                <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                                                <span className="truncate">
                                                                    {l.company}
                                                                </span>
                                                            </>
                                                        ) : (
                                                            <span className="text-slate-300">—</span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3">
                                                    {l.email ? (
                                                        <div className="flex items-center gap-2 text-slate-600">
                                                            <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                                            <span className="truncate text-xs">
                                                                {l.email}
                                                            </span>
                                                        </div>
                                                    ) : (
                                                        <span className="text-slate-300">—</span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <span
                                                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${sm.pill}`}
                                                    >
                                                        <span
                                                            className={`h-1.5 w-1.5 rounded-full ${sm.dot}`}
                                                        />
                                                        {sm.label}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                                                        <span
                                                            className={`h-1.5 w-1.5 rounded-full ${prio.dot}`}
                                                        />
                                                        {prio.label}
                                                    </span>
                                                </td>

                                                <td className="px-4 py-3">
                                                    {l.tags?.length > 0 ? (
                                                        <div className="flex flex-wrap gap-1">
                                                            {l.tags.slice(0, 3).map((t) => (
                                                                <span
                                                                    key={t.id}
                                                                    className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                                                                    style={{
                                                                        backgroundColor: `${t.color}15`,
                                                                        color: t.color,
                                                                        boxShadow: `inset 0 0 0 1px ${t.color}30`,
                                                                    }}
                                                                >
                                                                    <span
                                                                        className="h-1.5 w-1.5 rounded-full"
                                                                        style={{
                                                                            backgroundColor: t.color,
                                                                        }}
                                                                    />
                                                                    {t.name}
                                                                </span>
                                                            ))}
                                                            {l.tags.length > 3 && (
                                                                <span
                                                                    className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500"
                                                                    title={l.tags
                                                                        .slice(3)
                                                                        .map((t) => t.name)
                                                                        .join(", ")}
                                                                >
                                                                    +{l.tags.length - 3}
                                                                </span>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <span className="text-xs text-slate-300">—</span>
                                                    )}
                                                </td>

                                                <td className="px-4 py-3 text-right">
                                                    <span className="inline-flex items-center gap-1 font-medium tabular-nums text-slate-900">
                                                        <DollarSign className="h-3.5 w-3.5 text-slate-400" />
                                                        {Number(l.value).toLocaleString()}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3">
                                                    {l.assigned_name ? (
                                                        <span className="inline-flex items-center gap-2 text-xs text-slate-600">
                                                            <UserCircle2 className="h-3.5 w-3.5 text-slate-400" />
                                                            {l.assigned_name}
                                                        </span>
                                                    ) : (
                                                        <span className="text-xs text-slate-400">
                                                            Unassigned
                                                        </span>
                                                    )}
                                                </td>
                                                
                                                
                                                <td className="px-4 py-3 text-right">
                                                    <LeadRowActions lead={l} />
                                                </td>

                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        <PaginationFooter
                            page={safePage}
                            pageSize={currentSize}
                            total={total}
                            totalPages={totalPages}
                            startIndex={startIndex}
                            endIndex={endIndex}
                            pageNumbers={pageNumbers}
                            buildHref={buildHref}
                        />
                    </>
                )}
            </div>
        </div>
    );
}

/* ──────────────────────────────────────────────────────────────
   Pagination Footer
   ────────────────────────────────────────────────────────────── */
function PaginationFooter({
    page,
    pageSize,
    total,
    totalPages,
    startIndex,
    endIndex,
    pageNumbers,
    buildHref,
}) {
    return (
        <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3 text-xs text-slate-500">
                <span>
                    Showing{" "}
                    <span className="font-semibold text-slate-900">
                        {startIndex}–{endIndex}
                    </span>{" "}
                    of{" "}
                    <span className="font-semibold text-slate-900">{total}</span>
                </span>

                <div className="hidden items-center gap-1.5 sm:flex">
                    <label htmlFor="pageSize" className="text-slate-500">
                        Rows
                    </label>
                    <div className="flex gap-1">
                        {PAGE_SIZES.map((size) => {
                            const active = pageSize === size;
                            return (
                                <Link
                                    key={size}
                                    href={buildHref({ pageSize: size, page: 1 })}
                                    className={`inline-flex h-7 min-w-[32px] items-center justify-center rounded-md px-2 text-xs font-medium transition-colors ${active
                                        ? "bg-slate-900 text-white"
                                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                        }`}
                                >
                                    {size}
                                </Link>
                            );
                        })}
                    </div>
                </div>
            </div>

            <div className="flex items-center justify-center gap-1">
                <NavButton
                    href={buildHref({ page: 1 })}
                    disabled={page <= 1}
                    label="First page"
                    icon={ChevronsLeft}
                />
                <NavButton
                    href={buildHref({ page: page - 1 })}
                    disabled={page <= 1}
                    label="Previous page"
                    icon={ChevronLeft}
                />

                <div className="flex items-center gap-1">
                    {pageNumbers.map((p, idx) => {
                        if (p === "…") {
                            return (
                                <span
                                    key={`ellipsis-${idx}`}
                                    className="px-1 text-xs text-slate-400"
                                >
                                    …
                                </span>
                            );
                        }
                        const active = p === page;
                        return (
                            <Link
                                key={p}
                                href={buildHref({ page: p })}
                                aria-current={active ? "page" : undefined}
                                className={`inline-flex h-8 min-w-[32px] items-center justify-center rounded-md px-2 text-xs font-medium transition-colors ${active
                                    ? "bg-slate-900 text-white shadow-sm"
                                    : "text-slate-600 hover:bg-slate-100"
                                    }`}
                            >
                                {p}
                            </Link>
                        );
                    })}
                </div>

                <NavButton
                    href={buildHref({ page: page + 1 })}
                    disabled={page >= totalPages}
                    label="Next page"
                    icon={ChevronRight}
                />
                <NavButton
                    href={buildHref({ page: totalPages })}
                    disabled={page >= totalPages}
                    label="Last page"
                    icon={ChevronsRight}
                />
            </div>
        </div>
    );
}

function NavButton({ href, disabled, label, icon: Icon }) {
    if (disabled) {
        return (
            <span
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-300"
                aria-label={label}
                aria-disabled="true"
            >
                <Icon className="h-4 w-4" />
            </span>
        );
    }
    return (
        <Link
            href={href}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-slate-100"
            aria-label={label}
        >
            <Icon className="h-4 w-4" />
        </Link>
    );
}

function buildPageNumbers(current, total) {
    if (total <= 7) {
        return Array.from({ length: total }, (_, i) => i + 1);
    }

    const pages = [];
    const showLeft = current > 4;
    const showRight = current < total - 3;

    if (!showLeft) {
        for (let i = 1; i <= 5; i++) pages.push(i);
        pages.push("…");
        pages.push(total);
    } else if (!showRight) {
        pages.push(1);
        pages.push("…");
        for (let i = total - 4; i <= total; i++) pages.push(i);
    } else {
        pages.push(1);
        pages.push("…");
        pages.push(current - 1);
        pages.push(current);
        pages.push(current + 1);
        pages.push("…");
        pages.push(total);
    }

    return pages;
}

function EmptyState({ hasFilters, q, status, tagId }) {
    if (hasFilters) {
        return (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100">
                    <Search className="h-6 w-6 text-slate-400" />
                </div>
                <p className="mt-4 text-base font-semibold text-slate-900">
                    No leads match your filters
                </p>
                <p className="mt-1 max-w-sm text-sm text-slate-500">
                    {status && (
                        <>
                            Status: <span className="font-medium">{status}</span>.{" "}
                        </>
                    )}
                    {tagId && <>Tag filter active. </>}
                    {q && (
                        <>
                            Search: <span className="font-medium">“{q}”</span>.
                        </>
                    )}{" "}
                    Try adjusting or clearing them.
                </p>
                <Link
                    href="/dashboard/leads"
                    className="mt-5 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                >
                    <X className="h-4 w-4" /> Clear filters
                </Link>
            </div>
        );
    }

    return (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-indigo-50">
                <Users className="h-6 w-6 text-indigo-500" />
            </div>
            <p className="mt-4 text-base font-semibold text-slate-900">
                No leads yet
            </p>
            <p className="mt-1 max-w-sm text-sm text-slate-500">
                Add your first lead to start tracking your pipeline.
            </p>
            <Link
                href="/dashboard/leads/new"
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-sm transition-all hover:bg-slate-800 active:scale-[0.98]"
            >
                <Plus className="h-4 w-4" /> Create your first lead
            </Link>
        </div>
    );
}