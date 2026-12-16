
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import db from "@/lib/db";

const COOKIE_NAME = "crm_token";

function getSecret() {
    const secret = process.env.JWT_SECRET;

    if (!secret || secret.length < 32) {
        throw new Error("Invalid JWT_SECRET");
    }

    return new TextEncoder().encode(secret);
}

export async function createToken(userId) {
    return new SignJWT({})
        .setProtectedHeader({ alg: "HS256" })
        .setSubject(String(userId))
        .setIssuedAt()
        .setExpirationTime("7d")
        .sign(getSecret());
}

export async function verifyToken(token) {
    try {
        const { payload } = await jwtVerify(token, getSecret());
        return payload;
    } catch {
        return null;
    }
}

export async function setAuthCookie(token) {
    const cookieStore = await cookies();

    cookieStore.set(COOKIE_NAME, token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 7 * 24 * 60 * 60,
    });
}

export async function removeAuthCookie() {
    const cookieStore = await cookies();
    cookieStore.delete(COOKIE_NAME);
}

export async function getCurrentUser() {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;

    if (!token) return null;

    const payload = await verifyToken(token);

    if (!payload?.sub) return null;

    const [rows] = await db.execute(
        `SELECT
            u.id,
            u.tenant_id,
            u.name,
            u.email,
            u.role,
            u.is_active,
            t.name AS tenant_name,
            t.slug AS tenant_slug,
            t.plan AS tenant_plan
        FROM users u
        INNER JOIN tenants t ON t.id = u.tenant_id
        WHERE u.id = ?
        LIMIT 1`,
        [payload.sub]
    );

    const user = rows[0];

    if (!user || !user.is_active) return null;

    return user;
}
