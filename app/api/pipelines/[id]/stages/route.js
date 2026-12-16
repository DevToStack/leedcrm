import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

const COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

/* GET — list stages for this pipeline */
export async function GET(_, { params }) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const { id } = await params;
    const pipelineId = Number(id);
    if (!Number.isInteger(pipelineId) || pipelineId <= 0) {
        return NextResponse.json({ success: false, message: "Invalid id" }, { status: 400 });
    }

    const [p] = await db.execute(
        "SELECT id FROM pipelines WHERE id = ? AND tenant_id = ? LIMIT 1",
        [pipelineId, user.tenant_id]
    );
    if (!p[0]) return NextResponse.json({ success: false, message: "Pipeline not found" }, { status: 404 });

    const [stages] = await db.execute(
        `SELECT s.*, COUNT(l.id) AS lead_count,
                COALESCE(SUM(l.value), 0) AS total_value
         FROM pipeline_stages s
         LEFT JOIN leads l ON l.pipeline_id = s.pipeline_id AND l.stage_key = s.status_key
         WHERE s.pipeline_id = ?
         GROUP BY s.id
         ORDER BY s.position ASC`,
        [pipelineId]
    );

    const normalized = stages.map((s) => ({
        ...s,
        next_connected:
            s.next_connected === null || s.next_connected === undefined
                ? true
                : Boolean(s.next_connected),
    }));

    return NextResponse.json({ success: true, stages: normalized });
}

/* POST — create a new stage */
export async function POST(request, { params }) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const { id } = await params;
    const pipelineId = Number(id);
    if (!Number.isInteger(pipelineId) || pipelineId <= 0) {
        return NextResponse.json({ success: false, message: "Invalid id" }, { status: 400 });
    }

    const [p] = await db.execute(
        "SELECT id FROM pipelines WHERE id = ? AND tenant_id = ? LIMIT 1",
        [pipelineId, user.tenant_id]
    );
    if (!p[0]) return NextResponse.json({ success: false, message: "Pipeline not found" }, { status: 404 });

    const body = await request.json();
    const name = (body.name || "").trim();
    const color = COLOR_RE.test(body.color || "") ? body.color : "#6366f1";

    if (!name) {
        return NextResponse.json({ success: false, message: "Name is required." }, { status: 400 });
    }

    // Unique status_key within this pipeline
    let baseKey =
        name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40) ||
        "stage";
    let statusKey = baseKey;
    let n = 1;
    while (true) {
        const [ex] = await db.execute(
            "SELECT id FROM pipeline_stages WHERE pipeline_id = ? AND status_key = ? LIMIT 1",
            [pipelineId, statusKey]
        );
        if (!ex[0]) break;
        statusKey = `${baseKey}_${++n}`;
    }

    const [maxRow] = await db.execute(
        "SELECT COALESCE(MAX(position), -1) AS maxPos FROM pipeline_stages WHERE pipeline_id = ?",
        [pipelineId]
    );
    const position = Number(maxRow[0].maxPos) + 1;

    const [result] = await db.execute(
        `INSERT INTO pipeline_stages
            (tenant_id, pipeline_id, name, status_key, position, color, next_connected)
         VALUES (?,?,?,?,?,?,?)`,
        [user.tenant_id, pipelineId, name, statusKey, position, color, true]
    );

    return NextResponse.json(
        { success: true, id: result.insertId, status_key: statusKey },
        { status: 201 }
    );
}

