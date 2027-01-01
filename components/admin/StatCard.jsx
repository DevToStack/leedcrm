// components/admin/StatCard.jsx
import {
    Building2,
    Users,
    Target,
    DollarSign,
    Handshake,
    CreditCard,
    TrendingUp,
    TrendingDown,
} from "lucide-react";

const ICONS = {
    tenants: Building2,
    users: Users,
    leads: Target,
    revenue: DollarSign,
    affiliates: Handshake,
    subscriptions: CreditCard,
};

export default function StatCard({
    label,
    value,
    sub,
    icon,
    loading = false,
    trend = null, // { value: number, label: string }  e.g. { value: 12.5, label: "vs last 30d" }
    chart = null, // optional ReactNode
}) {
    const Icon =
        typeof icon === "string" ? ICONS[icon] ?? Building2 : icon ?? Building2;

    if (loading) {
        return (
            <div className="bg-[#0a0a0a] rounded-lg border border-white/[0.08] p-5">
                <div className="space-y-2">
                    <div className="h-3 w-20 bg-white/[0.06] rounded animate-pulse" />
                    <div className="h-7 w-24 bg-white/[0.06] rounded animate-pulse" />
                    <div className="h-3 w-16 bg-white/[0.06] rounded animate-pulse" />
                </div>
            </div>
        );
    }

    const positive = trend && trend.value >= 0;

    return (
        <div className="bg-[#0a0a0a] rounded-lg border border-white/[0.08] p-5 hover:border-white/[0.14] transition-colors">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">
                        {label}
                    </p>
                    <p className="text-2xl font-semibold tracking-tight text-white mt-1.5">
                        {value}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                        {trend && (
                            <span
                                className={`inline-flex items-center gap-1 text-xs font-medium ${positive ? "text-emerald-400" : "text-red-400"
                                    }`}
                            >
                                {positive ? (
                                    <TrendingUp className="h-3 w-3" />
                                ) : (
                                    <TrendingDown className="h-3 w-3" />
                                )}
                                {Math.abs(trend.value).toFixed(1)}%
                            </span>
                        )}
                        {sub && (
                            <span className="text-xs text-neutral-500 truncate">
                                {sub}
                            </span>
                        )}
                    </div>
                </div>
                <div className="h-9 w-9 rounded-md bg-white/[0.06] border border-white/[0.08] flex items-center justify-center shrink-0">
                    <Icon className="h-4 w-4 text-neutral-300" strokeWidth={2} />
                </div>
            </div>
            {chart && <div className="mt-3">{chart}</div>}
        </div>
    );
}