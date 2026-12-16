import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");

    let sql = `
    SELECT t.*, l.first_name, l.last_name, u.name AS assigned_name
    FROM tasks t
    LEFT JOIN leads l ON l.id = t.lead_id
    LEFT JOIN users u ON u.id = t.assigned_to
    WHERE t.tenant_id = ?`;
    const params = [user.tenant_id];
    if (status) { sql += " AND t.status = ?"; params.push(status); }
    sql += " ORDER BY t.due_date ASC LIMIT 200";

    const [rows] = await db.execute(sql, params);
    return NextResponse.json({ success: true, tasks: rows });
}

export async function POST(request) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const body = await request.json();
    const lead_id = body.lead_id ?? null;
    const assigned_to = body.assigned_to ?? null;
    const title = body.title;
    const description = body.description ?? null;
    const due_date = body.due_date ?? null;

    if (!title || typeof title !== "string" || !title.trim()) {
        return NextResponse.json(
            { success: false, message: "Title required" },
            { status: 400 }
        );
    }

    const [result] = await db.execute(
        `INSERT INTO tasks (tenant_id, lead_id, assigned_to, title, description, due_date)
         VALUES (?,?,?,?,?,?)`,
        [user.tenant_id, lead_id, assigned_to, title.trim(), description, due_date]
    );
    return NextResponse.json({ success: true, id: result.insertId }, { status: 201 });
}