import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET(_, { params }) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const { id } = await params;
    const leadId = Number(id);
    if (!Number.isInteger(leadId) || leadId <= 0) {
        return NextResponse.json({ success: false, message: "Invalid id" }, { status: 400 });
    }

    const [leads] = await db.execute(
        `SELECT l.*, u.name AS assigned_name
         FROM leads l LEFT JOIN users u ON u.id = l.assigned_to
         WHERE l.id = ? AND l.tenant_id = ? LIMIT 1`,
        [leadId, user.tenant_id]
    );
    if (!leads[0]) return NextResponse.json({ success: false }, { status: 404 });

    const [activities] = await db.execute(
        `SELECT a.*, u.name AS user_name
         FROM lead_activities a LEFT JOIN users u ON u.id = a.user_id
         WHERE a.lead_id = ? ORDER BY a.created_at DESC`,
        [leadId]
    );
    const [tasks] = await db.execute(
        "SELECT * FROM tasks WHERE lead_id = ? ORDER BY due_date ASC",
        [leadId]
    );
    const [attachments] = await db.execute(
        "SELECT * FROM attachments WHERE lead_id = ? ORDER BY created_at DESC",
        [leadId]
    );

    // ← NEW: list of assignable teammates
    const [assignableUsers] = await db.execute(
        `SELECT id, name, email, role
         FROM users
         WHERE tenant_id = ? AND is_active = TRUE
         ORDER BY name ASC`,
        [user.tenant_id]
    );

    return NextResponse.json({
        success: true,
        lead: leads[0],
        activities,
        tasks,
        attachments,
        assignableUsers,
    });
}

export async function PATCH(request, { params }) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const { id } = await params;
    const leadId = Number(id);
    if (!Number.isInteger(leadId) || leadId <= 0) {
        return NextResponse.json(
            { success: false, message: "Invalid id" },
            { status: 400 }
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

    // Load the lead first — we need its pipeline_id to validate stage_key
    const [leadRows] = await db.execute(
        "SELECT id, pipeline_id FROM leads WHERE id = ? AND tenant_id = ? LIMIT 1",
        [leadId, user.tenant_id]
    );
    if (!leadRows[0]) {
        return NextResponse.json(
            { success: false, message: "Lead not found" },
            { status: 404 }
        );
    }
    const lead = leadRows[0];

    const allowed = [
        "first_name", "last_name", "email", "phone", "company",
        "job_title", "source", "stage_key", "priority", "value",
        "notes", "assigned_to",
    ];
    const fields = [];
    const values = [];

    for (const key of allowed) {
        if (body[key] === undefined) continue;

        // ── special case: assigned_to ──
        if (key === "assigned_to") {
            const v = body.assigned_to;
            if (v === null || v === "" || v === "unassigned") {
                fields.push("assigned_to = ?");
                values.push(null);
            } else {
                const n = Number(v);
                if (!Number.isInteger(n) || n <= 0) {
                    return NextResponse.json(
                        { success: false, message: "Invalid assigned_to" },
                        { status: 400 }
                    );
                }
                const [u] = await db.execute(
                    "SELECT id FROM users WHERE id = ? AND tenant_id = ? AND is_active = TRUE LIMIT 1",
                    [n, user.tenant_id]
                );
                if (!u[0]) {
                    return NextResponse.json(
                        { success: false, message: "Assignee not found" },
                        { status: 400 }
                    );
                }
                fields.push("assigned_to = ?");
                values.push(n);
            }
            continue;
        }

        // ── special case: stage_key ──
        if (key === "stage_key") {
            const stageKey = String(body.stage_key || "").trim().toLowerCase();
            if (!stageKey) {
                return NextResponse.json(
                    { success: false, message: "stage_key can't be empty" },
                    { status: 400 }
                );
            }
            // Must exist in this lead's pipeline
            const [stage] = await db.execute(
                `SELECT status_key FROM pipeline_stages
                 WHERE pipeline_id = ? AND status_key = ? LIMIT 1`,
                [lead.pipeline_id, stageKey]
            );
            if (!stage[0]) {
                return NextResponse.json(
                    {
                        success: false,
                        message: `Unknown stage "${stageKey}" for this pipeline.`,
                    },
                    { status: 400 }
                );
            }
            fields.push("stage_key = ?");
            values.push(stageKey);
            continue;
        }

        // ── generic field ──
        fields.push(`${key} = ?`);
        values.push(body[key] === undefined ? null : body[key]);
    }

    if (!fields.length) {
        return NextResponse.json(
            { success: false, message: "No fields" },
            { status: 400 }
        );
    }

    values.push(leadId, user.tenant_id);
    await db.execute(
        `UPDATE leads SET ${fields.join(", ")} WHERE id = ? AND tenant_id = ?`,
        values
    );

    return NextResponse.json({ success: true });
}

export async function DELETE(_, { params }) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const { id } = await params;
    const leadId = Number(id);
    if (!Number.isInteger(leadId) || leadId <= 0) {
        return NextResponse.json({ success: false, message: "Invalid id" }, { status: 400 });
    }

    await db.execute(
        "DELETE FROM leads WHERE id = ? AND tenant_id = ?",
        [leadId, user.tenant_id]
    );
    return NextResponse.json({ success: true });
}