import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getLimitsForPlan } from "@/lib/planConstants";
import { checkCanCreatePipeline } from "@/lib/plans"

export async function GET() {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const [pipelines] = await db.execute(
        `SELECT p.id, p.name, p.is_default, p.position, p.created_at,
                COUNT(DISTINCT s.id) AS stage_count,
                COUNT(DISTINCT l.id) AS lead_count,
                COALESCE(SUM(l.value), 0) AS total_value
         FROM pipelines p
         LEFT JOIN pipeline_stages s ON s.pipeline_id = p.id
         LEFT JOIN leads l ON l.pipeline_id = p.id
         WHERE p.tenant_id = ?
         GROUP BY p.id
         ORDER BY p.is_default DESC, p.position ASC`,
        [user.tenant_id]
    );

    const [tenant] = await db.execute(
        "SELECT plan FROM tenants WHERE id = ? LIMIT 1",
        [user.tenant_id]
    );
    const plan = tenant[0]?.plan || "free";
    const limits = getLimitsForPlan(plan);

    return NextResponse.json({
        success: true,
        pipelines,
        plan,
        limits,
        canCreate: pipelines.length < limits.maxPipelines,
    });
}

export async function POST(request) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const body = await request.json();
    const name = (body.name || "").trim();
    if (!name) {
        return NextResponse.json(
            { success: false, message: "Name is required." },
            { status: 400 }
        );
    }

    const blocked = await checkCanCreatePipeline(user.tenant_id);
    if (blocked) {
        return NextResponse.json({ success: false, ...blocked }, { status: 403 });
    }

    const [maxRow] = await db.execute(
        "SELECT COALESCE(MAX(position), -1) AS maxPos FROM pipelines WHERE tenant_id = ?",
        [user.tenant_id]
    );
    const position = Number(maxRow[0].maxPos) + 1;

    const [countRow] = await db.execute(
        "SELECT COUNT(*) AS c FROM pipelines WHERE tenant_id = ?",
        [user.tenant_id]
    );
    const isDefault = Number(countRow[0].c) === 0;

    const [result] = await db.execute(
        "INSERT INTO pipelines (tenant_id, name, is_default, position) VALUES (?,?,?,?)",
        [user.tenant_id, name, isDefault, position]
    );

    // Seed default stages into the SAME pipeline_stages table
    const seeds = [
        { name: "New", status_key: "new", position: 0, color: "#0ea5e9" },
        { name: "Contacted", status_key: "contacted", position: 1, color: "#f59e0b" },
        { name: "Qualified", status_key: "qualified", position: 2, color: "#8b5cf6" },
        { name: "Proposal", status_key: "proposal", position: 3, color: "#f97316" },
        { name: "Won", status_key: "won", position: 4, color: "#10b981" },
        { name: "Lost", status_key: "lost", position: 5, color: "#ef4444" },
    ];
    for (const st of seeds) {
        await db.execute(
            `INSERT INTO pipeline_stages
                (tenant_id, pipeline_id, name, status_key, position, color)
             VALUES (?,?,?,?,?,?)`,
            [user.tenant_id, result.insertId, st.name, st.status_key, st.position, st.color]
        );
    }

    return NextResponse.json({ success: true, id: result.insertId }, { status: 201 });
}