/* PATCH — update one stage (name, color, position, next_connected) */
export async function PATCH(request, { params }) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const { id } = await params;
    const pipelineId = Number(id);
    if (!Number.isInteger(pipelineId) || pipelineId <= 0) {
        return NextResponse.json({ success: false, message: "Invalid id" }, { status: 400 });
    }

    const [p] = await db.execute(
        "SELECT id FROM pipelines WHERE id = ? AND tenant_id = ? LIMIT 1",
        [pipelineId, user.tenant_id]
    );
    if (!p[0]) return NextResponse.json({ success: false, message: "Pipeline not found" }, { status: 404 });

    let body;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ success: false, message: "Invalid body" }, { status: 400 });
    }

    const stageId = Number(body.stage_id);
    if (!Number.isInteger(stageId) || stageId <= 0) {
        return NextResponse.json({ success: false, message: "stage_id required" }, { status: 400 });
    }

    const [stage] = await db.execute(
        "SELECT id, status_key FROM pipeline_stages WHERE id = ? AND pipeline_id = ? LIMIT 1",
        [stageId, pipelineId]
    );
    if (!stage[0]) return NextResponse.json({ success: false, message: "Stage not found" }, { status: 404 });

    const updates = [];
    const values = [];

    if (body.name !== undefined) {
        const name = String(body.name).trim();
        if (!name) {
            return NextResponse.json({ success: false, message: "Name can't be empty" }, { status: 400 });
        }
        if (name.length > 100) {
            return NextResponse.json({ success: false, message: "Name too long (max 100)" }, { status: 400 });
        }
        updates.push("name = ?");
        values.push(name);
    }

    if (body.color !== undefined) {
        if (!COLOR_RE.test(body.color)) {
            return NextResponse.json({ success: false, message: "Invalid color" }, { status: 400 });
        }
        updates.push("color = ?");
        values.push(body.color);
    }

    if (body.position !== undefined) {
        const pos = Number(body.position);
        if (!Number.isFinite(pos)) {
            return NextResponse.json({ success: false, message: "Invalid position" }, { status: 400 });
        }
        updates.push("position = ?");
        values.push(Math.floor(pos));
    }

    if (body.next_connected !== undefined) {
        if (typeof body.next_connected !== "boolean") {
            return NextResponse.json(
                { success: false, message: "next_connected must be boolean" },
                { status: 400 }
            );
        }
        const [lastStage] = await db.execute(
            `SELECT id FROM pipeline_stages
             WHERE pipeline_id = ?
             ORDER BY position DESC
             LIMIT 1`,
            [pipelineId]
        );
        if (lastStage[0]?.id === stageId) {
            return NextResponse.json(
                {
                    success: false,
                    message: "The last stage has no next link to toggle.",
                },
                { status: 400 }
            );
        }
        updates.push("next_connected = ?");
        values.push(body.next_connected ? 1 : 0);
    }

    if (updates.length === 0) {
        return NextResponse.json({ success: false, message: "No fields to update" }, { status: 400 });
    }

    values.push(stageId, pipelineId);
    await db.execute(
        `UPDATE pipeline_stages SET ${updates.join(", ")} WHERE id = ? AND pipeline_id = ?`,
        values
    );

    return NextResponse.json({ success: true });
}

/* DELETE — remove a stage */
export async function DELETE(request, { params }) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const { id } = await params;
    const pipelineId = Number(id);
    if (!Number.isInteger(pipelineId) || pipelineId <= 0) {
        return NextResponse.json({ success: false, message: "Invalid pipeline id" }, { status: 400 });
    }

    const [p] = await db.execute(
        "SELECT id FROM pipelines WHERE id = ? AND tenant_id = ? LIMIT 1",
        [pipelineId, user.tenant_id]
    );
    if (!p[0]) return NextResponse.json({ success: false, message: "Pipeline not found" }, { status: 404 });

    const { searchParams } = new URL(request.url);
    const stageId = Number(searchParams.get("stage_id"));
    if (!Number.isInteger(stageId) || stageId <= 0) {
        return NextResponse.json({ success: false, message: "stage_id required" }, { status: 400 });
    }

    const [stage] = await db.execute(
        "SELECT id, status_key FROM pipeline_stages WHERE id = ? AND pipeline_id = ? LIMIT 1",
        [stageId, pipelineId]
    );
    if (!stage[0]) return NextResponse.json({ success: false, message: "Stage not found" }, { status: 404 });

    const [count] = await db.execute(
        "SELECT COUNT(*) AS c FROM leads WHERE pipeline_id = ? AND stage_key = ?",
        [pipelineId, stage[0].status_key]
    );
    if (Number(count[0].c) > 0) {
        return NextResponse.json(
            {
                success: false,
                message: `Cannot delete: ${count[0].c} lead(s) still in this stage.`,
            },
            { status: 400 }
        );
    }

    await db.execute(
        "DELETE FROM pipeline_stages WHERE id = ? AND pipeline_id = ?",
        [stageId, pipelineId]
    );

    return NextResponse.json({ success: true });
}