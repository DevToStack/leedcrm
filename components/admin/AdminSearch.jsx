// components/admin/AdminSearch.jsx
"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
    Search,
    Building2,
    Users,
    Target,
    Handshake,
    Receipt,
    ArrowRight,
    X,
    Loader2,
} from "lucide-react";
import { useDebounce } from "@/lib/use-debounce";

const GROUPS = [
    { key: "tenants", label: "Tenants", icon: Building2, href: "/admin/tenants" },
    { key: "users", label: "Users", icon: Users, href: "/admin/users" },
    { key: "leads", label: "Leads", icon: Target, href: "/admin/leads" },
    { key: "affiliates", label: "Affiliates", icon: Handshake, href: "/admin/affiliates" },
    { key: "payments", label: "Payments", icon: Receipt, href: "/admin/payment-orders" },
];

function resultLabel(group, item) {
    switch (group) {
        case "tenants":
            return { title: item.name, sub: item.slug };
        case "users":
            return { title: item.name, sub: item.email };
        case "leads":
            return {
                title:
                    [item.first_name, item.last_name].filter(Boolean).join(" ") ||
                    item.email,
                sub: item.company || item.email,
            };
        case "affiliates":
            return { title: item.user_name, sub: item.referral_code };
        case "payments":
            return { title: item.order_id, sub: item.tenant_name };
        default:
            return { title: String(item.id), sub: "" };
    }
}

