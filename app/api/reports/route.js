import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    try {
        const [byStatus] = await db.execute(
            `SELECT status, COUNT(*) AS count, COALESCE(SUM(value), 0) AS total_value
             FROM leads WHERE tenant_id = ?
             GROUP BY status`,
            [user.tenant_id]
        );

        const [bySource] = await db.execute(
            `SELECT COALESCE(source, '(none)') AS source, COUNT(*) AS count
             FROM leads WHERE tenant_id = ?
             GROUP BY source
             ORDER BY count DESC`,
            [user.tenant_id]
        );

        const [byAgent] = await db.execute(
            `SELECT COALESCE(u.name, 'Unassigned') AS agent,
                    COUNT(l.id) AS count,
                    COALESCE(SUM(CASE WHEN l.status = 'won' THEN l.value ELSE 0 END), 0) AS won_value
             FROM leads l
             LEFT JOIN users u ON u.id = l.assigned_to
             WHERE l.tenant_id = ?
             GROUP BY u.name
             ORDER BY count DESC`,
            [user.tenant_id]
        );

        return NextResponse.json({
            success: true,
            byStatus,
            bySource,
            byAgent,
        });
    } catch (error) {
        console.error("Reports API error:", error);
        return NextResponse.json(
            { success: false, message: "Failed to load reports" },
            { status: 500 }
        );
    }
}