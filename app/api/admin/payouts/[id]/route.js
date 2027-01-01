// app/api/admin/payouts/[id]/route.js
import db from "@/lib/db";
import { requireAdmin } from "@/lib/admin-session";
import { ok, fail, handleError, parseJson } from "@/lib/api-helpers";

export async function PATCH(request, { params }) {
    try {
        await requireAdmin();
        const { id } = await params;
        const body = await parseJson(request);
        const { status, paid_at, method, reference, notes } = body;

        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();

            const [[payout]] = await conn.execute(
                `SELECT * FROM affiliate_payouts WHERE id = ? FOR UPDATE`,
                [id]
            );
            if (!payout) {
                await conn.rollback();
                return fail("Payout not found", 404);
            }

            const fields = [];
            const values = [];
            if (status !== undefined) { fields.push("status = ?"); values.push(status); }
            if (paid_at !== undefined) { fields.push("paid_at = ?"); values.push(paid_at); }
            if (method !== undefined) { fields.push("method = ?"); values.push(method); }
            if (reference !== undefined) { fields.push("reference = ?"); values.push(reference); }
            if (notes !== undefined) { fields.push("notes = ?"); values.push(notes); }

            if (!fields.length) {
                await conn.rollback();
                return fail("No fields to update");
            }
            values.push(id);
            await conn.execute(`UPDATE affiliate_payouts SET ${fields.join(", ")} WHERE id = ?`, values);

            if (status === "paid" && payout.status !== "paid") {
                await conn.execute(
                    `UPDATE affiliate_commissions
                     SET status = 'paid', paid_at = NOW(), payout_id = ?
                     WHERE affiliate_id = ? AND status = 'approved' AND payout_id IS NULL`,
                    [id, payout.affiliate_id]
                );
                await conn.execute(
                    `UPDATE affiliates SET total_paid = total_paid + ? WHERE id = ?`,
                    [payout.amount, payout.affiliate_id]
                );
            }

            await conn.commit();
            return ok({ updated: true });
        } catch (e) {
            await conn.rollback();
            throw e;
        } finally {
            conn.release();
        }
    } catch (err) {
        return handleError(err);
    }
}