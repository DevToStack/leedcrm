import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const [rows] = await db.execute(
        `SELECT id, name, email, role, is_active, created_at
         FROM users WHERE tenant_id = ? ORDER BY created_at ASC`,
        [user.tenant_id]
    );
    return NextResponse.json({ success: true, users: rows });
}

export async function POST(request) {
    const actor = await getCurrentUser();
    if (!actor) return NextResponse.json({ success: false }, { status: 401 });

    if (actor.role !== "owner" && actor.role !== "admin") {
        return NextResponse.json(
            { success: false, message: "Only owners and admins can invite members." },
            { status: 403 }
        );
    }

    let body;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ success: false, message: "Invalid body" }, { status: 400 });
    }

    const name = (body.name || "").trim();
    const email = (body.email || "").trim().toLowerCase();
    const role = body.role || "agent";
    const tempPassword = body.password || crypto.randomBytes(12).toString("hex");

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return NextResponse.json(
            { success: false, message: "Valid email required." },
            { status: 400 }
        );
    }

    if (!["admin", "agent"].includes(role)) {
        return NextResponse.json(
            { success: false, message: "Role must be admin or agent." },
            { status: 400 }
        );
    }

    // Admin can only create agents
    if (actor.role === "admin" && role === "admin") {
        return NextResponse.json(
            { success: false, message: "Admins can only invite agents." },
            { status: 403 }
        );
    }

    // Check email uniqueness
    const [existing] = await db.execute(
        "SELECT id FROM users WHERE email = ? LIMIT 1",
        [email]
    );
    if (existing.length > 0) {
        return NextResponse.json(
            { success: false, message: "Email already in use." },
            { status: 409 }
        );
    }

    const passwordHash = await bcrypt.hash(tempPassword, 10);

    const [result] = await db.execute(
        `INSERT INTO users (tenant_id, name, email, password_hash, role, is_active)
         VALUES (?,?,?,?,?, TRUE)`,
        [actor.tenant_id, name || email, email, passwordHash, role]
    );

    return NextResponse.json(
        {
            success: true,
            id: result.insertId,
            // ⚠️ Only return the temp password ONCE, on creation.
            // In production, email it instead of returning it.
            tempPassword,
        },
        { status: 201 }
    );
}