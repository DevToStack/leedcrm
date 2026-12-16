import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    try {
        /* ── Stats ── */
        const [statsRows] = await db.execute(
            `SELECT
                COUNT(*) AS total,
                SUM(stage_key = 'new') AS new_count,
                SUM(stage_key = 'contacted') AS contacted_count,
                SUM(stage_key = 'qualified') AS qualified_count,
                SUM(stage_key = 'proposal') AS proposal_count,
                SUM(stage_key = 'won') AS won_count,
                SUM(stage_key = 'lost') AS lost_count,
                COALESCE(SUM(CASE WHEN stage_key = 'won' THEN value ELSE 0 END), 0) AS won_value,
                COALESCE(SUM(value), 0) AS pipeline_value,
                COALESCE(AVG(CASE WHEN stage_key = 'won' THEN value END), 0) AS avg_deal
             FROM leads WHERE tenant_id = ?`,
            [user.tenant_id]
        );
        const s = statsRows[0] || {};

        /* ── Status breakdown (for funnel) ── */
        const [statusRows] = await db.execute(
            `SELECT stage_key AS status, COUNT(*) AS count, COALESCE(SUM(value), 0) AS total_value
             FROM leads WHERE tenant_id = ?
             GROUP BY stage_key`,
            [user.tenant_id]
        );

        /* ── Recent activity ── */
        const [recent] = await db.execute(
            `SELECT a.id, a.type, a.content, a.created_at, a.lead_id,
                    u.name AS user_name,
                    l.first_name, l.last_name, l.company
             FROM lead_activities a
             JOIN leads l ON l.id = a.lead_id
             LEFT JOIN users u ON u.id = a.user_id
             WHERE l.tenant_id = ?
             ORDER BY a.created_at DESC
             LIMIT 8`,
            [user.tenant_id]
        );

        /* ── Upcoming tasks ── */
        const [tasks] = await db.execute(
            `SELECT t.id, t.title, t.due_date, t.status,
                    l.first_name, l.last_name,
                    u.name AS assigned_name
             FROM tasks t
             LEFT JOIN leads l ON l.id = t.lead_id
             LEFT JOIN users u ON u.id = t.assigned_to
             WHERE t.tenant_id = ? AND t.status = 'pending'
               AND t.due_date <= NOW() + INTERVAL 3 DAY
             ORDER BY t.due_date ASC
             LIMIT 5`,
            [user.tenant_id]
        );

        /* ── Top agents ── */
        const [topAgents] = await db.execute(
            `SELECT u.name AS name,
            COUNT(l.id) AS total_leads,
            SUM(l.stage_key = 'won') AS won_leads,
            COALESCE(SUM(CASE WHEN l.stage_key = 'won' THEN l.value ELSE 0 END), 0) AS won_value
     FROM leads l
     INNER JOIN users u ON u.id = l.assigned_to
     WHERE l.tenant_id = ?
     GROUP BY u.id, u.name
     ORDER BY won_value DESC, won_leads DESC
     LIMIT 5`,
            [user.tenant_id]
        );

        return NextResponse.json({
            success: true,
            stats: s,
            statusBreakdown: statusRows || [],
            recent: recent || [],
            tasks: tasks || [],
            topAgents: topAgents || [],
        });
    } catch (error) {
        console.error("Dashboard API error:", error);
        return NextResponse.json(
            { success: false, message: "Failed to load dashboard" },
            { status: 500 }
        );
    }
}