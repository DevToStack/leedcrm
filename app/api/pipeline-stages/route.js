import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });
    const [rows] = await db.execute(
        "SELECT * FROM pipeline_stages WHERE tenant_id = ? ORDER BY position ASC",
        [user.tenant_id]
    );
    return NextResponse.json({ success: true, stages: rows });
}

export async function POST(request) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });
    const { name, color = "#6366f1" } = await request.json();
    if (!name) return NextResponse.json({ success: false, message: "Name required" }, { status: 400 });

    const [maxRows] = await db.execute(
        "SELECT COALESCE(MAX(position), 0) AS maxPos FROM pipeline_stages WHERE tenant_id = ?",
        [user.tenant_id]
    );
    const position = Number(maxRows[0].maxPos) + 1;

    const [result] = await db.execute(
        "INSERT INTO pipeline_stages (tenant_id, name, position, color) VALUES (?,?,?,?)",
        [user.tenant_id, name, position, color]
    );
    return NextResponse.json({ success: true, id: result.insertId }, { status: 201 });
}