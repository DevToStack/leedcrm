// app/api/affiliate/leads/counts/route.js
import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim();

    const [affRows] = await db.execute(
        `SELECT id FROM affiliates WHERE user_id = ? LIMIT 1`,
        [user.id]
    );
    const affiliate = affRows[0];
    if (!affiliate) {
        return NextResponse.json({
            success: true,
            counts: {},
            total: 0,
            stages: [],
        });
    }

    const where = ["l.affiliate_id = ?"];
    const params = [affiliate.id];
    if (q) {
        where.push(
            "(l.first_name LIKE ? OR l.last_name LIKE ? OR l.email LIKE ? OR l.company LIKE ?)"
        );
        const like = `%${q}%`;
        params.push(like, like, like, like);
    }
    const whereSql = `WHERE ${where.join(" AND ")}`;

    // Stage counts
    const [stageRows] = await db.execute(
        `SELECT l.stage_key, COUNT(*) AS count
         FROM affiliate_leads l ${whereSql}
         GROUP BY l.stage_key`,
        params
    );

    const counts = {};
    let total = 0;
    for (const r of stageRows) {
        counts[r.stage_key] = Number(r.count) || 0;
        total += Number(r.count) || 0;
    }

    // Stage metadata (ordered, colored)
    const [stages] = await db.execute(
        `SELECT s.status_key, s.name, s.position, s.color, s.is_won, s.is_lost
         FROM affiliate_pipeline_stages s
         JOIN affiliate_pipelines p ON p.id = s.pipeline_id
         WHERE p.affiliate_id = ?
         ORDER BY s.position ASC`,
        [affiliate.id]
    );

    return NextResponse.json({
        success: true,
        counts,
        total,
        stages,
    });
}