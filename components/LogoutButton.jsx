"use client";
import { useRouter } from "next/navigation";

export default function LogoutButton() {
    const router = useRouter();
    async function logout() {
        await fetch("/api/auth/logout", { method: "POST" });
        router.push("/login");
        router.refresh();
    }
    return (
        <button onClick={logout}
            className="w-full text-sm bg-slate-800 hover:bg-slate-700 px-3 py-2 rounded">
            Log out
        </button>
    );
}