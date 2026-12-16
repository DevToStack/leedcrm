export default function DashboardLoading() {
    return (
        <div className="space-y-6">
            <div className="space-y-2">
                <div className="h-8 w-48 animate-pulse rounded-lg bg-slate-200" />
                <div className="h-4 w-72 animate-pulse rounded bg-slate-100" />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                    <div
                        key={i}
                        className="h-36 animate-pulse rounded-2xl border border-slate-200/70 bg-white"
                    />
                ))}
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
                <div className="h-72 animate-pulse rounded-2xl border border-slate-200/70 bg-white lg:col-span-2" />
                <div className="h-72 animate-pulse rounded-2xl border border-slate-200/70 bg-white lg:col-span-3" />
            </div>

            <div className="h-64 animate-pulse rounded-2xl border border-slate-200/70 bg-white" />
        </div>
    );
}