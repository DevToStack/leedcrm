// app/api/auth/change-password/route.js
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function POST(request) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    let body;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json(
            { success: false, message: "Invalid request body." },
            { status: 400 }
        );
    }

    const { current_password, new_password } = body || {};

    if (!current_password || !new_password) {
        return NextResponse.json(
            { success: false, message: "All fields are required." },
            { status: 400 }
        );
    }

    if (typeof new_password !== "string" || new_password.length < 8) {
        return NextResponse.json(
            { success: false, message: "New password must be at least 8 characters." },
            { status: 400 }
        );
    }

    // Load current hash
    const [rows] = await db.execute(
        "SELECT password_hash FROM users WHERE id = ? LIMIT 1",
        [user.id]
    );
    const hash = rows[0]?.password_hash;
    if (!hash) {
        return NextResponse.json(
            { success: false, message: "Account not found." },
            { status: 404 }
        );
    }

    // Verify current password
    const ok = await bcrypt.compare(current_password, hash);
    if (!ok) {
        return NextResponse.json(
            { success: false, message: "Current password is incorrect." },
            { status: 400 }
        );
    }

    // Hash and save the new one
    const newHash = await bcrypt.hash(new_password, 12);
    await db.execute(
        "UPDATE users SET password_hash = ?, updated_at = NOW() WHERE id = ?",
        [newHash, user.id]
    );

    return NextResponse.json({ success: true });
}