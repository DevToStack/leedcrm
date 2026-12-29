// app/api/affiliate/stages/route.js
import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

async function resolveAffiliate(userId) {
    const [rows] = await db.execute(
        `SELECT id, referral_code, commission_rate, status
         FROM affiliates WHERE user_id = ? LIMIT 1`,
        [userId]
    );
    return rows[0] || null;
}

async function ensurePipeline(affiliateId) {
    // affiliate_pipelines.affiliate_id is UNIQUE — fetch or create
    const [rows] = await db.execute(
        `SELECT id, name FROM affiliate_pipelines WHERE affiliate_id = ? LIMIT 1`,
        [affiliateId]
    );
    if (rows[0]) return rows[0];

    const [result] = await db.execute(
        `INSERT INTO affiliate_pipelines (affiliate_id) VALUES (?)`,
        [affiliateId]
    );
    return { id: result.insertId, name: "My Referrals" };
}

export async function GET() {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const affiliate = await resolveAffiliate(user.id);
    if (!affiliate) {
        return NextResponse.json({
            success: true,
            isAffiliate: false,
            pipeline: null,
            stages: [],
            counts: {},
            total: 0,
        });
    }

    const pipeline = await ensurePipeline(affiliate.id);

    // Stages (include id so the PUT can reference them)
    const [stages] = await db.execute(
        `SELECT id, status_key, name, position, color, is_won, is_lost
         FROM affiliate_pipeline_stages
         WHERE pipeline_id = ?
         ORDER BY position ASC`,
        [pipeline.id]
    );

    // Per-stage lead counts (one query, grouped)
    const [countRows] = await db.execute(
        `SELECT stage_key, COUNT(*) AS count
         FROM affiliate_leads
         WHERE affiliate_id = ?
         GROUP BY stage_key`,
        [affiliate.id]
    );
    const counts = {};
    let total = 0;
    for (const r of countRows) {
        counts[r.stage_key] = Number(r.count) || 0;
        total += Number(r.count) || 0;
    }

    return NextResponse.json({
        success: true,
        isAffiliate: true,
        pipeline,
        stages,
        counts,
        total,
    });
}

