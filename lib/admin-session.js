// lib/admin-session.js
import { getCurrentUser } from "@/lib/auth";
import { isAdmin, isOwner } from "@/lib/permissions";

export async function requireAdmin() {
    const user = await getCurrentUser();
    if (!user || !isAdmin(user)) {
        const err = new Error("Forbidden");
        err.status = 403;
        throw err;
    }
    return user;
}

export async function requireOwner() {
    const user = await getCurrentUser();
    if (!user || !isOwner(user)) {
        const err = new Error("Forbidden");
        err.status = 403;
        throw err;
    }
    return user;
}

export async function requireUser() {
    const user = await getCurrentUser();
    if (!user) {
        const err = new Error("Unauthorized");
        err.status = 401;
        throw err;
    }
    return user;
}