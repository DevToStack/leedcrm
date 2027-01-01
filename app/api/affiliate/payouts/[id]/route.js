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

    const { action, method, reference, notes } = await req.json();
    if (!["mark_paid", "cancel"].includes(action)) {
        return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    const conn = await db.getConnection();

    try {
        await conn.beginTransaction();

        const [[payout]] = await conn.execute(
            `SELECT p.id, p.affiliate_id, p.amount, p.status, a.tenant_id
             FROM affiliate_payouts p
             JOIN affiliates a ON a.id = p.affiliate_id
             WHERE p.id = ? FOR UPDATE`,
            [params.id]
        );
        if (!payout) {
            await conn.rollback();
            return NextResponse.json({ error: "Not found" }, { status: 404 });
        }
        if (Number(payout.tenant_id) !== Number(user.tenant_id)) {
            await conn.rollback();
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        if (action === "mark_paid") {
            if (payout.status === "paid") {
                await conn.rollback();
                return NextResponse.json({ error: "Already paid" }, { status: 400 });
            }
            await conn.execute(
                `UPDATE affiliate_payouts
                 SET status = 'paid', paid_at = NOW(),
                     method = COALESCE(?, method),
                     reference = COALESCE(?, reference),
                     notes = COALESCE(?, notes),
                     updated_at = NOW()
                 WHERE id = ?`,
                [method || null, reference || null, notes || null, params.id]
            );
        } else {
            if (payout.status === "paid") {
                await conn.rollback();
                return NextResponse.json(
                    { error: "Cannot cancel a paid payout" },
                    { status: 400 }
                );
            }
            await conn.execute(
                `UPDATE affiliate_payouts
                 SET status = 'cancelled',
                     notes = COALESCE(?, notes), updated_at = NOW()
                 WHERE id = ?`,
                [notes || null, params.id]
            );
            await conn.execute(
                `UPDATE affiliate_commissions
                 SET payout_id = NULL, status = 'approved', paid_at = NULL,
                     updated_at = NOW()
                 WHERE payout_id = ?`,
                [params.id]
            );
            await conn.execute(
                `UPDATE affiliates
                 SET total_paid = GREATEST(total_paid - ?, 0), updated_at = NOW()
                 WHERE id = ?`,
                [Number(payout.amount), payout.affiliate_id]
            );
        }

        await conn.commit();
        return NextResponse.json({ ok: true });
    } catch (e) {
        await conn.rollback();
        console.error(e);
        return NextResponse.json({ error: "Failed" }, { status: 500 });
    } finally {
        conn.release();
    }
}