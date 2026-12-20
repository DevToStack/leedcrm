// app/api/leads/route.js
import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { reserveLeads, releaseLeads } from "@/lib/plans";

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

    // ── Filters ──
    const pipelineId = Number(searchParams.get("pipeline_id"));
    const stageKey = searchParams.get("stage_key");
    const status = searchParams.get("status");
    const assigned = searchParams.get("assigned_to");
    const q = searchParams.get("q");
    const tagId = searchParams.get("tag_id");

    // ── Scope ──
    // "all"      → every lead in the tenant (privileged only)
    // "created"  → created_by = me
    // "assigned" → assigned_to = me
    // "mine"     → created_by = me OR assigned_to = me
    // Default: privileged → "all", otherwise → "mine"
    const isPrivileged = canViewAllLeads(user);
    const scopeParam = searchParams.get("scope");
    const VALID = ["all", "created", "assigned", "mine"];
    let scope;
    if (scopeParam && VALID.includes(scopeParam)) {
        scope = scopeParam === "all" && !isPrivileged ? "mine" : scopeParam;
    } else {
        scope = isPrivileged ? "all" : "mine";
    }

    // ── Pagination ──
    const pageRaw = Number(searchParams.get("page") || 1);
    const sizeRaw = Number(searchParams.get("pageSize") || 20);
    const page =
        Number.isFinite(pageRaw) && pageRaw > 0 ? Math.floor(pageRaw) : 1;
    const pageSize =
        Number.isFinite(sizeRaw) && sizeRaw > 0
            ? Math.min(Math.floor(sizeRaw), 100)
            : 20;
    const offset = (page - 1) * pageSize;

    // ── WHERE ──
    const where = ["l.tenant_id = ?"];
    const params = [user.tenant_id];

    // Ownership scope
    if (scope === "all") {
        // no extra clause
    } else if (scope === "created") {
        where.push("l.created_by = ?");
        params.push(user.id);
    } else if (scope === "assigned") {
        where.push("l.assigned_to = ?");
        params.push(user.id);
    } else {
        // "mine"
        where.push("(l.assigned_to = ? OR l.created_by = ?)");
        params.push(user.id, user.id);
    }

    if (pipelineId) {
        where.push("l.pipeline_id = ?");
        params.push(pipelineId);
    }

    if (stageKey) {
        where.push("l.stage_key = ?");
        params.push(stageKey);
    } else if (status) {
        where.push("l.stage_key = ?");
        params.push(status);
    }

    if (assigned) {
        where.push("l.assigned_to = ?");
        params.push(assigned);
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
            cu.name AS created_by_name,
            GROUP_CONCAT(
                DISTINCT CONCAT(t.id, ':', t.name, ':', t.color)
                ORDER BY t.name
                SEPARATOR '|'
            ) AS tags_raw
        FROM leads l
        LEFT JOIN users u  ON u.id  = l.assigned_to
        LEFT JOIN users cu ON cu.id = l.created_by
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
        scope,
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
        pipeline_id,
        stage_key,
        status,
    } = body;

    if (!first_name || !String(first_name).trim()) {
        return NextResponse.json(
            { success: false, message: "Name is required." },
            { status: 400 }
        );
    }

    const pipelineId = Number(pipeline_id);
    if (!Number.isInteger(pipelineId) || pipelineId <= 0) {
        return NextResponse.json(
            { success: false, message: "pipeline_id is required." },
            { status: 400 }
        );
    }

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

    // (pipeline check stays exactly as-is — lines before this are unchanged)

    // ── Resolve stage (unchanged) ──
    let resolvedStageKey = (stage_key || status || "")
        .toString()
        .trim()
        .toLowerCase();

    if (!resolvedStageKey) {
        const [firstStage] = await db.execute(
            `SELECT status_key FROM pipeline_stages
             WHERE pipeline_id = ?
             ORDER BY position ASC LIMIT 1`,
            [pipelineId]
        );
        resolvedStageKey = firstStage[0]?.status_key || "new";
    }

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

    // ── Transaction: reserve slot + insert lead ──
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();

        const reserved = await reserveLeads(conn, user.tenant_id, 1);
        if (!reserved.ok) {
            await conn.rollback();
            if (reserved.code === "LEAD_LIMIT") {
                return NextResponse.json(
                    {
                        success: false,
                        code: "LEAD_LIMIT",
                        message: `Your ${reserved.plan} plan allows ${reserved.limit.toLocaleString()} leads per month. You've used all of them this cycle. Upgrade for more, or wait until your cycle resets.`,
                        plan: reserved.plan,
                        limit: reserved.limit,
                        current: reserved.current,
                        requested: reserved.requested,
                    },
                    { status: 403 }
                );
            }
            // NO_SUBSCRIPTION
            return NextResponse.json(
                { success: false, message: "No active subscription." },
                { status: 403 }
            );
        }

        const [result] = await conn.execute(
            `INSERT INTO leads
                (tenant_id, pipeline_id, stage_key, status, assigned_to, created_by,
                 first_name, last_name, email, phone, company, job_title,
                 source, priority, value, notes, cycle_started_at)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
            [
                user.tenant_id,
                pipelineId,
                resolvedStageKey,
                resolvedStageKey,
                clean(assigned_to),
                user.id,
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
                reserved.cycleStartedAt,
            ]
        );

        await conn.commit();
        return NextResponse.json(
            { success: true, id: result.insertId },
            { status: 201 }
        );
    } catch (e) {
        await conn.rollback();
        // If the INSERT failed after a successful reserve, refund the slot
        if (e?.__reserved) {
            try {
                await releaseLeads(conn, user.tenant_id, 1);
            } catch { /* best-effort */ }
        }
        return NextResponse.json(
            { success: false, message: e.message || "Failed to create lead" },
            { status: 500 }
        );
    } finally {
        conn.release();
    }
}