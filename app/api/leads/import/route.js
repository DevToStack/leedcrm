import { NextResponse } from "next/server";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { reserveLeads, releaseLeads, getLeadUsage } from "@/lib/plans";

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_ROWS = 2000;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PRIORITIES = ["low", "medium", "high"];

const EXPECTED_COLUMNS = [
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
    "assigned_to_email", // optional — resolved to a user id in the tenant
    "stage_key",         // optional — must exist in the chosen pipeline
    "pipeline_name",     // optional — resolved to a pipeline id in the tenant
];

/* ──────────────────────────────────────────────────────────────
   Parse the uploaded file into an array of { [column]: value }
   ────────────────────────────────────────────────────────────── */
function parseFile(file) {
    const name = (file.name || "").toLowerCase();
    const isCsv = name.endsWith(".csv") || file.type === "text/csv";
    const isXlsx =
        name.endsWith(".xlsx") ||
        name.endsWith(".xls") ||
        file.type ===
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
        file.type === "application/vnd.ms-excel";

    if (!isCsv && !isXlsx) {
        throw new Error("Unsupported file type. Upload a .csv, .xlsx, or .xls file.");
    }

    return file.arrayBuffer().then((buf) => {
        if (isCsv) {
            const text = new TextDecoder("utf-8").decode(buf);
            const { data, errors } = Papa.parse(text, {
                header: true,
                skipEmptyLines: "greedy",
                transformHeader: (h) => h.trim().toLowerCase().replace(/\s+/g, "_"),
            });
            if (errors?.length) {
                const first = errors[0];
                throw new Error(
                    `CSV parse error on row ${first.row + 1}: ${first.message}`
                );
            }
            return data;
        }
        // xlsx
        const wb = XLSX.read(buf, { type: "array" });
        const sheetName = wb.SheetNames[0];
        const sheet = wb.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
        return rows.map((r) => {
            const out = {};
            for (const [k, v] of Object.entries(r)) {
                out[String(k).trim().toLowerCase().replace(/\s+/g, "_")] =
                    typeof v === "string" ? v.trim() : v;
            }
            return out;
        });
    });
}

/* ──────────────────────────────────────────────────────────────
   POST handler
   ────────────────────────────────────────────────────────────── */
