"use client";

const fmt = (n) => Number(n || 0).toLocaleString();

export default function AffiliatePipelinePreview({ stages }) {
    if (!stages || stages.length === 0) {
        return (
            <div className="py-10 text-center text-sm text-slate-500">
                No pipeline stages yet.
            </div>
        );
    }

    const maxCount = Math.max(1, ...stages.map((s) => Number(s.count) || 0));

    return (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7">
            {stages.map((stage) => {
                const count = Number(stage.count) || 0;
                const pct = (count / maxCount) * 100;
                return (
                    <div
                        key={stage.status_key}
                        className="rounded-xl border border-slate-200/70 bg-white p-3"
                    >
                        <div className="flex items-center gap-2">
                            <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: stage.color }}
                            />
                            <span className="truncate text-xs font-medium text-slate-700">
                                {stage.name}
                            </span>
                        </div>
                        <p className="mt-2 text-lg font-bold tabular-nums text-slate-900">
                            {fmt(count)}
                        </p>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                                className="h-full rounded-full transition-all duration-500"
                                style={{
                                    width: `${Math.max(pct, count > 0 ? 4 : 0)}%`,
                                    backgroundColor: stage.color,
                                }}
                            />
                        </div>
                    </div>
                );
            })}
        </div>
    );
}