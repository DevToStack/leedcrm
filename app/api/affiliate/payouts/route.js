import { NextResponse } from "next/server";
import db from "@/lib/db";
import { requireUser, isOwner, isAffiliate } from "@/lib/session";
import { getAffiliateByUser } from "@/lib/affiliate";

export async function GET(req) {
    let user;
    try {
        user = await requireUser();
    } catch (e) {
        return NextResponse.json({ error: e.message }, { status: e.status || 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const affiliateIdParam = searchParams.get("affiliate_id");
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.min(100, Number(searchParams.get("limit") || 20));
    const offset = (page - 1) * limit;

    const where = [];
    const params = [];

    if (isAffiliate(user)) {
        const aff = await getAffiliateByUser(db, user.id);
        if (!aff) {
            return NextResponse.json({ error: "Not an affiliate" }, { status: 403 });
        }
        where.push("p.affiliate_id = ?");
        params.push(aff.id);
    } else if (isOwner(user)) {
        where.push("a.tenant_id = ?");
        params.push(user.tenant_id);

        if (affiliateIdParam) {
            where.push("p.affiliate_id = ?");
            params.push(Number(affiliateIdParam));
        }
    } else {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (status) {
        where.push("p.status = ?");
        params.push(status);
    }

    const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";

    const [rows] = await db.execute(
        `SELECT p.id, p.affiliate_id, p.amount, p.currency, p.method,
                p.reference, p.status, p.paid_at, p.notes,
                p.created_at, p.updated_at,
                a.referral_code,
                u.email AS affiliate_email, u.name AS affiliate_name,
                (SELECT COUNT(*) FROM affiliate_commissions c
                 WHERE c.payout_id = p.id) AS commission_count
         FROM affiliate_payouts p
         JOIN affiliates a ON a.id = p.affiliate_id
         LEFT JOIN users u ON u.id = a.user_id
         ${whereSql}
         ORDER BY p.created_at DESC
         LIMIT ? OFFSET ?`,
        [...params, limit, offset]
    );

    const [[countRow]] = await db.execute(
        `SELECT COUNT(*) AS total
         FROM affiliate_payouts p
         JOIN affiliates a ON a.id = p.affiliate_id
         ${whereSql}`,
        params
    );

    return NextResponse.json({
        data: rows,
        pagination: { page, limit, total: Number(countRow.total) },
    });
}

export async function POST(req) {
    let user;
    try {
        user = await requireUser();
    } catch (e) {
        return NextResponse.json({ error: e.message }, { status: e.status || 401 });
    }
    if (!isOwner(user)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const affiliateId = Number(body.affiliate_id);
    if (!affiliateId) {
        return NextResponse.json({ error: "affiliate_id required" }, { status: 400 });
    }

    const conn = await db.getConnection();

    try {
        await conn.beginTransaction();

        // tenant guard: affiliate must belong to the owner's tenant
        const [[aff]] = await conn.execute(
            `SELECT id, tenant_id FROM affiliates WHERE id = ? FOR UPDATE`,
            [affiliateId]
        );
        if (!aff || Number(aff.tenant_id) !== Number(user.tenant_id)) {
            await conn.rollback();
            return NextResponse.json({ error: "Affiliate not in your tenant" }, { status: 403 });
        }

        let commissionRows;
        if (Array.isArray(body.commission_ids) && body.commission_ids.length) {
            const placeholders = body.commission_ids.map(() => "?").join(",");
            const [r] = await conn.execute(
                `SELECT id, commission_amount FROM affiliate_commissions
                 WHERE id IN (${placeholders})
                   AND affiliate_id = ?
                   AND status = 'approved'
                   AND payout_id IS NULL
                 FOR UPDATE`,
                [...body.commission_ids, affiliateId]
            );
            commissionRows = r;
        } else {
            const [r] = await conn.execute(
                `SELECT id, commission_amount FROM affiliate_commissions
                 WHERE affiliate_id = ?
                   AND status = 'approved'
                   AND payout_id IS NULL
                 FOR UPDATE`,
                [affiliateId]
            );
            commissionRows = r;
        }

        if (!commissionRows.length) {
            await conn.rollback();
            return NextResponse.json(
                { error: "No approved, unpaid commissions found" },
                { status: 400 }
            );
        }

        const total = commissionRows.reduce(
            (s, r) => s + Number(r.commission_amount),
            0
        );

        const [ins] = await conn.execute(
            `INSERT INTO affiliate_payouts
                (affiliate_id, amount, currency, method, reference, status, notes)
             VALUES (?, ?, 'USD', ?, ?, 'pending', ?)`,
            [
                affiliateId,
                total,
                body.method || null,
                body.reference || null,
                body.notes || null,
            ]
        );
        const payoutId = ins.insertId;

        const ids = commissionRows.map((r) => r.id);
        const placeholders = ids.map(() => "?").join(",");
        await conn.execute(
            `UPDATE affiliate_commissions
             SET payout_id = ?, status = 'paid', paid_at = NOW(), updated_at = NOW()
             WHERE id IN (${placeholders})`,
            [payoutId, ...ids]
        );

        await conn.execute(
            `UPDATE affiliates
             SET total_paid = total_paid + ?, updated_at = NOW()
             WHERE id = ?`,
            [total, affiliateId]
        );

        await conn.commit();
        return NextResponse.json({
            ok: true,
            payout_id: payoutId,
            amount: total,
            commission_ids: ids,
        });
    } catch (e) {
        await conn.rollback();
        console.error(e);
        return NextResponse.json({ error: "Payout creation failed" }, { status: 500 });
    } finally {
        conn.release();
    }
}