import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim();

    // Empty / too-short query → return empty
    if (q.length < 2) {
        return NextResponse.json({
            success: true,
            leads: [],
            tasks: [],
            users: [],
            query: q,
        });
    }

    const like = `%${q}%`;

    try {
        const [leads] = await db.execute(
            `SELECT id, first_name, last_name, company, email, stage_key
             FROM leads
             WHERE tenant_id = ?
               AND (first_name LIKE ? OR last_name LIKE ? OR email LIKE ? OR company LIKE ?
                    OR CONCAT(COALESCE(first_name, ''), ' ', COALESCE(last_name, '')) LIKE ?)
             ORDER BY created_at DESC
             LIMIT 5`,
            [user.tenant_id, like, like, like, like, like]
        );

        const [tasks] = await db.execute(
            `SELECT t.id, t.title, t.due_date, t.status,
                    l.first_name, l.last_name
             FROM tasks t
             LEFT JOIN leads l ON l.id = t.lead_id
             WHERE t.tenant_id = ?
               AND t.title LIKE ?
             ORDER BY t.due_date ASC
             LIMIT 5`,
            [user.tenant_id, like]
        );

        const [users] = await db.execute(
            `SELECT id, name, email, role
             FROM users
             WHERE tenant_id = ?
               AND (name LIKE ? OR email LIKE ?)
             ORDER BY name ASC
             LIMIT 5`,
            [user.tenant_id, like, like]
        );

        return NextResponse.json({
            success: true,
            leads: leads || [],
            tasks: tasks || [],
            users: users || [],
            query: q,
        });
    } catch (error) {
        console.error("Search API error:", error);
        return NextResponse.json(
            { success: false, message: "Search failed" },
            { status: 500 }
        );
    }
}