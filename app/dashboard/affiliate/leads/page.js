// app/dashboard/affiliate/leads/page.jsx
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import RequireAffiliateMode from "@/components/affiliate/RequireAffiliateMode";
import {
    Search,
    X,
    Filter,
    Users,
    Building2,
    Mail,
    Calendar,
    ArrowLeft,
    ChevronLeft,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight,
    CreditCard,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import AffiliateLeadRowActions from "@/components/affiliate/AffiliateLeadRowActions";

const PAGE_SIZES = [10, 20, 50, 100];

async function fetchLeads({ stage, q, page, pageSize }) {
    const h = await headers();
    const host = h.get("host");
    const proto = h.get("x-forwarded-proto") || "http";
    const cookie = h.get("cookie") || "";

    const url = new URL("/api/affiliate/leads", `${proto}://${host}`);
    if (stage) url.searchParams.set("stage", stage);
    if (q) url.searchParams.set("q", q);
    if (page) url.searchParams.set("page", String(page));
    if (pageSize) url.searchParams.set("pageSize", String(pageSize));

    const res = await fetch(url, { headers: { cookie }, cache: "no-store" });
    if (!res.ok) {
        return { leads: [], total: 0, page: 1, pageSize: 20, totalPages: 1 };
    }
    return res.json();
}

async function fetchCounts({ q } = {}) {
    const h = await headers();
    const host = h.get("host");
    const proto = h.get("x-forwarded-proto") || "http";
    const cookie = h.get("cookie") || "";

    const url = new URL("/api/affiliate/leads/counts", `${proto}://${host}`);
    if (q) url.searchParams.set("q", q);

    const res = await fetch(url, { headers: { cookie }, cache: "no-store" });
    if (!res.ok) return { counts: {}, total: 0, stages: [] };
    return res.json();
}

export default async function AffiliateLeadsPage({ searchParams }) {
    const { stage = "", q = "", page = "1", pageSize = "20" } =
        await searchParams;

    const user = await getCurrentUser();
    if (!user) redirect("/login");

    const currentPage = Math.max(1, Number(page) || 1);
    const currentSize = PAGE_SIZES.includes(Number(pageSize))
        ? Number(pageSize)
        : 20;

    const [filtered, countsData] = await Promise.all([
        fetchLeads({ stage, q, page: currentPage, pageSize: currentSize }),
        fetchCounts({ q }),
    ]);

    const leads = filtered.leads || [];
    const total = Number(filtered.total) || 0;
    const totalPages = Number(filtered.totalPages) || 1;
    const safePage = Math.min(currentPage, totalPages);

    const counts = countsData.counts || {};
    const totalCount = Number(countsData.total) || 0;
    const stages = countsData.stages || [];

    const hasFilters = Boolean(stage || q);

    const buildHref = (overrides = {}) => {
        const sp = new URLSearchParams();
        const merged = {
            stage,
            q,
            page: currentPage,
            pageSize: currentSize,
            ...overrides,
        };
        for (const [k, v] of Object.entries(merged)) {
            if (v !== "" && v != null && !(k === "page" && Number(v) === 1)) {
                sp.set(k, v);
            }
        }
        const s = sp.toString();
        return `/dashboard/affiliate/leads${s ? `?${s}` : ""}`;
    };

    const buildFilterHref = (overrides = {}) =>
        buildHref({ page: 1, ...overrides });

    const startIndex = total === 0 ? 0 : (safePage - 1) * currentSize + 1;
    const endIndex = Math.min(safePage * currentSize, total);
    const pageNumbers = buildPageNumbers(safePage, totalPages);

    return (
        <RequireAffiliateMode userId={user.id}>
            <div className="space-y-6">
                <PageHeader
                    title="Referrals"
                    description={`${totalCount} referral${totalCount === 1 ? "" : "s"} via your link`}
                    action={
                        <Link
                            href="/dashboard"
                            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm transition-all hover:bg-slate-50 active:scale-[0.98]"
                        >
                            <ArrowLeft className="h-4 w-4" /> Back to affiliate
                        </Link>
                    }
                />

                {/* Filter bar */}
                <form
                    action="/dashboard/affiliate/leads"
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
                            name="stage"
                            defaultValue={stage}
                            className="h-10 rounded-lg border border-slate-200 bg-slate-50/60 px-3 text-sm text-slate-700 outline-none transition-all focus:border-indigo-300 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                        >
                            <option value="">All stages</option>
                            {stages.map((s) => (
                                <option key={s.status_key} value={s.status_key}>
                                    {s.name}
                                </option>
                            ))}
                        </select>

                        <input type="hidden" name="page" value="1" />
                        <input type="hidden" name="pageSize" value={currentSize} />

                        <div className="flex items-center gap-2">
                            <button
                                type="submit"
                                className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white shadow-sm transition-all hover:bg-slate-800 active:scale-[0.98]"
                            >
                                <Filter className="h-4 w-4" /> Filter
                            </button>
                            {hasFilters && (
                                <Link
                                    href="/dashboard/affiliate/leads"
                                    className="inline-flex h-10 items-center gap-1 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50"
                                >
                                    <X className="h-4 w-4" /> Clear
                                </Link>
                            )}
                        </div>
                    </div>

                    {/* Stage pills */}
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
                        <Link
                            href={buildFilterHref({ stage: "" })}
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all ${!stage
                                    ? "bg-slate-900 text-white"
                                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                }`}
                        >
                            All
                            <span
                                className={`rounded-full px-1.5 text-[10px] ${!stage
                                        ? "bg-white/20"
                                        : "bg-white text-slate-500"
                                    }`}
                            >
                                {totalCount}
                            </span>
                        </Link>
                        {stages.map((s) => {
                            const active = stage === s.status_key;
                            const count = counts[s.status_key] || 0;
                            return (
                                <Link
                                    key={s.status_key}
                                    href={buildFilterHref({ stage: s.status_key })}
                                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all ${active
                                            ? "bg-slate-900 text-white"
                                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                        }`}
                                >
                                    <span
                                        className="h-1.5 w-1.5 rounded-full"
                                        style={{
                                            backgroundColor: s.color || "#6366f1",
                                        }}
                                    />
                                    {s.name}
                                    <span
                                        className={`rounded-full px-1.5 text-[10px] ${active
                                                ? "bg-white/20"
                                                : "bg-white text-slate-500"
                                            }`}
                                    >
                                        {count}
                                    </span>
                                </Link>
                            );
                        })}
                    </div>
                </form>

                {/* Table card */}
                <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                    {leads.length === 0 ? (
                        <EmptyState hasFilters={hasFilters} q={q} stage={stage} />
                    ) : (
                        <>
                            <div className="overflow-x-auto overflow-y-visible">
                                <table className="w-full min-w-[1000px] text-sm">
                                    <thead>
                                        <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                            <th className="px-4 py-3">Referral</th>
                                            <th className="px-4 py-3">Company</th>
                                            <th className="px-4 py-3">Contact</th>
                                            <th className="px-4 py-3">Stage</th>
                                            <th className="px-4 py-3">Plan</th>
                                            <th className="px-4 py-3">Subscription</th>
                                            <th className="px-4 py-3">Signed up</th>
                                            <th className="px-4 py-3"></th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {leads.map((l) => {
                                            const initials =
                                                `${l.first_name?.[0] || ""}${l.last_name?.[0] || ""}`.toUpperCase() ||
                                                "?";
                                            const stageMeta =
                                                stages.find(
                                                    (s) => s.status_key === l.stage_key
                                                ) || {};
                                            const stageColor =
                                                stageMeta.color || "#6366f1";
                                            const stageLabel =
                                                stageMeta.name ||
                                                (l.stage_key || "new")
                                                    .replace(/_/g, " ")
                                                    .replace(/\b\w/g, (c) =>
                                                        c.toUpperCase()
                                                    );

                                            const subStatus = (
                                                l.subscription_status || ""
                                            ).toLowerCase();
                                            const subTone =
                                                subStatus === "active"
                                                    ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                                                    : subStatus === "trialing"
                                                        ? "bg-sky-50 text-sky-700 ring-sky-200"
                                                        : subStatus === "past_due"
                                                            ? "bg-amber-50 text-amber-700 ring-amber-200"
                                                            : subStatus === "canceled"
                                                                ? "bg-rose-50 text-rose-700 ring-rose-200"
                                                                : "bg-slate-50 text-slate-600 ring-slate-200";

                                            return (
                                                <tr
                                                    key={l.id}
                                                    className="group transition-colors hover:bg-slate-50/70"
                                                >
                                                    <td className="px-4 py-3">
                                                        <div className="flex items-center gap-3">
                                                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-[11px] font-semibold text-white shadow-sm">
                                                                {initials}
                                                            </div>
                                                            <div className="min-w-0">
                                                                <p className="truncate font-medium text-slate-900">
                                                                    {l.first_name} {l.last_name}
                                                                </p>
                                                                {l.referral_code && (
                                                                    <p className="truncate text-xs text-slate-500">
                                                                        via{" "}
                                                                        <span className="font-mono">
                                                                            {l.referral_code}
                                                                        </span>
                                                                    </p>
                                                                )}
                                                            </div>
                                                        </div>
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
                                                                <span className="text-slate-300">
                                                                    —
                                                                </span>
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
                                                            <span className="text-slate-300">
                                                                —
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <span
                                                            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset"
                                                            style={{
                                                                backgroundColor: `${stageColor}15`,
                                                                color: stageColor,
                                                                boxShadow: `inset 0 0 0 1px ${stageColor}30`,
                                                            }}
                                                        >
                                                            <span
                                                                className="h-1.5 w-1.5 rounded-full"
                                                                style={{
                                                                    backgroundColor:
                                                                        stageColor,
                                                                }}
                                                            />
                                                            {stageLabel}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        {l.plan ? (
                                                            <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                                                                <CreditCard className="h-3.5 w-3.5 text-slate-400" />
                                                                <span className="capitalize">
                                                                    {l.plan}
                                                                </span>
                                                            </span>
                                                        ) : (
                                                            <span className="text-xs text-slate-300">
                                                                —
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        {l.subscription_status ? (
                                                            <span
                                                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${subTone}`}
                                                            >
                                                                <span className="capitalize">
                                                                    {l.subscription_status.replace(
                                                                        /_/g,
                                                                        " "
                                                                    )}
                                                                </span>
                                                            </span>
                                                        ) : (
                                                            <span className="text-xs text-slate-300">
                                                                —
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                                                            <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                                            {formatDate(l.created_at)}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3 text-right">
                                                        <AffiliateLeadRowActions
                                                            lead={l}
                                                        />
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
        </RequireAffiliateMode>
    );
}

function formatDate(date) {
    if (!date) return "—";
    return new Date(date).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
    });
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

function EmptyState({ hasFilters, q, stage }) {
    if (hasFilters) {
        return (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100">
                    <Search className="h-6 w-6 text-slate-400" />
                </div>
                <p className="mt-4 text-base font-semibold text-slate-900">
                    No referrals match your filters
                </p>
                <p className="mt-1 max-w-sm text-sm text-slate-500">
                    {stage && (
                        <>
                            Stage: <span className="font-medium">{stage}</span>.{" "}
                        </>
                    )}
                    {q && (
                        <>
                            Search: <span className="font-medium">“{q}”</span>.{" "}
                        </>
                    )}
                    Try adjusting or clearing them.
                </p>
                <Link
                    href="/dashboard/affiliate/leads"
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
                No referrals yet
            </p>
            <p className="mt-1 max-w-sm text-sm text-slate-500">
                Share your referral link to start earning. New signups will
                appear here.
            </p>
            <Link
                href="/dashboard"
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-sm transition-all hover:bg-slate-800 active:scale-[0.98]"
            >
                <ArrowLeft className="h-4 w-4" /> Back to affiliate overview
            </Link>
        </div>
    );
}