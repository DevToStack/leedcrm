// app/admin/layout.jsx
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { isAdmin } from "@/lib/permissions";
import AdminSidebar from "@/components/admin/AdminSidebar";
import AdminHeader from "@/components/admin/AdminHeader";

export default async function AdminLayout({ children }) {
    const user = await getCurrentUser();
    if (!user || !isAdmin(user)) redirect("/dashboard");

    return (
        <div className="h-screen bg-black text-white flex antialiased overflow-hidden">
            <AdminSidebar user={user} />
            <div className="flex-1 flex flex-col min-w-0 min-h-0">
                <AdminHeader user={user} />
                <main className="flex-1 overflow-y-auto min-h-0">
                    <div className="px-6 py-8 max-w-[1600px] w-full mx-auto">
                        {children}
                    </div>
                </main>
            </div>
        </div>
    );
}