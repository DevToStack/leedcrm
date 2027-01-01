// lib/session.js
import { getCurrentUser } from "@/lib/auth"; // wherever your getCurrentUser lives

/**
 * Returns the current user or throws a Response-friendly error object.
 * Roles in your app: whatever you store in users.role.
 * We treat "owner" as: role !== "affiliate" (i.e. admin/owner/agent).
 */
export async function requireUser() {
    const user = await getCurrentUser();
    if (!user) {
        const err = new Error("Unauthorized");
        err.status = 401;
        throw err;
    }
    return user;
}

export function isOwner(user) {
    return user.role !== "affiliate";
}

export function isAffiliate(user) {
    return user.role === "affiliate";
}