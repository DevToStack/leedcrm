import { NextResponse } from "next/server";
import db from "@/lib/db";
import { requireUser, isOwner } from "@/lib/session";

export async function PATCH(req, { params }) {
    let user;
    try {
        user = await requireUser();
    } catch (e) {
        return NextResponse.json({ error: e.message }, { status: e.status || 401 });
    }

    if (!isOwner(user)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { action, notes } = await req.json();
    if (!["approve", "reject"].includes(action)) {
        return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    const newStatus = action === "approve" ? "approved" : "rejected";
    const conn = await db.getConnection();

    try {
        await conn.beginTransaction();

        const [[row]] = await conn.execute(
            `SELECT c.id, c.affiliate_id, c.status, c.commission_amount, a.tenant_id
             FROM affiliate_commissions c
             JOIN affiliates a ON a.id = c.affiliate_id
             WHERE c.id = ? FOR UPDATE`,
            [params.id]
        );

        if (!row) {
            await conn.rollback();
            return NextResponse.json({ error: "Not found" }, { status: 404 });
        }
        // tenant guard
        if (Number(row.tenant_id) !== Number(user.tenant_id)) {
            await conn.rollback();
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }
        if (row.status !== "pending") {
            await conn.rollback();
            return NextResponse.json(
                { error: `Cannot ${action} a commission in status '${row.status}'` },
                { status: 400 }
            );
        }

        if (action === "approve") {
            await conn.execute(
                `UPDATE affiliate_commissions
                 SET status = 'approved', approved_at = NOW(),
                     notes = COALESCE(?, notes), updated_at = NOW()
                 WHERE id = ?`,
                [notes || null, params.id]
            );
        } else {
            await conn.execute(
                `UPDATE affiliate_commissions
                 SET status = 'rejected',
                     notes = COALESCE(?, notes), updated_at = NOW()
                 WHERE id = ?`,
                [notes || null, params.id]
            );
            await conn.execute(
                `UPDATE affiliates
                 SET total_earned = GREATEST(total_earned - ?, 0), updated_at = NOW()
                 WHERE id = ?`,
                [Number(row.commission_amount), row.affiliate_id]
            );
        }

        await conn.commit();
        return NextResponse.json({ ok: true, status: newStatus });
    } catch (e) {
        await conn.rollback();
        console.error(e);
        return NextResponse.json({ error: "Update failed" }, { status: 500 });
    } finally {
        conn.release();
    }
}