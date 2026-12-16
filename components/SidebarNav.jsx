"use client";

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

export default function SidebarNav() {
    const pathname = usePathname();

    return (
        <div className="flex flex-col gap-1">
            {nav.map((n) => {
                const Icon = n.icon;
                const active =
                    pathname === n.href ||
                    (n.href !== "/dashboard" && pathname.startsWith(n.href));

                return (
                    <Link
                        key={n.href}
                        href={n.href}
                        className={`group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${active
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
                        <span>{n.label}</span>
                    </Link>
                );
            })}
        </div>
    );
}