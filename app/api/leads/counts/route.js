// app/api/leads/counts/route.js
import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

function canViewAllLeads(user) {
    return (
        user?.role === "admin" ||
        user?.role === "owner" ||
        user?.permissions?.includes?.("leads.view_all")
    );
}

export async function GET(request) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q");
    const tagId = searchParams.get("tag_id");
    const pipelineId = Number(searchParams.get("pipeline_id"));

    // Scope resolution (same logic as /api/leads)
    const isPrivileged = canViewAllLeads(user);
    const scopeParam = searchParams.get("scope");
    const VALID = ["all", "created", "assigned", "mine"];
    let scope;
    if (scopeParam && VALID.includes(scopeParam)) {
        scope = scopeParam === "all" && !isPrivileged ? "mine" : scopeParam;
    } else {
        scope = isPrivileged ? "all" : "mine";
    }

    const where = ["l.tenant_id = ?"];
    const params = [user.tenant_id];

    if (scope === "created") {
        where.push("l.created_by = ?");
        params.push(user.id);
    } else if (scope === "assigned") {
        where.push("l.assigned_to = ?");
        params.push(user.id);
    } else if (scope === "mine") {
        where.push("(l.assigned_to = ? OR l.created_by = ?)");
        params.push(user.id, user.id);
    }

    if (pipelineId) {
        where.push("l.pipeline_id = ?");
        params.push(pipelineId);
    }
    if (tagId) {
        where.push(
            "EXISTS (SELECT 1 FROM lead_tags WHERE lead_id = l.id AND tag_id = ?)"
        );
        params.push(tagId);
    }
    if (q) {
        where.push(
            "(l.first_name LIKE ? OR l.last_name LIKE ? OR l.email LIKE ? OR l.company LIKE ?)"
        );
        const like = `%${q}%`;
        params.push(like, like, like, like);
    }

    const whereSql = where.join(" AND ");

    // Group by stage_key (fallback to status for legacy rows)
    const [rows] = await db.execute(
        `SELECT COALESCE(NULLIF(l.stage_key, ''), l.status) AS k,
                COUNT(*) AS c
         FROM leads l
         WHERE ${whereSql}
         GROUP BY k`,
        params
    );

    const counts = {};
    let total = 0;
    for (const r of rows) {
        const key = (r.k || "").toString().toLowerCase();
        const c = Number(r.c) || 0;
        counts[key] = (counts[key] || 0) + c;
        total += c;
    }

    return NextResponse.json({ success: true, scope, counts, total });
}