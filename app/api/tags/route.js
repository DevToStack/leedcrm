import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });
    const [rows] = await db.execute(
        "SELECT * FROM tags WHERE tenant_id = ? ORDER BY name ASC",
        [user.tenant_id]
    );
    return NextResponse.json({ success: true, tags: rows });
}

export async function POST(request) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });
    const { name, color = "#6366f1" } = await request.json();
    if (!name) return NextResponse.json({ success: false, message: "Name required" }, { status: 400 });
    const [result] = await db.execute(
        "INSERT INTO tags (tenant_id, name, color) VALUES (?,?,?)",
        [user.tenant_id, name, color]
    );
    return NextResponse.json({ success: true, id: result.insertId }, { status: 201 });
}