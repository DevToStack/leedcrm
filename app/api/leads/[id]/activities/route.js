import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function POST(request, { params }) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });
    const {id} = await params;
    const { type, content } = await request.json();
    if (!type || !content) {
        return NextResponse.json({ success: false, message: "type and content required" }, { status: 400 });
    }

    const [leads] = await db.execute(
        "SELECT id FROM leads WHERE id = ? AND tenant_id = ? LIMIT 1",
        [id, user.tenant_id]
    );
    if (!leads[0]) return NextResponse.json({ success: false }, { status: 404 });

    const [result] = await db.execute(
        "INSERT INTO lead_activities (lead_id, user_id, type, content) VALUES (?,?,?,?)",
        [id, user.id, type, content]
    );
    await db.execute("UPDATE leads SET last_contacted_at = NOW() WHERE id = ?", [id]);
    return NextResponse.json({ success: true, id: result.insertId }, { status: 201 });
}