"use client";

import { useEffect, useState, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { UserProvider } from "@/hooks/UserContext";
import LogoutButton from "@/components/LogoutButton";
import {
    Bell,
    Menu,
    X,
    Search,
    ChevronDown,
    Command,
    User as UserIcon,
    Building2,
    CreditCard,
    Users as UsersIcon,
    LogOut,
    Loader2,
    ArrowRight,
    CheckSquare,
    Check,
    Globe,
} from "lucide-react";
import { ToastProvider } from "./Toast";
import SidebarNav from "./SidebarNav";

/* ──────────────────────────────────────────────────────────────
   Helpers
   ────────────────────────────────────────────────────────────── */
function initialsOf(name, email) {
    const source = (name || email || "?").trim();
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return source.slice(0, 2).toUpperCase();
}

function useClickOutside(ref, onOutside, active) {
    useEffect(() => {
        if (!active) return;
        const onDown = (e) => {
            if (ref.current && !ref.current.contains(e.target)) onOutside();
        };
        window.addEventListener("mousedown", onDown);
        return () => window.removeEventListener("mousedown", onDown);
    }, [ref, onOutside, active]);
}

/* ──────────────────────────────────────────────────────────────
   Workspaces
   ────────────────────────────────────────────────────────────── */
const WORKSPACES = [
    {
        key: "crm",
        label: "CRM Workspace",
        description: "Leads, pipeline & team",
        href: "/dashboard",
        icon: Building2,
    },
    {
        key: "affiliate",
        label: "Affiliate Workspace",
        description: "Referrals & earnings",
        href: "/dashboard/affiliate",
        icon: Globe,
    },
];

/* ──────────────────────────────────────────────────────────────
   Main component
   ────────────────────────────────────────────────────────────── */
export default function DashboardChrome({ user, children }) {
    const [open, setOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);
    const pathname = usePathname();
    const router = useRouter();

    /* ── Workspace switcher ── */
    const [wsOpen, setWsOpen] = useState(false);
    const wsRef = useRef(null);
    useClickOutside(wsRef, () => setWsOpen(false), wsOpen);

    const affiliateMode = pathname.startsWith("/dashboard/affiliate");
    const currentWs = affiliateMode ? WORKSPACES[1] : WORKSPACES[0];

    /* ── Profile dropdown state ── */
    const [profileOpen, setProfileOpen] = useState(false);
    const profileRef = useRef(null);
    useClickOutside(profileRef, () => setProfileOpen(false), profileOpen);

    /* ── Search state ── */
    const [searchQuery, setSearchQuery] = useState("");
    const [searchOpen, setSearchOpen] = useState(false);
    const [searching, setSearching] = useState(false);
    const [results, setResults] = useState(null);
    const [activeIndex, setActiveIndex] = useState(-1);
    const searchRef = useRef(null);
    const inputRef = useRef(null);
    useClickOutside(searchRef, () => setSearchOpen(false), searchOpen);

    /* ── Drawer effects ── */
    useEffect(() => {
        setOpen(false);
    }, [pathname]);

    useEffect(() => {
        if (!open) return;
        const onKey = (e) => e.key === "Escape" && setOpen(false);
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [open]);

    useEffect(() => {
        if (!open) return;
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.body.style.overflow = prev;
        };
    }, [open]);

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 4);
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, []);

    /* ── ⌘K / Ctrl+K focuses search ── */
    useEffect(() => {
        const onKey = (e) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
                e.preventDefault();
                inputRef.current?.focus();
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, []);

    /* ── Esc closes search dropdown ── */
    useEffect(() => {
        if (!searchOpen) return;
        const onKey = (e) => {
            if (e.key === "Escape") {
                setSearchOpen(false);
                inputRef.current?.blur();
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [searchOpen]);

    /* ── Debounced search ── */
    useEffect(() => {
        const q = searchQuery.trim();
        if (q.length < 2) {
            setResults(null);
            setSearching(false);
            return;
        }
        setSearching(true);
        setSearchOpen(true);
        const ctrl = new AbortController();
        const timer = setTimeout(async () => {
            try {
                const res = await fetch(
                    `/api/search?q=${encodeURIComponent(q)}`,
                    { signal: ctrl.signal, cache: "no-store" }
                );
                const json = await res.json();
                if (json.success) {
                    setResults({
                        leads: json.leads || [],
                        tasks: json.tasks || [],
                        users: json.users || [],
                    });
                    setActiveIndex(-1);
                }
            } catch (e) {
                if (e.name !== "AbortError") {
                    // silent failure — keep previous results
                }
            } finally {
                setSearching(false);
            }
        }, 250);

        return () => {
            clearTimeout(timer);
            ctrl.abort();
        };
    }, [searchQuery]);

    /* ── Build flat list of results for keyboard nav ── */
    const flatResults = (() => {
        if (!results) return [];
        const items = [];
        results.leads.forEach((l) =>
            items.push({
                type: "lead",
                id: l.id,
                href: `/dashboard/leads/${l.id}`,
                title: `${l.first_name || ""} ${l.last_name || ""}`.trim() || l.email || "Unnamed",
                subtitle: l.company || l.email || "",
                icon: UserIcon,
                tone: "text-indigo-600",
            })
        );
        results.tasks.forEach((t) =>
            items.push({
                type: "task",
                id: t.id,
                href: `/dashboard/tasks`,
                title: t.title,
                subtitle: t.first_name
                    ? `${t.first_name} ${t.last_name}`
                    : "No lead",
                icon: CheckSquare,
                tone: "text-emerald-600",
            })
        );
        results.users.forEach((u) =>
            items.push({
                type: "user",
                id: u.id,
                href: `/dashboard/team`,
                title: u.name || u.email,
                subtitle: u.email,
                icon: UsersIcon,
                tone: "text-violet-600",
            })
        );
        return items;
    })();

    /* ── Keyboard nav in results ── */
    function handleSearchKeyDown(e) {
        if (e.key === "ArrowDown") {
            e.preventDefault();
            setActiveIndex((i) => Math.min(i + 1, flatResults.length - 1));
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActiveIndex((i) => Math.max(i - 1, 0));
        } else if (e.key === "Enter" && activeIndex >= 0) {
            e.preventDefault();
            const item = flatResults[activeIndex];
            if (item) {
                router.push(item.href);
                setSearchOpen(false);
                setSearchQuery("");
                inputRef.current?.blur();
            }
        }
    }

    const initials = initialsOf(user.name, user.email);

    const pageLabel = pathname
        .split("/")
        .filter(Boolean)
        .slice(1)
        .map((s) => s.replace(/-/g, " "))
        .join(" / ");

    return (
        <UserProvider user={user}>

            <div className="flex min-h-screen bg-[#F7F8FB]">
                {/* Mobile backdrop */}
                <div
                    onClick={() => setOpen(false)}
                    className={`
                    fixed inset-0 z-30 bg-slate-900/60 backdrop-blur-sm
                    transition-opacity duration-200 md:hidden
                    ${open ? "opacity-100" : "pointer-events-none opacity-0"}
                `}
                    aria-hidden="true"
                />

                {/* Sidebar */}
                <aside
                    className={`
                    fixed inset-y-0 left-0 z-40 flex h-screen w-[272px] shrink-0 flex-col
                    bg-slate-950 text-slate-300
                    border-r border-white/[0.06]
                    shadow-[0_0_0_1px_rgba(255,255,255,0.02),0_20px_50px_-12px_rgba(0,0,0,0.5)]
                    transition-transform duration-200 ease-out
                    md:sticky md:top-0 md:translate-x-0
                    ${open ? "translate-x-0" : "-translate-x-full"}
                `}
                >
                    {/* Brand / workspace switcher */}
                    <div className="relative px-5 pb-5 pt-6">
                        <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-indigo-500/10 to-transparent" />
                        <div className="relative" ref={wsRef}>
                            <button
                                type="button"
                                onClick={() => setWsOpen((v) => !v)}
                                aria-haspopup="menu"
                                aria-expanded={wsOpen}
                                className="flex w-full items-center gap-3 rounded-xl bg-white/[0.03] p-2.5 text-left ring-1 ring-inset ring-white/[0.06] transition-colors hover:bg-white/[0.06]"
                            >
                                <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 text-sm font-bold text-white shadow-lg shadow-indigo-900/50 ring-1 ring-white/10">
                                    <currentWs.icon className="h-5 w-5" />
                                    <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-slate-950 bg-emerald-500" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-semibold leading-tight text-white">
                                        {currentWs.label}
                                    </p>
                                    <p className="truncate text-[11px] text-slate-400">
                                        {user.tenant_name || "Workspace"}
                                    </p>
                                </div>
                                <ChevronDown
                                    className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${wsOpen ? "rotate-180" : ""
                                        }`}
                                />
                            </button>

                            {wsOpen && (
                                <div
                                    role="menu"
                                    className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-white/[0.08] bg-slate-900 shadow-2xl ring-1 ring-black/40"
                                >
                                    <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                                        Switch workspace
                                    </p>
                                    <div className="p-1">
                                        {WORKSPACES.map((ws) => {
                                            const Icon = ws.icon;
                                            const active = ws.key === currentWs.key;
                                            return (
                                                <Link
                                                    key={ws.key}
                                                    href={ws.href}
                                                    onClick={() => setWsOpen(false)}
                                                    className={`flex items-center gap-3 rounded-lg px-2.5 py-2 transition-colors ${active
                                                            ? "bg-indigo-500/15 text-white ring-1 ring-inset ring-indigo-500/30"
                                                            : "text-slate-300 hover:bg-white/[0.05] hover:text-white"
                                                        }`}
                                                >
                                                    <div
                                                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${active
                                                                ? "bg-indigo-500/20 text-indigo-300"
                                                                : "bg-white/[0.04] text-slate-400"
                                                            }`}
                                                    >
                                                        <Icon className="h-4 w-4" />
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <p className="truncate text-sm font-medium">
                                                            {ws.label}
                                                        </p>
                                                        <p className="truncate text-[11px] text-slate-500">
                                                            {ws.description}
                                                        </p>
                                                    </div>
                                                    {active && (
                                                        <Check className="h-4 w-4 shrink-0 text-indigo-400" />
                                                    )}
                                                </Link>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Mobile close */}
                        <button
                            onClick={() => setOpen(false)}
                            className="absolute right-3 top-6 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/5 hover:text-white md:hidden"
                            aria-label="Close sidebar"
                        >
                            <X className="h-5 w-5" />
                        </button>
                    </div>

                    {/* Nav */}
                    <nav className="flex-1 overflow-y-auto px-3 py-2">
                        <p className="px-3 pb-2 pt-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                            Workspace
                        </p>
                        <div onClick={() => setOpen(false)}>
                            <SidebarNav />
                        </div>
                    </nav>

                    {/* User footer */}
                    <div className="border-t border-white/[0.06] p-3">
                        <Link
                            href="/dashboard/settings"
                            className="group flex items-center gap-3 rounded-xl bg-white/[0.03] p-3 ring-1 ring-inset ring-white/[0.06] transition-colors hover:bg-white/[0.05]"
                        >
                            <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-slate-600 to-slate-700 text-xs font-semibold text-white ring-1 ring-white/10">
                                {initials}
                                <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-slate-950 bg-emerald-500" />
                            </div>
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-medium text-slate-100">
                                    {user.name || user.email}
                                </p>
                                <p className="truncate text-[11px] capitalize text-slate-500">
                                    {user.role}
                                </p>
                            </div>
                        </Link>
                        <div className="mt-2">
                            <LogoutButton />
                        </div>
                    </div>
                </aside>

                {/* Main column */}
                <div className="flex min-w-0 flex-1 flex-col">
                    {/* Header */}
                    <header
                        className={`
                        sticky top-0 z-20 flex h-16 items-center gap-3
                        border-b px-4 transition-all duration-200 md:px-6
                        ${scrolled
                                ? "border-slate-200/80 bg-white/85 shadow-[0_1px_0_0_rgba(15,23,42,0.04),0_8px_24px_-12px_rgba(15,23,42,0.12)] backdrop-blur-xl"
                                : "border-transparent bg-[#F7F8FB]/80 backdrop-blur-xl"}
                    `}
                    >
                        {/* Hamburger */}
                        <button
                            onClick={() => setOpen(true)}
                            className="rounded-lg p-2 text-slate-600 transition-colors hover:bg-slate-100 md:hidden"
                            aria-label="Open sidebar"
                        >
                            <Menu className="h-5 w-5" />
                        </button>

                        {/* Breadcrumb */}
                        <div className="hidden min-w-0 flex-1 items-center gap-1.5 text-sm md:flex">
                            <span className="truncate font-medium text-slate-500">
                                {currentWs.label}
                            </span>
                            {pageLabel && (
                                <>
                                    <span className="text-slate-300">/</span>
                                    <span className="truncate font-semibold capitalize text-slate-900">
                                        {pageLabel}
                                    </span>
                                </>
                            )}
                        </div>

                        {/* Search ── FUNCTIONAL ── */}
                        <div
                            ref={searchRef}
                            className="relative flex-1 max-w-md lg:max-w-sm"
                        >
                            <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <input
                                ref={inputRef}
                                id="global-search"
                                type="search"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                onFocus={() => setSearchOpen(true)}
                                onKeyDown={handleSearchKeyDown}
                                placeholder="Search leads, tasks, people…"
                                className="h-9 w-full rounded-lg border border-slate-200 bg-white/70 pl-9 pr-10 text-sm text-slate-700 placeholder:text-slate-400 shadow-sm outline-none transition-all focus:border-indigo-300 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                            />
                            {searchQuery ? (
                                <button
                                    onClick={() => {
                                        setSearchQuery("");
                                        setResults(null);
                                        inputRef.current?.focus();
                                    }}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                                    aria-label="Clear search"
                                >
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            ) : (
                                <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 items-center gap-0.5 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 sm:flex">
                                    <Command className="h-2.5 w-2.5" />K
                                </kbd>
                            )}

                            {/* Search dropdown */}
                            {searchOpen && searchQuery.trim().length >= 2 && (
                                <div className="absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl ring-1 ring-black/5">
                                    {searching && !results ? (
                                        <div className="flex items-center justify-center gap-2 px-4 py-6 text-sm text-slate-500">
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                            Searching…
                                        </div>
                                    ) : flatResults.length === 0 ? (
                                        <div className="px-4 py-6 text-center">
                                            <p className="text-sm font-medium text-slate-700">
                                                No results for &ldquo;{searchQuery}&rdquo;
                                            </p>
                                            <p className="mt-1 text-xs text-slate-500">
                                                Try searching for a lead, task, or team member.
                                            </p>
                                        </div>
                                    ) : (
                                        <SearchResults
                                            results={results}
                                            flatResults={flatResults}
                                            activeIndex={activeIndex}
                                            onHover={setActiveIndex}
                                            onSelect={(item) => {
                                                router.push(item.href);
                                                setSearchOpen(false);
                                                setSearchQuery("");
                                                inputRef.current?.blur();
                                            }}
                                        />
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Right actions */}
                        <div className="ml-auto flex items-center gap-1.5 md:gap-2">
                            {/* Notifications */}
                            <button className="group relative rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700">
                                <Bell className="h-5 w-5" strokeWidth={1.8} />
                                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white ring-2 ring-[#F7F8FB]">
                                    3
                                </span>
                                <span className="pointer-events-none absolute right-0 top-full z-50 mt-1 hidden whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[11px] text-white shadow-lg group-hover:block">
                                    Notifications
                                </span>
                            </button>

                            <div className="h-6 w-px bg-slate-200" />

                            {/* Profile dropdown ── FUNCTIONAL ── */}
                            <div className="relative" ref={profileRef}>
                                <button
                                    onClick={() => setProfileOpen((v) => !v)}
                                    aria-haspopup="menu"
                                    aria-expanded={profileOpen}
                                    className="group flex items-center gap-2 rounded-lg p-1 pr-2 transition-colors hover:bg-slate-100"
                                >
                                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-[11px] font-semibold text-white shadow-sm ring-2 ring-white">
                                        {initials}
                                    </div>
                                    <ChevronDown
                                        className={`h-4 w-4 text-slate-400 transition-transform ${profileOpen ? "rotate-180" : "group-hover:translate-y-0.5"
                                            }`}
                                    />
                                </button>

                                {profileOpen && (
                                    <ProfileMenu
                                        user={user}
                                        initials={initials}
                                        onClose={() => setProfileOpen(false)}
                                    />
                                )}
                            </div>
                        </div>
                    </header>

                    {/* Page content */}
                    <main className="flex-1 overflow-x-hidden p-4 md:p-6 lg:p-8">
                        <div className="mx-auto max-w-7xl"><ToastProvider>{children}</ToastProvider></div>
                    </main>
                </div>
            </div>
        </UserProvider>
    );
}

/* ──────────────────────────────────────────────────────────────
   Search Results
   ────────────────────────────────────────────────────────────── */
function SearchResults({ results, flatResults, activeIndex, onHover, onSelect }) {
    return (
        <div className="max-h-[400px] overflow-y-auto">
            {results.leads.length > 0 && (
                <div>
                    <p className="sticky top-0 z-10 bg-slate-50 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        Leads
                    </p>
                    {results.leads.map((l) => {
                        const flat = flatResults.find(
                            (f) => f.type === "lead" && f.id === l.id
                        );
                        const idx = flatResults.indexOf(flat);
                        const active = idx === activeIndex;
                        const initials = `${l.first_name?.[0] || ""}${l.last_name?.[0] || ""}`.toUpperCase() || "?";
                        return (
                            <button
                                key={l.id}
                                onClick={() => onSelect(flat)}
                                onMouseEnter={() => onHover(idx)}
                                className={`flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors ${active ? "bg-indigo-50" : "hover:bg-slate-50"
                                    }`}
                            >
                                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-[10px] font-semibold text-white">
                                    {initials}
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-medium text-slate-900">
                                        {flat.title}
                                    </p>
                                    <p className="truncate text-[11px] text-slate-500">
                                        {flat.subtitle}
                                    </p>
                                </div>
                                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                            </button>
                        );
                    })}
                </div>
            )}

            {results.tasks.length > 0 && (
                <div>
                    <p className="sticky top-0 z-10 bg-slate-50 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        Tasks
                    </p>
                    {results.tasks.map((t) => {
                        const flat = flatResults.find(
                            (f) => f.type === "task" && f.id === t.id
                        );
                        const idx = flatResults.indexOf(flat);
                        const active = idx === activeIndex;
                        return (
                            <button
                                key={t.id}
                                onClick={() => onSelect(flat)}
                                onMouseEnter={() => onHover(idx)}
                                className={`flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors ${active ? "bg-indigo-50" : "hover:bg-slate-50"
                                    }`}
                            >
                                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                                    <CheckSquare className="h-3.5 w-3.5" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-medium text-slate-900">
                                        {flat.title}
                                    </p>
                                    <p className="truncate text-[11px] text-slate-500">
                                        {flat.subtitle}
                                    </p>
                                </div>
                                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                            </button>
                        );
                    })}
                </div>
            )}

            {results.users.length > 0 && (
                <div>
                    <p className="sticky top-0 z-10 bg-slate-50 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        Team
                    </p>
                    {results.users.map((u) => {
                        const flat = flatResults.find(
                            (f) => f.type === "user" && f.id === u.id
                        );
                        const idx = flatResults.indexOf(flat);
                        const active = idx === activeIndex;
                        const initials = initialsOf(u.name, u.email);
                        return (
                            <button
                                key={u.id}
                                onClick={() => onSelect(flat)}
                                onMouseEnter={() => onHover(idx)}
                                className={`flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors ${active ? "bg-indigo-50" : "hover:bg-slate-50"
                                    }`}
                            >
                                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-600 text-[10px] font-semibold text-white">
                                    {initials}
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-medium text-slate-900">
                                        {flat.title}
                                    </p>
                                    <p className="truncate text-[11px] text-slate-500">
                                        {u.role}
                                    </p>
                                </div>
                                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                            </button>
                        );
                    })}
                </div>
            )}

            <div className="sticky bottom-0 border-t border-slate-100 bg-slate-50 px-3 py-1.5 text-[10px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                    <kbd className="rounded border border-slate-300 bg-white px-1 text-[9px]">↑↓</kbd>
                    navigate
                </span>
                <span className="mx-1.5 text-slate-300">·</span>
                <span className="inline-flex items-center gap-1">
                    <kbd className="rounded border border-slate-300 bg-white px-1 text-[9px]">↵</kbd>
                    open
                </span>
                <span className="mx-1.5 text-slate-300">·</span>
                <span className="inline-flex items-center gap-1">
                    <kbd className="rounded border border-slate-300 bg-white px-1 text-[9px]">esc</kbd>
                    close
                </span>
            </div>
        </div>
    );
}

/* ──────────────────────────────────────────────────────────────
   Profile Menu
   ────────────────────────────────────────────────────────────── */
function ProfileMenu({ user, initials, onClose }) {
    const router = useRouter();

    const items = [
        {
            href: "/dashboard/settings",
            label: "Account settings",
            description: "Profile & preferences",
            icon: UserIcon,
        },
        {
            href: "/dashboard/settings/pipeline",
            label: "Pipeline settings",
            description: "Stages & flow",
            icon: Building2,
        },
        {
            href: "/dashboard/team",
            label: "Team",
            description: "Members & roles",
            icon: UsersIcon,
        },
        {
            href: "/dashboard/settings/billing",
            label: "Billing",
            description: "Plan & subscriptions",
            icon: CreditCard,
        },
    ];

    async function handleLogout() {
        await fetch("/api/auth/logout", { method: "POST" });
        router.push("/login");
        router.refresh();
    }

    return (
        <div
            role="menu"
            className="absolute right-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl ring-1 ring-black/5"
        >
            {/* User card */}
            <div className="flex items-center gap-3 border-b border-slate-100 p-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-sm font-bold text-white shadow-sm">
                    {initials}
                </div>
                <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">
                        {user.name || "Unnamed"}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                        {user.email}
                    </p>
                    <div className="mt-1 flex items-center gap-1.5">
                        <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                            {user.role}
                        </span>
                        {user.tenant_name && (
                            <span className="truncate text-[10px] text-slate-500">
                                {user.tenant_name}
                            </span>
                        )}
                    </div>
                </div>
            </div>

            {/* Menu items */}
            <div className="py-1">
                {items.map((item) => {
                    const Icon = item.icon;
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            onClick={onClose}
                            className="flex items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-slate-50"
                        >
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                                <Icon className="h-4 w-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium text-slate-900">
                                    {item.label}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                    {item.description}
                                </p>
                            </div>
                        </Link>
                    );
                })}
            </div>

            {/* Logout */}
            <div className="border-t border-slate-100 p-1">
                <button
                    onClick={handleLogout}
                    className="flex w-full items-center gap-3 rounded-lg px-4 py-2 text-left text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50"
                >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                        <LogOut className="h-4 w-4" />
                    </div>
                    Sign out
                </button>
            </div>
        </div>
    );
}