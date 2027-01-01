// components/admin/AdminHeader.jsx
"use client";
import { useRouter } from "next/navigation";
import { LogOut, Bell } from "lucide-react";
import AdminSearch from "@/components/admin/AdminSearch";

export default function AdminHeader({ user }) {
    const router = useRouter();

    async function logout() {
        await fetch("/api/auth/logout", { method: "POST" });
        router.push("/login");
    }

    return (
        <header className="h-14 bg-black border-b border-white/10 px-6 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2 text-sm text-neutral-400">
                <span className="text-neutral-500">Admin</span>
                <span className="text-neutral-700">/</span>
                <span className="text-white font-medium">Console</span>
            </div>

            <div className="flex items-center gap-2">
                <AdminSearch />
                <button
                    className="p-2 rounded-md text-neutral-400 hover:text-white hover:bg-white/10 transition-colors relative"
                    aria-label="Notifications"
                >
                    <Bell className="h-4 w-4" />
                    <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-white" />
                </button>
                <div className="w-px h-5 bg-white/10 mx-1" />
                <button
                    onClick={logout}
                    className="flex items-center gap-2 px-3 py-1.5 text-sm rounded-md text-neutral-300 hover:text-white hover:bg-white/10 transition-colors"
                >
                    <LogOut className="h-4 w-4" />
                    <span className="hidden sm:inline">Sign out</span>
                </button>
            </div>
        </header>
    );
}