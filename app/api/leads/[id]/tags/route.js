import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

// GET — return tags attached to this lead
export async function GET(_, { params }) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const { id } = await params;
    const leadId = Number(id);

    const [rows] = await db.execute(
        `SELECT t.id, t.name, t.color
         FROM lead_tags lt
         JOIN tags t ON t.id = lt.tag_id
         WHERE lt.lead_id = ?
           AND t.tenant_id = ?`,
        [leadId, user.tenant_id]
    );

    return NextResponse.json({ success: true, tags: rows });
}

// POST — attach a tag { tag_id }
export async function POST(request, { params }) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const { id } = await params;
    const leadId = Number(id);
    const { tag_id } = await request.json();
    const tagId = Number(tag_id);

    // Verify both belong to this tenant
    const [lead] = await db.execute(
        "SELECT id FROM leads WHERE id = ? AND tenant_id = ? LIMIT 1",
        [leadId, user.tenant_id]
    );
    if (!lead[0]) return NextResponse.json({ success: false, message: "Lead not found" }, { status: 404 });

    const [tag] = await db.execute(
        "SELECT id FROM tags WHERE id = ? AND tenant_id = ? LIMIT 1",
        [tagId, user.tenant_id]
    );
    if (!tag[0]) return NextResponse.json({ success: false, message: "Tag not found" }, { status: 404 });

    // INSERT IGNORE — safe if already attached (composite PK prevents dupes)
    await db.execute(
        "INSERT IGNORE INTO lead_tags (lead_id, tag_id) VALUES (?, ?)",
        [leadId, tagId]
    );

    return NextResponse.json({ success: true }, { status: 201 });
}

// DELETE — detach a tag { tag_id } via query param
export async function DELETE(request, { params }) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const { id } = await params;
    const leadId = Number(id);

    const { searchParams } = new URL(request.url);
    const tagId = Number(searchParams.get("tag_id"));

    await db.execute(
        "DELETE FROM lead_tags WHERE lead_id = ? AND tag_id = ?",
        [leadId, tagId]
    );

    return NextResponse.json({ success: true });
}