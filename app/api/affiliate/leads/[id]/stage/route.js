// app/api/affiliate/leads/[id]/stage/route.js
import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function POST(request, { params }) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    let {id} = await params;
    id=Number(id);
    if (!Number.isInteger(id) || id <= 0) {
        return NextResponse.json(
            { success: false, message: "Invalid lead id" },
            { status: 400 }
        );
    }

    let body;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json(
            { success: false, message: "Invalid JSON" },
            { status: 400 }
        );
    }
    const stageKey = String(body?.stage_key || "").trim().toLowerCase();
    if (!stageKey) {
        return NextResponse.json(
            { success: false, message: "stage_key is required" },
            { status: 400 }
        );
    }

    const [affRows] = await db.execute(
        `SELECT id FROM affiliates WHERE user_id = ? LIMIT 1`,
        [user.id]
    );
    const affiliate = affRows[0];
    if (!affiliate) {
        return NextResponse.json(
            { success: false, message: "Not an affiliate" },
            { status: 403 }
        );
    }

    // Verify the stage belongs to this affiliate's pipeline
    const [stageRows] = await db.execute(
        `SELECT s.status_key
         FROM affiliate_pipeline_stages s
         JOIN affiliate_pipelines p ON p.id = s.pipeline_id
         WHERE p.affiliate_id = ? AND s.status_key = ?
         LIMIT 1`,
        [affiliate.id, stageKey]
    );
    if (!stageRows[0]) {
        return NextResponse.json(
            { success: false, message: "Unknown stage for this pipeline" },
            { status: 400 }
        );
    }

    // Update only if the lead belongs to this affiliate
    const [result] = await db.execute(
        `UPDATE affiliate_leads
         SET stage_key = ?
         WHERE id = ? AND affiliate_id = ?`,
        [stageKey, id, affiliate.id]
    );
    if (result.affectedRows === 0) {
        return NextResponse.json(
            { success: false, message: "Lead not found" },
            { status: 404 }
        );
    }

    return NextResponse.json({ success: true, id, stage_key: stageKey });
}