export default function AdminSearch() {
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [results, setResults] = useState(null);
    const [loading, setLoading] = useState(false);
    const [activeIndex, setActiveIndex] = useState(0);
    const inputRef = useRef(null);
    const debounced = useDebounce(query, 300);

    // Cmd/Ctrl+K opens the palette
    useEffect(() => {
        function onKey(e) {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
                e.preventDefault();
                setOpen((o) => !o);
            }
            if (e.key === "Escape") setOpen(false);
        }
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, []);

    // Focus input when opened
    useEffect(() => {
        if (open) setTimeout(() => inputRef.current?.focus(), 0);
        else {
            setQuery("");
            setResults(null);
            setActiveIndex(0);
        }
    }, [open]);

    // Fetch on debounced query
    useEffect(() => {
        if (!open) return;
        if (debounced.trim().length < 2) {
            setResults(null);
            return;
        }
        let cancelled = false;
        setLoading(true);
        fetch(`/api/admin/search?q=${encodeURIComponent(debounced.trim())}`)
            .then((r) => r.json())
            .then((json) => {
                if (cancelled) return;
                if (json.success) setResults(json.data);
                else setResults(null);
            })
            .catch(() => !cancelled && setResults(null))
            .finally(() => !cancelled && setLoading(false));
        return () => {
            cancelled = true;
        };
    }, [debounced, open]);

    // Build flat list for keyboard nav
    const flat = [];
    if (results) {
        for (const g of GROUPS) {
            for (const item of results[g.key] || []) {
                flat.push({ group: g, item });
            }
        }
    }

    function navigate(entry) {
        const { group, item } = entry;
        // Prefill the target page's search with the result's identifier
        const label = resultLabel(group.key, item);
        const q = encodeURIComponent(label.title || "");
        router.push(`${group.href}?q=${q}`);
        setOpen(false);
    }

    function onKeyDown(e) {
        if (!flat.length) return;
        if (e.key === "ArrowDown") {
            e.preventDefault();
            setActiveIndex((i) => (i + 1) % flat.length);
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActiveIndex((i) => (i - 1 + flat.length) % flat.length);
        } else if (e.key === "Enter") {
            e.preventDefault();
            navigate(flat[activeIndex]);
        }
    }

    const hasQuery = debounced.trim().length >= 2;
    const totalResults = flat.length;

    return (
        <>
            {/* Trigger button in the header */}
            <button
                onClick={() => setOpen(true)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-md border border-white/10 bg-white/[0.03] text-sm text-neutral-400 hover:text-white hover:bg-white/[0.06] transition-colors"
            >
                <Search className="h-4 w-4" />
                <span className="hidden sm:inline">Search…</span>
                <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-white/10 text-[10px] text-neutral-500">
                    ⌘K
                </kbd>
            </button>

            {open && (
                <div
                    className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4"
                    onClick={() => setOpen(false)}
                >
                    {/* Backdrop */}
                    <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />

                    {/* Panel */}
                    <div
                        className="relative w-full max-w-2xl bg-[#0a0a0a] border border-white/10 rounded-xl shadow-2xl overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Input row */}
                        <div className="flex items-center gap-3 px-4 py-3 border-b border-white/10">
                            <Search className="h-4 w-4 text-neutral-500 shrink-0" />
                            <input
                                ref={inputRef}
                                value={query}
                                onChange={(e) => {
                                    setQuery(e.target.value);
                                    setActiveIndex(0);
                                }}
                                onKeyDown={onKeyDown}
                                placeholder="Search tenants, users, leads, affiliates, payments…"
                                className="flex-1 bg-transparent text-sm text-white placeholder:text-neutral-600 focus:outline-none"
                            />
                            {loading && (
                                <Loader2 className="h-4 w-4 text-neutral-500 animate-spin" />
                            )}
                            {query && !loading && (
                                <button
                                    onClick={() => setQuery("")}
                                    className="p-1 rounded hover:bg-white/10 text-neutral-500"
                                >
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            )}
                            <kbd className="px-1.5 py-0.5 rounded border border-white/10 text-[10px] text-neutral-500">
                                ESC
                            </kbd>
                        </div>

                        {/* Results */}
                        <div className="max-h-[60vh] overflow-y-auto">
                            {!hasQuery ? (
                                <div className="px-4 py-8 text-center text-sm text-neutral-500">
                                    Type at least 2 characters to search…
                                </div>
                            ) : loading && !results ? (
                                <div className="px-4 py-8 text-center text-sm text-neutral-500">
                                    Searching…
                                </div>
                            ) : totalResults === 0 ? (
                                <div className="px-4 py-8 text-center text-sm text-neutral-500">
                                    No results for{" "}
                                    <span className="text-neutral-300">
                                        "{debounced}"
                                    </span>
                                </div>
                            ) : (
                                GROUPS.map((g) => {
                                    const items = results?.[g.key] || [];
                                    if (!items.length) return null;
                                    const Icon = g.icon;
                                    return (
                                        <div key={g.key} className="py-2">
                                            <div className="px-4 py-1 flex items-center gap-2 text-[11px] uppercase tracking-wider text-neutral-500">
                                                <Icon className="h-3 w-3" />
                                                {g.label}
                                            </div>
                                            {items.map((item) => {
                                                const entry = { group: g, item };
                                                const idx = flat.indexOf(entry);
                                                const active = idx === activeIndex;
                                                const { title, sub } =
                                                    resultLabel(g.key, item);
                                                return (
                                                    <button
                                                        key={`${g.key}-${item.id}`}
                                                        onMouseEnter={() =>
                                                            setActiveIndex(idx)
                                                        }
                                                        onClick={() =>
                                                            navigate(entry)
                                                        }
                                                        className={`w-full px-4 py-2 flex items-center gap-3 text-left transition-colors ${active
                                                                ? "bg-white/[0.08]"
                                                                : "hover:bg-white/[0.04]"
                                                            }`}
                                                    >
                                                        <div className="flex-1 min-w-0">
                                                            <p className="text-sm text-neutral-100 truncate">
                                                                {title}
                                                            </p>
                                                            {sub && (
                                                                <p className="text-[11px] text-neutral-500 truncate">
                                                                    {sub}
                                                                </p>
                                                            )}
                                                        </div>
                                                        <ArrowRight
                                                            className={`h-3.5 w-3.5 shrink-0 ${active
                                                                    ? "text-neutral-300"
                                                                    : "text-neutral-600"
                                                                }`}
                                                        />
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    );
                                })
                            )}
                        </div>

                        {/* Footer */}
                        <div className="px-4 py-2 border-t border-white/10 flex items-center justify-between text-[11px] text-neutral-500">
                            <div className="flex items-center gap-3">
                                <span className="flex items-center gap-1">
                                    <kbd className="px-1 rounded border border-white/10">
                                        ↑
                                    </kbd>
                                    <kbd className="px-1 rounded border border-white/10">
                                        ↓
                                    </kbd>
                                    navigate
                                </span>
                                <span className="flex items-center gap-1">
                                    <kbd className="px-1 rounded border border-white/10">
                                        ↵
                                    </kbd>
                                    open
                                </span>
                            </div>
                            {totalResults > 0 && (
                                <span>{totalResults} result{totalResults === 1 ? "" : "s"}</span>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}