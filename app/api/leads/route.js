import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { checkCanAddLead } from "@/lib/plan-limits";

export async function GET(request) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const { searchParams } = new URL(request.url);

    // ── Filters ──
    const pipelineId = Number(searchParams.get("pipeline_id"));
    const stageKey = searchParams.get("stage_key");
    const status = searchParams.get("status");          // legacy fallback
    const assigned = searchParams.get("assigned_to");
    const q = searchParams.get("q");
    const tagId = searchParams.get("tag_id");

    // ── Pagination ──
    const pageRaw = Number(searchParams.get("page") || 1);
    const sizeRaw = Number(searchParams.get("pageSize") || 20);
    const page = Number.isFinite(pageRaw) && pageRaw > 0 ? Math.floor(pageRaw) : 1;
    const pageSize =
        Number.isFinite(sizeRaw) && sizeRaw > 0
            ? Math.min(Math.floor(sizeRaw), 100)
            : 20;
    const offset = (page - 1) * pageSize;

    // ── WHERE ──
    const where = ["l.tenant_id = ?"];
    const params = [user.tenant_id];

    if (pipelineId) { where.push("l.pipeline_id = ?"); params.push(pipelineId); }

    // Prefer stage_key; fall back to legacy `status` if no stage_key sent
    if (stageKey) {
        where.push("l.stage_key = ?");
        params.push(stageKey);
    } else if (status) {
        where.push("l.stage_key = ?");
        params.push(status);
    }

    if (assigned) { where.push("l.assigned_to = ?"); params.push(assigned); }
    if (tagId) {
        where.push("EXISTS (SELECT 1 FROM lead_tags WHERE lead_id = l.id AND tag_id = ?)");
        params.push(tagId);
    }
    if (q) {
        where.push("(l.first_name LIKE ? OR l.last_name LIKE ? OR l.email LIKE ? OR l.company LIKE ?)");
        const like = `%${q}%`;
        params.push(like, like, like, like);
    }

    const whereSql = where.join(" AND ");

    // ── Count ──
    const [countRows] = await db.execute(
        `SELECT COUNT(*) AS total FROM leads l WHERE ${whereSql}`,
        params
    );
    const total = Number(countRows[0]?.total) || 0;

    // ── Page of leads with tags ──
    const sql = `
        SELECT
            l.*,
            u.name AS assigned_name,
            GROUP_CONCAT(
                DISTINCT CONCAT(t.id, ':', t.name, ':', t.color)
                ORDER BY t.name
                SEPARATOR '|'
            ) AS tags_raw
        FROM leads l
        LEFT JOIN users u ON u.id = l.assigned_to
        LEFT JOIN lead_tags lt ON lt.lead_id = l.id
        LEFT JOIN tags t ON t.id = lt.tag_id
        WHERE ${whereSql}
        GROUP BY l.id
        ORDER BY l.created_at DESC
        LIMIT ${pageSize} OFFSET ${offset}`;

    const [rows] = await db.execute(sql, [...params]);

    const leads = rows.map((r) => {
        const tags = (r.tags_raw || "")
            .split("|")
            .filter(Boolean)
            .map((s) => {
                const [id, name, color] = s.split(":");
                return { id: Number(id), name, color };
            });
        const { tags_raw, ...rest } = r;
        return { ...rest, tags };
    });

    return NextResponse.json({
        success: true,
        leads,
        total,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
    });
}

export async function POST(request) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    let body;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json(
            { success: false, message: "Invalid request body." },
            { status: 400 }
        );
    }

    const {
        first_name, last_name, email, phone, company, job_title,
        source, priority = "medium", value = 0, notes,
        assigned_to = null,
        pipeline_id,             // required now
        stage_key,               // preferred
        status,                  // legacy fallback
    } = body;

    // ── Validate name/email ──
    if (!first_name && !last_name && !email) {
        return NextResponse.json(
            { success: false, message: "At least a name or email is required." },
            { status: 400 }
        );
    }

    // ── Pipeline required ──
    const pipelineId = Number(pipeline_id);
    if (!Number.isInteger(pipelineId) || pipelineId <= 0) {
        return NextResponse.json(
            { success: false, message: "pipeline_id is required." },
            { status: 400 }
        );
    }

    // ── Verify pipeline belongs to tenant ──
    const [p] = await db.execute(
        "SELECT id FROM pipelines WHERE id = ? AND tenant_id = ? LIMIT 1",
        [pipelineId, user.tenant_id]
    );
    if (!p[0]) {
        return NextResponse.json(
            { success: false, message: "Pipeline not found." },
            { status: 404 }
        );
    }

    // ── Plan limit check ──
    const blocked = await checkCanAddLead(pipelineId);
    if (blocked) {
        return NextResponse.json({ success: false, ...blocked }, { status: 403 });
    }

    // ── Resolve stage_key ──
    // Prefer stage_key; fallback to status; fallback to the first stage of the pipeline
    let resolvedStageKey = (stage_key || status || "").toString().trim().toLowerCase();

    if (!resolvedStageKey) {
        const [firstStage] = await db.execute(
            `SELECT status_key FROM pipeline_stages
             WHERE pipeline_id = ?
             ORDER BY position ASC LIMIT 1`,
            [pipelineId]
        );
        resolvedStageKey = firstStage[0]?.status_key || "new";
    }

    // ── Validate the stage exists in this pipeline ──
    const [stage] = await db.execute(
        `SELECT status_key FROM pipeline_stages
         WHERE pipeline_id = ? AND status_key = ? LIMIT 1`,
        [pipelineId, resolvedStageKey]
    );
    if (!stage[0]) {
        return NextResponse.json(
            {
                success: false,
                message: `Unknown stage "${resolvedStageKey}" for this pipeline.`,
            },
            { status: 400 }
        );
    }

    const clean = (v) => (v === undefined || v === "" ? null : v);

    // ── Insert ──
    const [result] = await db.execute(
        `INSERT INTO leads
            (tenant_id, pipeline_id, stage_key, assigned_to,
             first_name, last_name, email, phone, company, job_title,
             source, priority, value, notes)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
            user.tenant_id,
            pipelineId,
            resolvedStageKey,
            clean(assigned_to),
            clean(first_name),
            clean(last_name),
            clean(email),
            clean(phone),
            clean(company),
            clean(job_title),
            clean(source),
            priority || "medium",
            Number(value) || 0,
            clean(notes),
        ]
    );

    return NextResponse.json(
        { success: true, id: result.insertId },
        { status: 201 }
    );
}