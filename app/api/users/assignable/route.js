// app/api/users/assignable/route.js
import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const canAssign =
        user.role === "admin" ||
        user.role === "owner" ||
        user.permissions?.includes?.("leads.assign");

    if (!canAssign) {
        return NextResponse.json({ success: true, canAssign: false, users: [] });
    }

    const [rows] = await db.execute(
        `SELECT id, name
         FROM users
         WHERE tenant_id = ?
         ORDER BY name ASC`,
        [user.tenant_id]
    );

    return NextResponse.json({ success: true, canAssign: true, users: rows });
}