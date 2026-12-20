// app/api/reports/route.js
import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const pipelineIdRaw = searchParams.get("pipeline_id");
    const pipelineId = Number(pipelineIdRaw);

    // Optional pipeline filter — validate it belongs to this tenant
    let filterPipelineId = null;
    if (Number.isInteger(pipelineId) && pipelineId > 0) {
        const [owns] = await db.execute(
            "SELECT id FROM pipelines WHERE id = ? AND tenant_id = ? LIMIT 1",
            [pipelineId, user.tenant_id]
        );
        if (owns[0]) filterPipelineId = pipelineId;
    }

    // Build the pipeline filter clause once
    const pipelineClause = filterPipelineId ? " AND l.pipeline_id = ? " : "";
    const pipelineParams = filterPipelineId ? [filterPipelineId] : [];

    try {
        // ── Pipelines list (for the filter dropdown) ──
        const [pipelines] = await db.execute(
            `SELECT id, name FROM pipelines WHERE tenant_id = ? ORDER BY name ASC`,
            [user.tenant_id]
        );

        // ── Stages (dynamic — respects each pipeline's own stages) ──
        // We need the stage_key + label + position so the frontend can
        // render them in order without hardcoding "new/contacted/..."
        let stages = [];
        if (filterPipelineId) {
            const [rows] = await db.execute(
                `SELECT pipeline_id, status_key, position
                 FROM pipeline_stages
                 WHERE pipeline_id = ?
                 ORDER BY position ASC`,
                [filterPipelineId]
            );
            stages = rows;
        } else {
            // Aggregate: distinct (pipeline_id, status_key) across all
            // pipelines, ordered by pipeline then position
            const [rows] = await db.execute(
                `SELECT ps.pipeline_id, ps.status_key, ps.position, p.name AS pipeline_name
                 FROM pipeline_stages ps
                 JOIN pipelines p ON p.id = ps.pipeline_id
                 WHERE p.tenant_id = ?
                 ORDER BY p.name ASC, ps.position ASC`,
                [user.tenant_id]
            );
            stages = rows;
        }

        // ── By stage (effective stage = stage_key, fallback to status) ──
        const [byStatus] = await db.execute(
            `SELECT
                COALESCE(NULLIF(l.stage_key, ''), l.status, 'unknown') AS status,
                l.pipeline_id,
                COUNT(*) AS count,
                COALESCE(SUM(l.value), 0) AS total_value
             FROM leads l
             WHERE l.tenant_id = ? ${pipelineClause}
             GROUP BY COALESCE(NULLIF(l.stage_key, ''), l.status, 'unknown'), l.pipeline_id
             ORDER BY count DESC`,
            [user.tenant_id, ...pipelineParams]
        );

        // ── By source ──
        const [bySource] = await db.execute(
            `SELECT
        COALESCE(NULLIF(l.source, ''), '(none)') AS source,
        COUNT(*) AS count
     FROM leads l
     WHERE l.tenant_id = ? ${pipelineClause}
     GROUP BY COALESCE(NULLIF(l.source, ''), '(none)')
     ORDER BY count DESC`,
            [user.tenant_id, ...pipelineParams]
        );
        
        // ── By agent ──
        const [byAgent] = await db.execute(
            `SELECT
        COALESCE(u.name, 'Unassigned') AS agent,
        COUNT(l.id) AS count,
        COALESCE(SUM(CASE
            WHEN COALESCE(NULLIF(l.stage_key, ''), l.status) = 'won'
            THEN l.value ELSE 0
        END), 0) AS won_value
     FROM leads l
     LEFT JOIN users u ON u.id = l.assigned_to
     WHERE l.tenant_id = ? ${pipelineClause}
     GROUP BY COALESCE(u.name, 'Unassigned')
     ORDER BY count DESC`,
            [user.tenant_id, ...pipelineParams]
        );
        
        // ── Totals ──
        const [totalsRows] = await db.execute(
            `SELECT
                COUNT(*) AS total_leads,
                COALESCE(SUM(l.value), 0) AS total_value,
                COALESCE(SUM(CASE
                    WHEN COALESCE(NULLIF(l.stage_key, ''), l.status) = 'won'
                    THEN l.value ELSE 0
                END), 0) AS won_value,
                COALESCE(SUM(CASE
                    WHEN COALESCE(NULLIF(l.stage_key, ''), l.status) = 'won'
                    THEN 1 ELSE 0
                END), 0) AS won_count
             FROM leads l
             WHERE l.tenant_id = ? ${pipelineClause}`,
            [user.tenant_id, ...pipelineParams]
        );
        const totals = totalsRows[0] || {
            total_leads: 0,
            total_value: 0,
            won_value: 0,
            won_count: 0,
        };

        return NextResponse.json({
            success: true,
            // Filter state — lets the frontend show what's applied
            filter: {
                pipelineId: filterPipelineId,
                pipelineName:
                    filterPipelineId
                        ? pipelines.find((p) => Number(p.id) === filterPipelineId)?.name || null
                        : null,
            },
            // For the pipeline selector
            pipelines: pipelines.map((p) => ({ id: Number(p.id), name: p.name })),
            // Ordered stage metadata (for charts/tables)
            stages: stages.map((s) => ({
                pipelineId: Number(s.pipeline_id),
                statusKey: s.status_key,
                position: Number(s.position),
                pipelineName: s.pipeline_name || undefined,
            })),
            byStatus,
            bySource,
            byAgent,
            totals: {
                leads: Number(totals.total_leads) || 0,
                value: Number(totals.total_value) || 0,
                won: Number(totals.won_count) || 0,
                wonValue: Number(totals.won_value) || 0,
            },
        });
    } catch (error) {
        console.error("Reports API error:", error);
        return NextResponse.json(
            { success: false, message: "Failed to load reports" },
            { status: 500 }
        );
    }
}