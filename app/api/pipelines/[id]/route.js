import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

/* ──────────────────────────────────────────────────────────────
   GET /api/pipelines/:id — one pipeline + its stages
   ────────────────────────────────────────────────────────────── */
export async function GET(_, { params }) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const { id } = await params;
    const pipelineId = Number(id);
    if (!Number.isInteger(pipelineId) || pipelineId <= 0) {
        return NextResponse.json(
            { success: false, message: "Invalid id" },
            { status: 400 }
        );
    }

    const [pipelines] = await db.execute(
        `SELECT id, name, is_default, position, created_at
         FROM pipelines
         WHERE id = ? AND tenant_id = ?
         LIMIT 1`,
        [pipelineId, user.tenant_id]
    );
    if (!pipelines[0]) {
        return NextResponse.json(
            { success: false, message: "Pipeline not found" },
            { status: 404 }
        );
    }

    const [stages] = await db.execute(
        `SELECT s.id, s.name, s.status_key, s.position, s.color,
                COUNT(l.id) AS lead_count,
                COALESCE(SUM(l.value), 0) AS total_value
         FROM pipeline_stages s
         LEFT JOIN leads l
           ON l.pipeline_id = s.pipeline_id
          AND l.stage_key  = s.status_key
         WHERE s.pipeline_id = ?
         GROUP BY s.id
         ORDER BY s.position ASC`,
        [pipelineId]
    );

    return NextResponse.json({
        success: true,
        pipeline: pipelines[0],
        stages,
    });
}

/* ──────────────────────────────────────────────────────────────
   PATCH /api/pipelines/:id — rename / change default / reorder
   ────────────────────────────────────────────────────────────── */
export async function PATCH(request, { params }) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const { id } = await params;
    const pipelineId = Number(id);
    if (!Number.isInteger(pipelineId) || pipelineId <= 0) {
        return NextResponse.json(
            { success: false, message: "Invalid id" },
            { status: 400 }
        );
    }

    // Verify the pipeline belongs to this tenant
    const [existing] = await db.execute(
        "SELECT id, is_default FROM pipelines WHERE id = ? AND tenant_id = ? LIMIT 1",
        [pipelineId, user.tenant_id]
    );
    if (!existing[0]) {
        return NextResponse.json(
            { success: false, message: "Pipeline not found" },
            { status: 404 }
        );
    }

    let body;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json(
            { success: false, message: "Invalid request body" },
            { status: 400 }
        );
    }

    const updates = [];
    const values = [];

    // ── name ──
    if (body.name !== undefined) {
        const name = String(body.name).trim();
        if (!name) {
            return NextResponse.json(
                { success: false, message: "Name can't be empty" },
                { status: 400 }
            );
        }
        if (name.length > 255) {
            return NextResponse.json(
                { success: false, message: "Name too long (max 255)" },
                { status: 400 }
            );
        }
        updates.push("name = ?");
        values.push(name);
    }

    // ── position ──
    if (body.position !== undefined) {
        const pos = Number(body.position);
        if (!Number.isFinite(pos)) {
            return NextResponse.json(
                { success: false, message: "Invalid position" },
                { status: 400 }
            );
        }
        updates.push("position = ?");
        values.push(Math.floor(pos));
    }

    // ── is_default ──
    if (body.is_default !== undefined) {
        if (typeof body.is_default !== "boolean") {
            return NextResponse.json(
                { success: false, message: "is_default must be boolean" },
                { status: 400 }
            );
        }
        if (body.is_default === true) {
            // Unset all other defaults for this tenant first
            await db.execute(
                "UPDATE pipelines SET is_default = FALSE WHERE tenant_id = ?",
                [user.tenant_id]
            );
        } else if (existing[0].is_default) {
            // Refuse to unset the last default — every tenant needs one
            const [countRow] = await db.execute(
                "SELECT COUNT(*) AS c FROM pipelines WHERE tenant_id = ? AND is_default = TRUE",
                [user.tenant_id]
            );
            if (Number(countRow[0].c) <= 1) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Can't unset the only default pipeline.",
                    },
                    { status: 400 }
                );
            }
        }
        updates.push("is_default = ?");
        values.push(body.is_default);
    }

    if (updates.length === 0) {
        return NextResponse.json(
            { success: false, message: "No fields to update" },
            { status: 400 }
        );
    }

    values.push(pipelineId, user.tenant_id);
    await db.execute(
        `UPDATE pipelines SET ${updates.join(", ")} WHERE id = ? AND tenant_id = ?`,
        values
    );

    return NextResponse.json({ success: true });
}

/* ──────────────────────────────────────────────────────────────
   DELETE /api/pipelines/:id
   ────────────────────────────────────────────────────────────── */
export async function DELETE(_, { params }) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const { id } = await params;
    const pipelineId = Number(id);
    if (!Number.isInteger(pipelineId) || pipelineId <= 0) {
        return NextResponse.json(
            { success: false, message: "Invalid id" },
            { status: 400 }
        );
    }

    const [rows] = await db.execute(
        "SELECT is_default FROM pipelines WHERE id = ? AND tenant_id = ? LIMIT 1",
        [pipelineId, user.tenant_id]
    );
    if (!rows[0]) {
        return NextResponse.json(
            { success: false, message: "Pipeline not found" },
            { status: 404 }
        );
    }
    if (rows[0].is_default) {
        return NextResponse.json(
            {
                success: false,
                message: "Cannot delete the default pipeline. Set another as default first.",
            },
            { status: 400 }
        );
    }

    // Refuse if leads are still inside
    const [countRows] = await db.execute(
        "SELECT COUNT(*) AS c FROM leads WHERE pipeline_id = ?",
        [pipelineId]
    );
    if (Number(countRows[0].c) > 0) {
        return NextResponse.json(
            {
                success: false,
                message: `Cannot delete: ${countRows[0].c} lead(s) still in this pipeline. Move them first.`,
            },
            { status: 400 }
        );
    }

    // Clean up stages (FK does this if ON DELETE CASCADE, but be explicit)
    await db.execute(
        "DELETE FROM pipeline_stages WHERE pipeline_id = ?",
        [pipelineId]
    );
    await db.execute(
        "DELETE FROM pipelines WHERE id = ? AND tenant_id = ?",
        [pipelineId, user.tenant_id]
    );

    return NextResponse.json({ success: true });
}