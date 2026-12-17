"use client";

import { useEffect, useRef, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
    ArrowLeft,
    Upload,
    FileText,
    FileSpreadsheet,
    X,
    CheckCircle2,
    XCircle,
    AlertTriangle,
    Loader2,
    Download,
    RefreshCw,
    ChevronDown,
} from "lucide-react";
import ConfirmDialog from "@/components/ConfirmDialog";
import { useToast } from "@/components/Toast";

const ACCEPT = ".csv,.xlsx,.xls";
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_ROWS = 2000;

export default function ImportLeadsPage() {
    const router = useRouter();
    const toast = useToast();

    const [file, setFile] = useState(null);
    const [dragging, setDragging] = useState(false);
    const [pipelines, setPipelines] = useState([]);
    const [defaultPipelineId, setDefaultPipelineId] = useState("");
    const [loadingPipelines, setLoadingPipelines] = useState(true);

    const [validating, setValidating] = useState(false);
    const [report, setReport] = useState(null);
    const [error, setError] = useState("");

    const [confirmImport, setConfirmImport] = useState(false);
    const [importing, setImporting] = useState(false);
    const [result, setResult] = useState(null);

    const inputRef = useRef(null);

    useEffect(() => {
        fetch("/api/pipelines", { cache: "no-store" })
            .then((r) => r.json())
            .then((d) => {
                const list = d.pipelines || [];
                setPipelines(list);
                const def = list.find((p) => p.is_default) || list[0];
                if (def) setDefaultPipelineId(String(def.id));
            })
            .catch(() => { })
            .finally(() => setLoadingPipelines(false));
    }, []);

    function pickFile(f) {
        setError("");
        setResult(null);
        setReport(null);
        if (!f) return;
        if (f.size > MAX_FILE_BYTES) {
            setError(`File is too large (max ${MAX_FILE_BYTES / 1024 / 1024} MB).`);
            return;
        }
        const name = f.name.toLowerCase();
        if (!/\.(csv|xlsx|xls)$/.test(name)) {
            setError("Unsupported file type. Please upload a .csv, .xlsx, or .xls file.");
            return;
        }
        setFile(f);
    }

    async function validate() {
        if (!file) return;
        if (!defaultPipelineId) {
            setError("Please select a default pipeline first.");
            return;
        }
        setValidating(true);
        setError("");
        try {
            const fd = new FormData();
            fd.append("file", file);
            fd.append("pipeline_id", defaultPipelineId);
            const res = await fetch("/api/leads/import?dryRun=1", {
                method: "POST",
                body: fd,
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || json.success === false) {
                throw new Error(json.message || "Validation failed");
            }
            setReport(json);
            if (json.summary.valid === 0) {
                toast.info("No valid rows found — fix the errors and try again.");
            } else {
                toast.success(`Validated: ${json.summary.valid} of ${json.summary.total} rows are ready.`);
            }
        } catch (e) {
            setError(e.message || "Validation failed");
            toast.error(e.message || "Validation failed");
        } finally {
            setValidating(false);
        }
    }

    async function doImport() {
        if (!file || !report) return;
        setImporting(true);
        try {
            const fd = new FormData();
            fd.append("file", file);
            fd.append("pipeline_id", defaultPipelineId);
            const res = await fetch("/api/leads/import", {
                method: "POST",
                body: fd,
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || json.success === false) {
                throw new Error(json.message || "Import failed");
            }
            setResult(json);
            setConfirmImport(false);
            toast.success(`Imported ${json.summary.inserted} leads`);
        } catch (e) {
            setError(e.message || "Import failed");
            toast.error(e.message || "Import failed");
            setConfirmImport(false);
        } finally {
            setImporting(false);
        }
    }

    function reset() {
        setFile(null);
        setReport(null);
        setResult(null);
        setError("");
    }

    const summary = report?.summary || null;
    const rows = report?.rows || [];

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

            <div>
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                    Import leads
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                    Upload a CSV or Excel file. We&apos;ll validate every row before
                    anything is saved.
                </p>
            </div>

            {error && (
                <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    <span className="flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        {error}
                    </span>
                    <button
                        onClick={() => setError("")}
                        className="rounded p-1 hover:bg-rose-100"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>
            )}

            {/* Dropzone + pipeline select */}
            <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_0_0_rgba(15,23,42,0.03)]">
                <div className="grid gap-4 sm:grid-cols-[1fr_260px]">
                    <div
                        onDragOver={(e) => {
                            e.preventDefault();
                            setDragging(true);
                        }}
                        onDragLeave={() => setDragging(false)}
                        onDrop={(e) => {
                            e.preventDefault();
                            setDragging(false);
                            const f = e.dataTransfer.files?.[0];
                            if (f) pickFile(f);
                        }}
                        className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${dragging
                            ? "border-indigo-400 bg-indigo-50/60"
                            : file
                                ? "border-emerald-300 bg-emerald-50/40"
                                : "border-slate-200 bg-slate-50/40 hover:border-slate-300"
                            }`}
                    >
                        {file ? (
                            <>
                                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
                                    {/\.csv$/i.test(file.name) ? (
                                        <FileText className="h-5 w-5 text-indigo-600" />
                                    ) : (
                                        <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
                                    )}
                                </div>
                                <p className="mt-3 max-w-full truncate text-sm font-medium text-slate-900">
                                    {file.name}
                                </p>
                                <p className="mt-1 text-xs text-slate-500">
                                    {(file.size / 1024).toFixed(1)} KB
                                </p>
                                <button
                                    type="button"
                                    onClick={() => pickFile(null)}
                                    className="mt-3 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                                >
                                    <X className="h-3 w-3" /> Remove
                                </button>
                            </>
                        ) : (
                            <>
                                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
                                    <Upload className="h-5 w-5 text-slate-400" />
                                </div>
                                <p className="mt-3 text-sm font-medium text-slate-900">
                                    Drop a file here, or{" "}
                                    <button
                                        type="button"
                                        onClick={() => inputRef.current?.click()}
                                        className="text-indigo-600 hover:underline"
                                    >
                                        browse
                                    </button>
                                </p>
                                <p className="mt-1 text-xs text-slate-500">
                                    CSV, XLSX, or XLS · up to {MAX_FILE_BYTES / 1024 / 1024} MB ·{" "}
                                    {MAX_ROWS.toLocaleString()} rows max
                                </p>
                                <input
                                    ref={inputRef}
                                    type="file"
                                    accept={ACCEPT}
                                    className="hidden"
                                    onChange={(e) => pickFile(e.target.files?.[0] || null)}
                                />
                            </>
                        )}
                    </div>

                    <div className="space-y-2">
                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            Default pipeline
                        </label>
                        <div className="relative">
                            <select
                                value={defaultPipelineId}
                                onChange={(e) => setDefaultPipelineId(e.target.value)}
                                disabled={loadingPipelines}
                                className="h-10 w-full appearance-none rounded-lg border border-slate-200 bg-slate-50/60 px-3 pr-8 text-sm text-slate-700 outline-none transition-all focus:border-indigo-300 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 disabled:opacity-60"
                            >
                                {loadingPipelines ? (
                                    <option value="">Loading…</option>
                                ) : pipelines.length === 0 ? (
                                    <option value="">No pipelines</option>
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
                        <p className="text-[11px] leading-relaxed text-slate-500">
                            Used when a row doesn&apos;t have a{" "}
                            <code className="rounded bg-slate-100 px-1">pipeline_name</code>{" "}
                            column. Rows with a{" "}
                            <code className="rounded bg-slate-100 px-1">pipeline_name</code>{" "}
                            override this.
                        </p>
                        <a
                            href="/api/leads/import/template"
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:underline"
                        >
                            <Download className="h-3.5 w-3.5" /> Download CSV template
                        </a>
                    </div>
                </div>

                {/* Actions */}
                <div className="mt-5 flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                    <button
                        type="button"
                        onClick={reset}
                        disabled={validating || importing}
                        className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                    >
                        Reset
                    </button>
                    <button
                        type="button"
                        onClick={validate}
                        disabled={!file || validating || !defaultPipelineId}
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 text-sm font-medium text-white shadow-sm transition-all hover:bg-slate-800 active:scale-[0.98] disabled:opacity-50"
                    >
                        {validating ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                            <CheckCircle2 className="h-4 w-4" />
                        )}
                        Validate
                    </button>
                </div>
            </div>

            {/* Validation report */}
            {report && (
                <div className="space-y-4">
                    {/* Summary cards */}
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <SummaryCard
                            label="Total rows"
                            value={summary.total}
                            tone="slate"
                            icon={FileText}
                        />
                        <SummaryCard
                            label="Valid"
                            value={summary.valid}
                            tone="emerald"
                            icon={CheckCircle2}
                        />
                        <SummaryCard
                            label="Invalid"
                            value={summary.invalid}
                            tone="rose"
                            icon={XCircle}
                        />
                        <SummaryCard
                            label="Warnings"
                            value={summary.warnings}
                            tone="amber"
                            icon={AlertTriangle}
                        />
                    </div>

                    {/* Import CTA */}
                    {!result && summary.valid > 0 && (
                        <div className="flex flex-col gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex items-start gap-3">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-100">
                                    <CheckCircle2 className="h-4 w-4 text-indigo-600" />
                                </div>
                                <div>
                                    <p className="text-sm font-semibold text-slate-900">
                                        {summary.valid} row{summary.valid === 1 ? "" : "s"} ready to import
                                    </p>
                                    <p className="mt-0.5 text-xs text-slate-600">
                                        Invalid rows will be skipped. You can fix them and
                                        re-upload later.
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => setConfirmImport(true)}
                                disabled={importing}
                                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 text-sm font-medium text-white shadow-sm transition-all hover:bg-slate-800 active:scale-[0.98] disabled:opacity-50"
                            >
                                {importing ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                    <Upload className="h-4 w-4" />
                                )}
                                Import {summary.valid} lead{summary.valid === 1 ? "" : "s"}
                            </button>
                        </div>
                    )}

                    {/* Result banner */}
                    {result && (
                        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                            <div className="flex items-start gap-3">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-100">
                                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                                </div>
                                <div className="flex-1">
                                    <p className="text-sm font-semibold text-slate-900">
                                        Imported {result.summary.inserted} lead
                                        {result.summary.inserted === 1 ? "" : "s"}
                                    </p>
                                    {result.summary.failed > 0 && (
                                        <p className="mt-1 text-xs text-rose-600">
                                            {result.summary.failed} row
                                            {result.summary.failed === 1 ? "" : "s"} failed
                                            during insert.
                                        </p>
                                    )}
                                    <div className="mt-3 flex flex-wrap gap-2">
                                        <Link
                                            href="/dashboard/leads"
                                            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-medium text-white hover:bg-slate-800"
                                        >
                                            View leads
                                        </Link>
                                        <button
                                            onClick={reset}
                                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                        >
                                            <RefreshCw className="h-3.5 w-3.5" />
                                            Import another
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Row table */}
                    <RowTable rows={rows} />
                </div>
            )}

            <ConfirmDialog
                open={confirmImport}
                tone="default"
                title={`Import ${summary?.valid || 0} lead${summary?.valid === 1 ? "" : "s"}?`}
                description={`We'll create ${summary?.valid || 0} new lead${summary?.valid === 1 ? "" : "s"
                    } in your workspace. Invalid rows (${summary?.invalid || 0}) will be skipped.`}
                confirmLabel={importing ? "Importing…" : "Import"}
                loading={importing}
                onConfirm={doImport}
                onCancel={() => {
                    if (!importing) setConfirmImport(false);
                }}
            />
        </div>
    );
}

/* ────────────────────────────────────────────────────────────── */
const SUMMARY_TONES = {
    slate: { bg: "bg-slate-50", icon: "text-slate-600", ring: "ring-slate-200" },
    emerald: { bg: "bg-emerald-50", icon: "text-emerald-600", ring: "ring-emerald-200" },
    rose: { bg: "bg-rose-50", icon: "text-rose-600", ring: "ring-rose-200" },
    amber: { bg: "bg-amber-50", icon: "text-amber-600", ring: "ring-amber-200" },
};

function SummaryCard({ label, value, tone = "slate", icon: Icon }) {
    const t = SUMMARY_TONES[tone];
    return (
        <div className="rounded-xl border border-slate-200/70 bg-white p-4 shadow-[0_1px_0_0_rgba(15,23,42,0.03)]">
            <div className="flex items-center gap-2">
                <div
                    className={`flex h-8 w-8 items-center justify-center rounded-lg ${t.bg} ring-1 ${t.ring}`}
                >
                    <Icon className={`h-4 w-4 ${t.icon}`} />
                </div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    {label}
                </p>
            </div>
            <p className="mt-3 text-2xl font-bold tabular-nums text-slate-900">
                {value}
            </p>
        </div>
    );
}

function RowTable({ rows }) {
    const [showInvalidOnly, setShowInvalidOnly] = useState(false);
    const visible = useMemo(
        () => (showInvalidOnly ? rows.filter((r) => !r.ok) : rows),
        [rows, showInvalidOnly]
    );

    const invalidCount = rows.filter((r) => !r.ok).length;

    return (
        <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_1px_0_0_rgba(15,23,42,0.03)]">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
                <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                        Row-by-row results
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                        {visible.length} of {rows.length} row
                        {rows.length === 1 ? "" : "s"}
                    </p>
                </div>
                {invalidCount > 0 && (
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
                        <input
                            type="checkbox"
                            checked={showInvalidOnly}
                            onChange={(e) => setShowInvalidOnly(e.target.checked)}
                            className="h-3.5 w-3.5 rounded border-slate-300 text-slate-900 focus:ring-slate-500"
                        />
                        Show invalid only
                    </label>
                )}
            </div>

            <div className="max-h-[480px] overflow-auto">
                <table className="w-full min-w-[760px] text-sm">
                    <thead className="sticky top-0 bg-slate-50/80 backdrop-blur">
                        <tr className="text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            <th className="px-4 py-2.5">#</th>
                            <th className="px-4 py-2.5">Status</th>
                            <th className="px-4 py-2.5">Name</th>
                            <th className="px-4 py-2.5">Email</th>
                            <th className="px-4 py-2.5">Pipeline / Stage</th>
                            <th className="px-4 py-2.5">Issues</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {visible.map((r) => {
                            const d = r.data;
                            const name =
                                [d.first_name, d.last_name].filter(Boolean).join(" ") ||
                                "—";
                            return (
                                <tr
                                    key={r.rowNumber}
                                    className={
                                        r.ok ? "hover:bg-slate-50/60" : "bg-rose-50/30 hover:bg-rose-50/60"
                                    }
                                >
                                    <td className="px-4 py-2.5 align-top text-xs text-slate-400 tabular-nums">
                                        {r.rowNumber}
                                    </td>
                                    <td className="px-4 py-2.5 align-top">
                                        {r.ok ? (
                                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                                                <CheckCircle2 className="h-3 w-3" />
                                                OK
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-inset ring-rose-200">
                                                <XCircle className="h-3 w-3" />
                                                Skip
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-4 py-2.5 align-top text-xs text-slate-700">
                                        <span className="block truncate max-w-[180px]">
                                            {name}
                                        </span>
                                    </td>
                                    <td className="px-4 py-2.5 align-top text-xs text-slate-600">
                                        <span className="block truncate max-w-[200px]">
                                            {d.email || "—"}
                                        </span>
                                    </td>
                                    <td className="px-4 py-2.5 align-top text-xs text-slate-600">
                                        <span className="block truncate max-w-[160px]">
                                            {d.pipeline_name || "—"}
                                        </span>
                                        <span className="block truncate max-w-[160px] text-[11px] text-slate-400">
                                            {d.stage_key}
                                        </span>
                                    </td>
                                    <td className="px-4 py-2.5 align-top text-xs">
                                        {r.errors.length === 0 && r.warnings.length === 0 && (
                                            <span className="text-slate-400">—</span>
                                        )}
                                        {r.errors.map((e, i) => (
                                            <p
                                                key={`e${i}`}
                                                className="flex items-start gap-1 text-rose-600"
                                            >
                                                <XCircle className="mt-0.5 h-3 w-3 shrink-0" />
                                                {e}
                                            </p>
                                        ))}
                                        {r.warnings.map((w, i) => (
                                            <p
                                                key={`w${i}`}
                                                className="flex items-start gap-1 text-amber-600"
                                            >
                                                <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                                                {w}
                                            </p>
                                        ))}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
}