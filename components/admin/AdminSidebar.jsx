// components/admin/AdminSidebar.jsx
"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
    LayoutDashboard,
    Building2,
    Users,
    CreditCard,
    Target,
    Receipt,
    Handshake,
    Banknote,
    PanelLeftClose,
    PanelLeftOpen,
    ChevronRight,
    CircleUser,
    BarChart3,
} from "lucide-react";

const NAV_SECTIONS = [
    {
        label: "Overview",
        items: [
            { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
            { href: "/admin/reports", label: "Reports", icon: BarChart3 },
        ],
    },
    {
        label: "Platform",
        items: [
            { href: "/admin/tenants", label: "Tenants", icon: Building2 },
            { href: "/admin/users", label: "Users", icon: Users },
            { href: "/admin/subscriptions", label: "Subscriptions", icon: CreditCard },
        ],
    },
    {
        label: "CRM",
        items: [
            { href: "/admin/leads", label: "Leads", icon: Target },
            { href: "/admin/payment-orders", label: "Payments", icon: Receipt },
        ],
    },
    {
        label: "Affiliates",
        items: [
            { href: "/admin/affiliates", label: "Affiliates", icon: Handshake },
            { href: "/admin/payouts", label: "Payouts", icon: Banknote },
        ],
    },
];

export default function AdminSidebar({ user }) {
    const pathname = usePathname();
    const [collapsed, setCollapsed] = useState(false);

    const isActive = (href) =>
        href === "/admin"
            ? pathname === "/admin"
            : pathname === href || pathname.startsWith(href + "/");

    return (
        <aside
            className={`${collapsed ? "w-[68px]" : "w-64"
                } bg-black text-white flex flex-col border-r border-white/10 transition-[width] duration-200 ease-in-out shrink-0`}
        >
            {/* Brand */}
            <div className="h-14 flex items-center justify-between px-4 border-b border-white/10">
                {!collapsed && (
                    <div className="flex items-center gap-2 min-w-0">
                        <div className="h-7 w-7 rounded-md bg-white flex items-center justify-center shrink-0">
                            <span className="text-black text-xs font-bold">A</span>
                        </div>
                        <span className="text-sm font-semibold tracking-tight truncate">
                            Admin
                        </span>
                    </div>
                )}
                <button
                    onClick={() => setCollapsed((c) => !c)}
                    className="p-1.5 rounded-md text-neutral-400 hover:text-white hover:bg-white/10 transition-colors"
                    aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                >
                    {collapsed ? (
                        <PanelLeftOpen className="h-4 w-4" />
                    ) : (
                        <PanelLeftClose className="h-4 w-4" />
                    )}
                </button>
            </div>

            {/* Nav */}
            <nav className="flex-1 overflow-y-auto py-3">
                {NAV_SECTIONS.map((section) => (
                    <div key={section.label} className="mb-4 last:mb-0">
                        {!collapsed && (
                            <p className="px-4 mb-1.5 text-[11px] font-medium uppercase tracking-wider text-neutral-500">
                                {section.label}
                            </p>
                        )}
                        <ul className="space-y-0.5 px-2">
                            {section.items.map((item) => {
                                const active = isActive(item.href);
                                const Icon = item.icon;
                                return (
                                    <li key={item.href}>
                                        <Link
                                            href={item.href}
                                            title={collapsed ? item.label : undefined}
                                            className={`group relative flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors ${active
                                                    ? "bg-white/10 text-white"
                                                    : "text-neutral-400 hover:text-white hover:bg-white/[0.06]"
                                                } ${collapsed ? "justify-center" : ""
                                                }`}
                                        >
                                            {/* active left indicator */}
                                            {active && !collapsed && (
                                                <span className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-[2px] rounded-full bg-white" />
                                            )}
                                            <Icon
                                                className={`h-4 w-4 shrink-0 ${active
                                                        ? "text-white"
                                                        : "text-neutral-500 group-hover:text-neutral-300"
                                                    }`}
                                                strokeWidth={2}
                                            />
                                            {!collapsed && (
                                                <>
                                                    <span className="flex-1 truncate">
                                                        {item.label}
                                                    </span>
                                                    {active && (
                                                        <ChevronRight className="h-3.5 w-3.5 text-neutral-500" />
                                                    )}
                                                </>
                                            )}
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                ))}
            </nav>

            {/* User footer */}
            <div className="border-t border-white/10 p-2">
                <div
                    className={`flex items-center gap-2.5 rounded-md p-2 ${collapsed ? "justify-center" : ""
                        }`}
                >
                    <div className="h-8 w-8 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                        <CircleUser className="h-4 w-4 text-neutral-300" />
                    </div>
                    {!collapsed && (
                        <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium text-white truncate">
                                {user.name}
                            </p>
                            <p className="text-[11px] text-neutral-500 truncate">
                                {user.email}
                            </p>
                        </div>
                    )}
                    {!collapsed && (
                        <span className="text-[10px] font-medium uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/10 text-neutral-300">
                            {user.role}
                        </span>
                    )}
                </div>
            </div>
        </aside>
    );
}