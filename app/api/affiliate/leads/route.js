// app/api/affiliate/leads/route.js
import { assertAffiliateCannotCreateLeads } from "@/lib/affiliate";

export async function POST() {
    assertAffiliateCannotCreateLeads(); // throws 403
}

export async function GET(request) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const [aff] = await db.execute(
        `SELECT a.id, ap.id AS pipeline_id
         FROM affiliates a
         JOIN affiliate_pipelines ap ON ap.affiliate_id = a.id
         WHERE a.user_id = ? AND a.status = 'active' LIMIT 1`,
        [user.id]
    );
    if (!aff[0]) return NextResponse.json({ success: false }, { status: 403 });

    const [leads] = await db.execute(
        `SELECT * FROM affiliate_leads
         WHERE affiliate_id = ?
         ORDER BY created_at DESC`,
        [aff[0].id]
    );
    return NextResponse.json({ success: true, leads, pipelineId: aff[0].pipeline_id });
}