const KEY_RE = /^[a-z0-9_]{1,64}$/;
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export async function PUT(request) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    let body;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json(
            { success: false, message: "Invalid JSON" },
            { status: 400 }
        );
    }

    const incoming = Array.isArray(body?.stages) ? body.stages : null;
    if (!incoming || incoming.length === 0) {
        return NextResponse.json(
            { success: false, message: "stages[] is required" },
            { status: 400 }
        );
    }
    if (incoming.length > 50) {
        return NextResponse.json(
            { success: false, message: "Too many stages (max 50)" },
            { status: 400 }
        );
    }

    // ── Validate + normalize ──
    const seenKeys = new Set();
    let wonCount = 0;
    let lostCount = 0;

    const normalized = incoming.map((s, idx) => {
        const status_key = String(s.status_key || "")
            .trim()
            .toLowerCase();
        const name = String(s.name || "").trim();
        const color = COLOR_RE.test(s.color || "")
            ? s.color
            : "#6366f1";
        const is_won = s.is_won ? 1 : 0;
        const is_lost = s.is_lost ? 1 : 0;

        if (!KEY_RE.test(status_key)) {
            throw Object.assign(new Error(`Invalid status_key: "${status_key}"`), {
                status: 400,
            });
        }
        if (seenKeys.has(status_key)) {
            throw Object.assign(new Error(`Duplicate status_key: "${status_key}"`), {
                status: 409,
            });
        }
        seenKeys.add(status_key);

        if (!name || name.length > 128) {
            throw Object.assign(
                new Error(`Stage name must be 1–128 characters (got "${name}")`),
                { status: 400 }
            );
        }
        if (is_won && is_lost) {
            throw Object.assign(
                new Error(`Stage "${name}" cannot be both won and lost`),
                { status: 400 }
            );
        }
        wonCount += is_won;
        lostCount += is_lost;

        return {
            id: Number.isInteger(s.id) && s.id > 0 ? s.id : null,
            status_key,
            name,
            color,
            is_won,
            is_lost,
            position: idx, // server controls order = array order
        };
    });

    if (wonCount > 1) {
        return NextResponse.json(
            { success: false, message: "Only one stage can be marked as Won" },
            { status: 400 }
        );
    }
    if (lostCount > 1) {
        return NextResponse.json(
            { success: false, message: "Only one stage can be marked as Lost" },
            { status: 400 }
        );
    }

    const affiliate = await resolveAffiliate(user.id);
    if (!affiliate) {
        return NextResponse.json(
            { success: false, message: "Not an affiliate" },
            { status: 403 }
        );
    }

    // Fetch or create the pipeline
    const [pipeRows] = await db.execute(
        `SELECT id FROM affiliate_pipelines WHERE affiliate_id = ? LIMIT 1`,
        [affiliate.id]
    );
    let pipelineId = pipeRows[0]?.id;
    if (!pipelineId) {
        const [result] = await db.execute(
            `INSERT INTO affiliate_pipelines (affiliate_id) VALUES (?)`,
            [affiliate.id]
        );
        pipelineId = result.insertId;
    }

    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();

        // Current rows in DB
        const [current] = await conn.execute(
            `SELECT id, status_key FROM affiliate_pipeline_stages WHERE pipeline_id = ?`,
            [pipelineId]
        );
        const currentById = new Map(current.map((r) => [r.id, r]));
        const currentKeys = new Map(current.map((r) => [r.status_key, r.id]));

        // 1. Delete stages that are no longer in the payload
        const keepIds = new Set(
            normalized.filter((s) => s.id).map((s) => s.id)
        );
        const toDelete = current
            .filter((r) => !keepIds.has(r.id))
            .map((r) => r.id);

        if (toDelete.length > 0) {
            // Refuse if any of these stages has leads
            const placeholders = toDelete.map(() => "?").join(",");
            const [used] = await conn.execute(
                `SELECT stage_key, COUNT(*) AS count
                 FROM affiliate_leads
                 WHERE affiliate_id = ? AND stage_key IN (
                     SELECT status_key FROM affiliate_pipeline_stages
                     WHERE id IN (${placeholders})
                 )
                 GROUP BY stage_key`,
                [affiliate.id, ...toDelete]
            );
            if (used.length > 0) {
                const summary = used
                    .map((u) => `${u.count} in "${u.stage_key}"`)
                    .join(", ");
                throw Object.assign(
                    new Error(
                        `Cannot delete stages that still have referrals: ${summary}. Move those referrals first.`
                    ),
                    { status: 409 }
                );
            }
            await conn.execute(
                `DELETE FROM affiliate_pipeline_stages
                 WHERE pipeline_id = ? AND id IN (${placeholders})`,
                [pipelineId, ...toDelete]
            );
        }

        // 2. Upsert (update by id, insert new)
        for (const s of normalized) {
            if (s.id && currentById.has(s.id)) {
                // Update — but a key change must not collide with another row
                const existingByKey = currentKeys.get(s.status_key);
                if (existingByKey && existingByKey !== s.id) {
                    throw Object.assign(
                        new Error(
                            `status_key "${s.status_key}" already exists on another stage`
                        ),
                        { status: 409 }
                    );
                }
                await conn.execute(
                    `UPDATE affiliate_pipeline_stages
                     SET status_key = ?, name = ?, position = ?, color = ?, is_won = ?, is_lost = ?
                     WHERE id = ? AND pipeline_id = ?`,
                    [
                        s.status_key,
                        s.name,
                        s.position,
                        s.color,
                        s.is_won,
                        s.is_lost,
                        s.id,
                        pipelineId,
                    ]
                );
            } else {
                // Insert new — key must be free
                if (currentKeys.has(s.status_key)) {
                    throw Object.assign(
                        new Error(
                            `status_key "${s.status_key}" already exists`
                        ),
                        { status: 409 }
                    );
                }
                await conn.execute(
                    `INSERT INTO affiliate_pipeline_stages
                        (pipeline_id, status_key, name, position, color, is_won, is_lost)
                     VALUES (?, ?, ?, ?, ?, ?, ?)`,
                    [
                        pipelineId,
                        s.status_key,
                        s.name,
                        s.position,
                        s.color,
                        s.is_won,
                        s.is_lost,
                    ]
                );
                currentKeys.set(s.status_key, true);
            }
        }

        await conn.commit();
    } catch (err) {
        await conn.rollback();
        console.error("[affiliate/stages PUT]", err);
        const status = err.status || 500;
        return NextResponse.json(
            { success: false, message: err.message || "Failed to save pipeline" },
            { status }
        );
    } finally {
        conn.release();
    }

    // Return the fresh list
    const [stages] = await db.execute(
        `SELECT id, status_key, name, position, color, is_won, is_lost
         FROM affiliate_pipeline_stages
         WHERE pipeline_id = ?
         ORDER BY position ASC`,
        [pipelineId]
    );

    return NextResponse.json({ success: true, stages });
}