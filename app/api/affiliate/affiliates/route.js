import { NextResponse } from "next/server";
import db from "@/lib/db";
import { requireUser, isOwner } from "@/lib/session";

export async function GET(req) {
    let user;
    try {
        user = await requireUser();
    } catch (e) {
        return NextResponse.json({ error: e.message }, { status: e.status || 401 });
    }
    if (!isOwner(user)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const withUnpaid = searchParams.get("with_unpaid") === "1";

    const [rows] = await db.execute(
        `SELECT a.id, a.referral_code, u.name, u.email,
                (SELECT COALESCE(SUM(c.commission_amount), 0)
                 FROM affiliate_commissions c
                 WHERE c.affiliate_id = a.id
                   AND c.status = 'approved'
                   AND c.payout_id IS NULL) AS unpaid
         FROM affiliates a
         LEFT JOIN users u ON u.id = a.user_id
         WHERE a.tenant_id = ?
           AND a.status = 'active'
         ORDER BY u.name ASC`,
        [user.tenant_id]
    );

    const data = withUnpaid
        ? rows.filter((r) => Number(r.unpaid) > 0)
        : rows;

    return NextResponse.json({ data });
}