export async function POST(request) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const dryRun = searchParams.get("dryRun") === "1";

    let form;
    try {
        form = await request.formData();
    } catch {
        return NextResponse.json(
            { success: false, message: "Invalid form data" },
            { status: 400 }
        );
    }

    const file = form.get("file");
    if (!file || typeof file === "string") {
        return NextResponse.json(
            { success: false, message: "No file uploaded. Use the 'file' field." },
            { status: 400 }
        );
    }
    if (file.size > MAX_FILE_BYTES) {
        return NextResponse.json(
            { success: false, message: `File is too large (max ${MAX_FILE_BYTES / 1024 / 1024} MB).` },
            { status: 413 }
        );
    }

    // Optional default pipeline from the form
    const defaultPipelineId = Number(form.get("pipeline_id")) || null;

    let rows;
    try {
        rows = await parseFile(file);
    } catch (e) {
        return NextResponse.json(
            { success: false, message: e.message || "Failed to parse file" },
            { status: 400 }
        );
    }

    if (!Array.isArray(rows) || rows.length === 0) {
        return NextResponse.json(
            { success: false, message: "The file has no data rows." },
            { status: 400 }
        );
    }
    if (rows.length > MAX_ROWS) {
        return NextResponse.json(
            {
                success: false,
                message: `Too many rows (${rows.length}). The limit is ${MAX_ROWS} per import.`,
            },
            { status: 413 }
        );
    }

    // ── Tenant context: pipelines, stages, users ──
    const [pipelineRows] = await db.execute(
        "SELECT id, name FROM pipelines WHERE tenant_id = ?",
        [user.tenant_id]
    );
    const pipelinesById = new Map(pipelineRows.map((p) => [Number(p.id), p]));
    const pipelinesByName = new Map(
        pipelineRows.map((p) => [p.name.toLowerCase(), p])
    );

    const [stageRows] = await db.execute(
        `SELECT pipeline_id, status_key
         FROM pipeline_stages
         WHERE pipeline_id IN (
           SELECT id FROM pipelines WHERE tenant_id = ?
         )`,
        [user.tenant_id]
    );
    // set of "pipelineId:status_key" for quick lookup
    const stageSet = new Set(
        stageRows.map((s) => `${Number(s.pipeline_id)}:${s.status_key}`)
    );

    const [userRows] = await db.execute(
        "SELECT id, email, name FROM users WHERE tenant_id = ?",
        [user.tenant_id]
    );
    const usersByEmail = new Map(
        userRows
            .filter((u) => u.email)
            .map((u) => [String(u.email).toLowerCase(), u])
    );

    // ── Row-by-row validation ──
    const results = rows.map((raw, idx) => {
        const rowNumber = idx + 2; // 1-based, header is row 1
        const errors = [];
        const warnings = [];

        // normalize
        const get = (k) => {
            const v = raw[k];
            return typeof v === "string" ? v.trim() : v;
        };

        const first_name = get("first_name") || "";
        const last_name = get("last_name") || "";
        const email = get("email") || "";
        const phone = get("phone") || "";
        const company = get("company") || "";
        const job_title = get("job_title") || "";
        const source = get("source") || "";
        const notes = get("notes") || "";
        const priorityRaw = String(get("priority") || "medium").toLowerCase();
        const valueRaw = get("value");
        const assignedEmailRaw = String(get("assigned_to_email") || "").toLowerCase();
        const stageKeyRaw = String(get("stage_key") || "").toLowerCase();
        const pipelineNameRaw = String(get("pipeline_name") || "").toLowerCase();

        // Required: at least a name or email
        if (!first_name && !last_name && !email) {
            errors.push("At least a first name, last name, or email is required.");
        }

        // Email format
        if (email && !EMAIL_RE.test(email)) {
            errors.push(`Invalid email "${email}".`);
        }

        // Priority
        const priority = PRIORITIES.includes(priorityRaw) ? priorityRaw : "medium";
        if (get("priority") && !PRIORITIES.includes(priorityRaw)) {
            warnings.push(`Unknown priority "${get("priority")}" — defaulted to medium.`);
        }

        // Value
        let value = 0;
        if (valueRaw !== "" && valueRaw != null) {
            const n = Number(String(valueRaw).replace(/[₹,$,\s]/g, ""));
            if (!Number.isFinite(n) || n < 0) {
                warnings.push(`Value "${valueRaw}" is not a valid number — defaulted to 0.`);
            } else {
                value = n;
            }
        }

        // Pipeline resolution
        let pipeline = null;
        if (pipelineNameRaw) {
            pipeline = pipelinesByName.get(pipelineNameRaw) || null;
            if (!pipeline) {
                errors.push(`Unknown pipeline "${get("pipeline_name")}".`);
            }
        } else if (defaultPipelineId) {
            pipeline = pipelinesById.get(defaultPipelineId) || null;
            if (!pipeline) {
                errors.push("Selected default pipeline does not exist.");
            }
        } else {
            errors.push("No pipeline specified and no default pipeline selected.");
        }

        // Stage resolution
        let stage_key = stageKeyRaw || "new";
        if (pipeline) {
            if (!stageSet.has(`${Number(pipeline.id)}:${stage_key}`)) {
                errors.push(
                    `Stage "${stage_key}" does not exist in pipeline "${pipeline.name}".`
                );
            }
        }

        // Assignee
        let assigned_to = null;
        if (assignedEmailRaw) {
            const u = usersByEmail.get(assignedEmailRaw);
            if (!u) {
                warnings.push(
                    `No user with email "${assignedEmailRaw}" — left unassigned.`
                );
            } else {
                assigned_to = u.id;
            }
        }

        return {
            rowNumber,
            ok: errors.length === 0,
            errors,
            warnings,
            data: {
                first_name: first_name || null,
                last_name: last_name || null,
                email: email || null,
                phone: phone || null,
                company: company || null,
                job_title: job_title || null,
                source: source || null,
                priority,
                value,
                notes: notes || null,
                assigned_to,
                pipeline_id: pipeline?.id ?? null,
                pipeline_name: pipeline?.name ?? null,
                stage_key,
            },
        };
    });

    const validRows = results.filter((r) => r.ok);
    const invalidRows = results.filter((r) => !r.ok);

    // If dry run, stop here and return the validation report
    if (dryRun) {
        const usage = await getLeadUsage(user.tenant_id);
        return NextResponse.json({
            success: true,
            dryRun: true,
            usage,
            willExceed: usage ? validRows.length > usage.remaining : false,
            summary: {
                total: results.length,
                valid: validRows.length,
                invalid: invalidRows.length,
                warnings: results.reduce((n, r) => n + r.warnings.length, 0),
            },
            rows: results,
        });
    }

    if (validRows.length === 0) {
        return NextResponse.json(
            {
                success: false,
                message: "No valid rows to import.",
                summary: {
                    total: results.length,
                    valid: 0,
                    invalid: invalidRows.length,
                    warnings: results.reduce((n, r) => n + r.warnings.length, 0),
                },
                rows: results,
            },
            { status: 400 }
        );
    }



    // ── Reserve + insert in a single transaction ──
    const conn = await db.getConnection();
    let reserved;
    try {
        await conn.beginTransaction();

        reserved = await reserveLeads(conn, user.tenant_id, validRows.length);
        if (!reserved.ok) {
            await conn.rollback();
            if (reserved.code === "LEAD_LIMIT") {
                const remaining = Math.max(0, reserved.limit - reserved.current);
                return NextResponse.json(
                    {
                        success: false,
                        code: "LEAD_LIMIT",
                        message: `Your ${reserved.plan} plan allows ${reserved.limit.toLocaleString()} leads per month. You have ${reserved.current.toLocaleString()} used this cycle (${remaining} remaining). You're importing ${validRows.length}. Reduce the import or wait for your cycle to reset.`,
                        plan: reserved.plan,
                        limit: reserved.limit,
                        current: reserved.current,
                        remaining,
                        requested: validRows.length,
                        summary: {
                            total: results.length,
                            valid: validRows.length,
                            invalid: invalidRows.length,
                            warnings: results.reduce((n, r) => n + r.warnings.length, 0),
                        },
                        rows: results,
                    },
                    { status: 403 }
                );
            }
            return NextResponse.json(
                { success: false, message: "No active subscription." },
                { status: 403 }
            );
        }

        const inserted = [];
        const failed = [];

        for (const r of validRows) {
            const d = r.data;
            try {
                const [res] = await conn.execute(
                    `INSERT INTO leads
                        (tenant_id, pipeline_id, stage_key, status, assigned_to, created_by,
                         first_name, last_name, email, phone, company, job_title,
                         source, priority, value, notes, cycle_started_at)
                     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
                    [
                        user.tenant_id,
                        d.pipeline_id,
                        d.stage_key,
                        d.stage_key,
                        d.assigned_to,
                        user.id,
                        d.first_name,
                        d.last_name,
                        d.email,
                        d.phone,
                        d.company,
                        d.job_title,
                        d.source,
                        d.priority,
                        d.value,
                        d.notes,
                        reserved.cycleStartedAt,
                    ]
                );
                inserted.push({ rowNumber: r.rowNumber, id: res.insertId });
            } catch (e) {
                failed.push({
                    rowNumber: r.rowNumber,
                    errors: [e.message || "Insert failed"],
                });
            }
        }

        // Refund slots for rows that failed to insert
        if (failed.length > 0) {
            await releaseLeads(conn, user.tenant_id, failed.length);
        }

        await conn.commit();

        return NextResponse.json({
            success: true,
            summary: {
                total: results.length,
                valid: validRows.length,
                invalid: invalidRows.length,
                inserted: inserted.length,
                failed: failed.length,
                warnings: results.reduce((n, r) => n + r.warnings.length, 0),
            },
            inserted,
            failed,
            rows: results,
        });
    } catch (e) {
        await conn.rollback();
        return NextResponse.json(
            { success: false, message: e.message || "Transaction failed" },
            { status: 500 }
        );
    } finally {
        conn.release();
    }
}