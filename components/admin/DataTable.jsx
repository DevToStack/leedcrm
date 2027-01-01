// components/admin/DataTable.jsx
"use client";

export default function DataTable({
    columns,
    rows = [],
    loading = false,
    emptyText = "No records found",
    emptyIcon = null,
    rowKey = (row, i) => row.id ?? i,
    onRowClick = null,
    pagination = null,
}) {
    const totalPages = pagination
        ? Math.max(1, Math.ceil(pagination.total / pagination.limit))
        : 1;

    return (
        <div className="bg-[#0a0a0a] rounded-lg border border-white/[0.08] overflow-hidden">
            <div className="overflow-x-auto">
                <table className="w-full text-sm">
                    <thead className="bg-white/[0.02] border-b border-white/[0.08]">
                        <tr>
                            {columns.map((col) => (
                                <th
                                    key={col.key}
                                    className="px-4 py-3 text-left font-medium text-[11px] uppercase tracking-wider text-neutral-500 whitespace-nowrap"
                                    style={col.width ? { width: col.width } : undefined}
                                >
                                    {col.label}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            Array.from({ length: 5 }).map((_, i) => (
                                <tr key={`s-${i}`} className="border-b border-white/[0.05] last:border-0">
                                    {columns.map((c) => (
                                        <td key={c.key} className="px-4 py-3">
                                            <div className="h-4 w-3/4 bg-white/[0.06] rounded animate-pulse" />
                                        </td>
                                    ))}
                                </tr>
                            ))
                        ) : rows.length === 0 ? (
                            <tr>
                                <td colSpan={columns.length} className="px-4 py-16 text-center">
                                    <div className="flex flex-col items-center gap-2 text-neutral-500">
                                        {emptyIcon && (
                                            <span className="text-neutral-700">{emptyIcon}</span>
                                        )}
                                        <span className="text-sm">{emptyText}</span>
                                    </div>
                                </td>
                            </tr>
                        ) : (
                            rows.map((row, i) => (
                                <tr
                                    key={rowKey(row, i)}
                                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                                    className={`border-b border-white/[0.05] last:border-0 transition-colors ${onRowClick ? "cursor-pointer" : ""
                                        } hover:bg-white/[0.03]`}
                                >
                                    {columns.map((col) => (
                                        <td
                                            key={col.key}
                                            className="px-4 py-3 text-neutral-300"
                                        >
                                            {col.render
                                                ? col.render(row, i)
                                                : row[col.key] ?? (
                                                    <span className="text-neutral-600">—</span>
                                                )}
                                        </td>
                                    ))}
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {pagination && pagination.total > pagination.limit && (
                <div className="flex items-center justify-between px-4 py-3 border-t border-white/[0.08] text-sm">
                    <span className="text-neutral-500 text-xs">
                        Showing{" "}
                        <span className="text-neutral-300">
                            {(pagination.page - 1) * pagination.limit + 1}
                        </span>
                        –
                        <span className="text-neutral-300">
                            {Math.min(pagination.page * pagination.limit, pagination.total)}
                        </span>{" "}
                        of <span className="text-neutral-300">{pagination.total}</span>
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => pagination.onPageChange(pagination.page - 1)}
                            disabled={pagination.page <= 1}
                            className="px-3 py-1.5 rounded-md border border-white/10 text-neutral-300 text-xs hover:bg-white/[0.06] hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                        >
                            Previous
                        </button>
                        <span className="text-neutral-500 text-xs">
                            {pagination.page} / {totalPages}
                        </span>
                        <button
                            onClick={() => pagination.onPageChange(pagination.page + 1)}
                            disabled={pagination.page >= totalPages}
                            className="px-3 py-1.5 rounded-md border border-white/10 text-neutral-300 text-xs hover:bg-white/[0.06] hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                        >
                            Next
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}