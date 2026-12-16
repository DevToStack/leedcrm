"use client";

import { useEffect, useState, useCallback } from "react";
import PageHeader from "@/components/PageHeader";
import {
    Plus,
    Tag as TagIcon,
    Palette,
    Loader2,
    RefreshCw,
    X,
    Trash2,
    Hash,
} from "lucide-react";

const DEFAULT_COLOR = "#6366f1";
const COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

const SWATCHES = [
    "#6366f1", // indigo
    "#8b5cf6", // violet
    "#ec4899", // pink
    "#ef4444", // red
    "#f97316", // orange
    "#eab308", // yellow
    "#22c55e", // green
    "#14b8a6", // teal
    "#0ea5e9", // sky
    "#64748b", // slate
];

function safeColor(c) {
    return COLOR_RE.test(c || "") ? c : DEFAULT_COLOR;
}

export default function TagsPage() {
    const [tags, setTags] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [name, setName] = useState("");
    const [color, setColor] = useState(DEFAULT_COLOR);
    const [saving, setSaving] = useState(false);

    const load = useCallback(async () => {
        try {
            setLoading(true);
            setError("");
            const res = await fetch("/api/tags", { cache: "no-store" });
            const data = await res.json();
            if (!data.success) throw new Error("Failed to load tags");
            setTags(data.tags || []);
        } catch (e) {
            setError(e.message || "Failed to load tags");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    async function addTag(e) {
        e.preventDefault();
        const clean = name.trim();
        if (!clean) return;
        if (!COLOR_RE.test(color)) {
            setError("Invalid color value.");
            return;
        }
        try {
            setSaving(true);
            setError("");
            const res = await fetch("/api/tags", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: clean, color }),
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.message || "Failed to add tag");
            setName("");
            setColor(DEFAULT_COLOR);
            await load();
        } catch (e) {
            setError(e.message);
        } finally {
            setSaving(false);
        }
    }

    async function removeTag(tag) {
        if (!window.confirm(`Delete tag "${tag.name}"?`)) return;
        try {
            setError("");
            const res = await fetch(`/api/tags/${tag.id}`, { method: "DELETE" });
            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                throw new Error(data.message || "Failed to delete tag");
            }
            await load();
        } catch (e) {
            setError(e.message);
        }
    }

    return (
        <div className="space-y-6">
            <PageHeader
                title="Tags"
                description="Color-coded labels to organize and filter your leads."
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

            <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
                {/* ── Left: create + list ── */}
                <div className="space-y-6">
                    {/* Create form */}
                    <form
                        onSubmit={addTag}
                        className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]"
                    >
                        <div className="mb-4 flex items-center gap-2">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 ring-1 ring-indigo-100">
                                <Plus className="h-4 w-4 text-indigo-600" />
                            </div>
                            <div>
                                <h2 className="text-sm font-semibold text-slate-900">
                                    Create a tag
                                </h2>
                                <p className="text-xs text-slate-500">
                                    Tags can be applied to any lead.
                                </p>
                            </div>
                        </div>

                        <div className="space-y-4">
                            {/* Name */}
                            <div>
                                <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    Name
                                </label>
                                <div className="relative">
                                    <Hash className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                    <input
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        placeholder="e.g. VIP, Hot lead, Event 2026"
                                        maxLength={50}
                                        className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50/60 pl-9 pr-3 text-sm text-slate-700 placeholder:text-slate-400 outline-none transition-all focus:border-indigo-300 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                                    />
                                </div>
                            </div>

                            {/* Color */}
                            <div>
                                <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    Color
                                </label>
                                <div className="flex flex-wrap items-center gap-1.5">
                                    {SWATCHES.map((c) => {
                                        const active = color.toLowerCase() === c.toLowerCase();
                                        return (
                                            <button
                                                key={c}
                                                type="button"
                                                onClick={() => setColor(c)}
                                                aria-label={`Select color ${c}`}
                                                className={`h-8 w-8 rounded-lg ring-offset-2 transition-all ${active
                                                        ? "ring-2 ring-slate-900"
                                                        : "hover:scale-110"
                                                    }`}
                                                style={{ backgroundColor: c }}
                                            />
                                        );
                                    })}
                                    <label
                                        className="relative ml-1 flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                                        title="Custom color"
                                    >
                                        <Palette className="h-3.5 w-3.5" />
                                        Custom
                                        <input
                                            type="color"
                                            value={color}
                                            onChange={(e) => setColor(e.target.value)}
                                            className="absolute inset-0 cursor-pointer opacity-0"
                                        />
                                    </label>
                                </div>
                                <p className="mt-2 font-mono text-[11px] uppercase text-slate-400">
                                    {color}
                                </p>
                            </div>

                            <div className="flex justify-end pt-1">
                                <button
                                    type="submit"
                                    disabled={saving || !name.trim()}
                                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white shadow-sm transition-all hover:bg-slate-800 active:scale-[0.98] disabled:opacity-50"
                                >
                                    {saving ? (
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                        <Plus className="h-4 w-4" />
                                    )}
                                    Add tag
                                </button>
                            </div>
                        </div>
                    </form>

                    {/* List */}
                    <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                            <div>
                                <h2 className="text-sm font-semibold text-slate-900">
                                    All tags
                                </h2>
                                <p className="mt-0.5 text-xs text-slate-500">
                                    {tags.length} tag{tags.length === 1 ? "" : "s"} in your workspace
                                </p>
                            </div>
                        </div>

                        {loading ? (
                            <TagsSkeleton />
                        ) : tags.length === 0 ? (
                            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-indigo-50">
                                    <TagIcon className="h-6 w-6 text-indigo-500" />
                                </div>
                                <p className="mt-4 text-base font-semibold text-slate-900">
                                    No tags yet
                                </p>
                                <p className="mt-1 max-w-sm text-sm text-slate-500">
                                    Create a tag above to start labeling your leads.
                                </p>
                            </div>
                        ) : (
                            <ul className="divide-y divide-slate-100">
                                {tags.map((t) => {
                                    const c = safeColor(t.color);
                                    return (
                                        <li
                                            key={t.id}
                                            className="group flex items-center gap-3 px-5 py-3 transition-colors hover:bg-slate-50/60"
                                        >
                                            <div
                                                className="h-8 w-1 shrink-0 rounded-full"
                                                style={{ backgroundColor: c }}
                                            />
                                            <span
                                                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
                                                style={{
                                                    backgroundColor: `${c}15`,
                                                    color: c,
                                                    boxShadow: `inset 0 0 0 1px ${c}30`,
                                                }}
                                            >
                                                <span
                                                    className="h-1.5 w-1.5 rounded-full"
                                                    style={{ backgroundColor: c }}
                                                />
                                                {t.name}
                                            </span>
                                            <div className="ml-auto flex items-center gap-2">
                                                <span className="hidden font-mono text-[11px] uppercase text-slate-400 sm:inline">
                                                    {c}
                                                </span>
                                                <button
                                                    onClick={() => removeTag(t)}
                                                    title="Delete tag"
                                                    aria-label={`Delete ${t.name}`}
                                                    className="rounded-lg p-1.5 text-slate-400 opacity-0 transition-all hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </button>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </div>
                </div>

                {/* ── Right: preview ── */}
                <aside className="hidden lg:block">
                    <div className="sticky top-6 space-y-4">
                        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_0_0_rgba(15,23,42,0.03),0_8px_24px_-16px_rgba(15,23,42,0.12)]">
                            <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-400">
                                Preview
                            </p>

                            <div className="rounded-xl bg-slate-50/70 p-4">
                                <p className="text-xs text-slate-500">How it will look on a lead</p>
                                <div className="mt-3 flex items-start gap-3">
                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-xs font-semibold text-white shadow-sm">
                                        JD
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm font-semibold text-slate-900">
                                            Jane Doe
                                        </p>
                                        <p className="text-xs text-slate-500">
                                            Acme Corp · jane@acme.com
                                        </p>
                                        <div className="mt-2 flex flex-wrap gap-1">
                                            <span
                                                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                                                style={{
                                                    backgroundColor: `${color}15`,
                                                    color,
                                                    boxShadow: `inset 0 0 0 1px ${color}30`,
                                                }}
                                            >
                                                <span
                                                    className="h-1.5 w-1.5 rounded-full"
                                                    style={{ backgroundColor: color }}
                                                />
                                                {name.trim() || "Tag name"}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="mt-4 rounded-xl bg-slate-50/70 p-4">
                                <p className="mb-2 text-xs text-slate-500">
                                    Tag color
                                </p>
                                <div className="flex items-center gap-2">
                                    <div
                                        className="h-6 w-6 rounded-md"
                                        style={{ backgroundColor: color }}
                                    />
                                    <span className="font-mono text-xs uppercase text-slate-600">
                                        {color}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="rounded-2xl border border-slate-200/70 bg-white p-5">
                            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-400">
                                Tips
                            </p>
                            <ul className="space-y-2 text-xs text-slate-500">
                                <li className="flex gap-2">
                                    <span className="text-indigo-500">•</span>
                                    Keep names short — 1–2 words works best.
                                </li>
                                <li className="flex gap-2">
                                    <span className="text-indigo-500">•</span>
                                    Reuse colors by meaning (e.g. red = hot lead).
                                </li>
                                <li className="flex gap-2">
                                    <span className="text-indigo-500">•</span>
                                    Tags can be combined for compound filters.
                                </li>
                            </ul>
                        </div>
                    </div>
                </aside>
            </div>
        </div>
    );
}

/* ──────────────────────────────────────────────────────────────
   Skeleton
   ────────────────────────────────────────────────────────────── */
function TagsSkeleton() {
    return (
        <ul className="divide-y divide-slate-100">
            {Array.from({ length: 5 }).map((_, i) => (
                <li key={i} className="flex items-center gap-3 px-5 py-3">
                    <div className="h-8 w-1 animate-pulse rounded-full bg-slate-200" />
                    <div className="h-6 w-24 animate-pulse rounded-full bg-slate-200" />
                    <div className="ml-auto h-4 w-16 animate-pulse rounded bg-slate-100" />
                </li>
            ))}
        </ul>
    );
}