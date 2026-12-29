"use client";
import { useRouter } from "next/navigation";
import { clearAllAffiliateModes } from "@/hooks/useAffiliateMode";

export default function LogoutButton() {
    const router = useRouter();

    async function logout() {
        // 1. Clear client-side affiliate mode BEFORE the session cookie is gone,
        //    so no in-flight fetch can re-hydrate the flag.
        clearAllAffiliateModes();

        // 2. Clear the httpOnly auth cookie server-side.
        try {
            await fetch("/api/auth/logout", { method: "POST" });
        } catch {
            /* proceed to redirect even if the network call fails —
               the cookie is httpOnly so the worst case is a stale session
               that will 401 on the next request anyway */
        }

        // 3. Redirect + refresh so server components re-render as logged-out.
        router.push("/login");
        router.refresh();
    }

    return (
        <button
            onClick={logout}
            className="w-full text-sm bg-slate-800 hover:bg-slate-700 px-3 py-2 rounded"
        >
            Log out
        </button>
    );
}