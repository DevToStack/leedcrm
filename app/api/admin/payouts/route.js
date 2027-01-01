// app/api/admin/payouts/route.js
import db from "@/lib/db";
import { requireAdmin } from "@/lib/admin-session";
import { ok, fail, handleError, parseJson } from "@/lib/api-helpers";

export async function GET(request) {
    try {
        await requireAdmin();
        const { searchParams } = new URL(request.url);
        const status = searchParams.get("status") || "";
        const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
        const limit = Math.min(100, parseInt(searchParams.get("limit") || "20", 10));
        const offset = (page - 1) * limit;

        let where = "WHERE 1=1";
        const params = [];
        if (status) {
            where += " AND p.status = ?";
            params.push(status);
        }

        const [rows] = await db.execute(
            `SELECT p.*, a.referral_code, u.name AS affiliate_name, u.email AS affiliate_email
             FROM affiliate_payouts p
             INNER JOIN affiliates a ON a.id = p.affiliate_id
             INNER JOIN users u ON u.id = a.user_id
             ${where}
             ORDER BY p.created_at DESC
             LIMIT ${limit} OFFSET ${offset}`,
            params
        );

        const [[{ total }]] = await db.execute(
            `SELECT COUNT(*) AS total FROM affiliate_payouts p ${where}`,
            params
        );

        return ok({ items: rows, total, page, limit });
    } catch (err) {
        return handleError(err);
    }
}

export async function POST(request) {
    try {
        await requireAdmin();
        const body = await parseJson(request);
        const { affiliate_id, amount, currency = "USD", method, reference, notes } = body;

        if (!affiliate_id || !amount) return fail("affiliate_id and amount are required");

        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();

            const [result] = await conn.execute(
                `INSERT INTO affiliate_payouts (affiliate_id, amount, currency, method, reference, status, notes)
                 VALUES (?, ?, ?, ?, ?, 'pending', ?)`,
                [affiliate_id, amount, currency, method || null, reference || null, notes || null]
            );

            await conn.commit();
            return ok({ id: result.insertId }, 201);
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