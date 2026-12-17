import { NextResponse } from "next/server";

export async function GET() {
    const header = [
        "first_name",
        "last_name",
        "email",
        "phone",
        "company",
        "job_title",
        "source",
        "priority",
        "value",
        "notes",
        "assigned_to_email",
        "pipeline_name",
        "stage_key",
    ];

    const example = [
        "Jane,Doe,jane@acme.com,+1 555 0100,Acme Corp,Head of Sales,Referral,high,5000,\"Hot lead from conference\",,Sales,new",
        "John,Smith,john@globex.com,+1 555 0101,Globex,VP Ops,Website,medium,2500,,,,",
    ];

    const csv =
        header.join(",") + "\n" + example.join("\n") + "\n";

    return new NextResponse(csv, {
        headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition":
                'attachment; filename="leads-import-template.csv"',
        },
    });
}