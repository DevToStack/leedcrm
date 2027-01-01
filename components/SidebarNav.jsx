"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
    LayoutDashboard,
    Users,
    GitBranch,
    CheckSquare,
    Tags,
    UserCog,
    BarChart3,
    Settings,
    Link2,
    ChevronDown,
    ChevronRight,
    Globe,
    Wallet,
    TrendingUp,
    Share2,
    FileText,
} from "lucide-react";

const nav = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/dashboard/leads", label: "Leads", icon: Users },
    { href: "/dashboard/pipeline", label: "Pipeline", icon: GitBranch },
    { href: "/dashboard/tasks", label: "Tasks", icon: CheckSquare },
    { href: "/dashboard/tags", label: "Tags", icon: Tags },
    { href: "/dashboard/team", label: "Team", icon: UserCog },
    { href: "/dashboard/reports", label: "Reports", icon: BarChart3 },
    { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

const affiliateNav = [
    { href: "/dashboard/affiliate", label: "Overview", icon: Globe },
    { href: "/dashboard/affiliate/leads", label: "Leads", icon: Users },
    { href: "/dashboard/affiliate/pipeline", label: "Pipelines", icon: GitBranch },
    { href: "/dashboard/affiliate/payouts", label: "Commissions", icon: Wallet },
    { href: "/dashboard/affiliate/reports", label: "Reports", icon: FileText },
];

export default function SidebarNav({ affiliateMode = false }) {
    const pathname = usePathname();
    const [affiliateOpen, setAffiliateOpen] = useState(false);

    const renderNavItem = (n, isAffiliate = false) => {
        const Icon = n.icon;
        const active =
            pathname === n.href ||
            (n.href !== "/dashboard" && pathname.startsWith(n.href));

        return (
            <Link
                key={n.href}
                href={n.href}
                title={affiliateMode ? n.label : undefined}
                className={`group relative flex items-center rounded-lg text-sm font-medium transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${affiliateMode
                    ? "justify-center px-2 py-2.5"
                    : "gap-3 px-3 py-2.5"
                    } ${active
                        ? "bg-indigo-500/10 text-white ring-1 ring-inset ring-indigo-500/30"
                        : "text-slate-400 hover:bg-slate-800/60 hover:text-white"
                    }`}
            >
                <span
                    className={`absolute inset-y-0 left-0 w-0.5 rounded-r-full bg-indigo-500 transition-opacity ${active ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                        }`}
                />
                <Icon
                    className={`h-5 w-5 shrink-0 transition-colors ${active
                        ? "text-indigo-400"
                        : "text-slate-500 group-hover:text-indigo-400"
                        }`}
                    strokeWidth={1.7}
                />
                {!affiliateMode && <span>{n.label}</span>}
            </Link>
        );
    };

    return (
        <div className="flex flex-col gap-1">
            {nav.map((n) => renderNavItem(n))}

            {/* Affiliate Mode Toggle */}
            <button
                onClick={() => setAffiliateOpen((prev) => !prev)}
                className={`group relative flex items-center rounded-lg text-sm font-medium transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${affiliateMode
                    ? "justify-center px-2 py-2.5"
                    : "gap-3 px-3 py-2.5"
                    } text-slate-400 hover:bg-slate-800/60 hover:text-white`}
            >
                <Link2
                    className="h-5 w-5 shrink-0 text-slate-500 transition-colors group-hover:text-indigo-400"
                    strokeWidth={1.7}
                />
                {!affiliateMode && (
                    <>
                        <span className="flex-1 text-left">Affiliate Mode</span>
                        {affiliateOpen ? (
                            <ChevronDown className="h-4 w-4 text-slate-500" />
                        ) : (
                            <ChevronRight className="h-4 w-4 text-slate-500" />
                        )}
                    </>
                )}
            </button>

            {/* Affiliate Sub-menu */}
            {!affiliateMode && affiliateOpen && (
                <div className="ml-4 flex flex-col gap-1 border-l border-slate-800 pl-3">
                    {affiliateNav.map((n) => renderNavItem(n, true))}
                </div>
            )}
        </div>
    );
}