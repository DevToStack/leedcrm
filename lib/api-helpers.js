// lib/api-helpers.js
import { NextResponse } from "next/server";

export function ok(data, status = 200) {
    return NextResponse.json({ success: true, data }, { status });
}

export function fail(message, status = 400) {
    return NextResponse.json({ success: false, error: message }, { status });
}

export function handleError(err) {
    console.error("[ADMIN API ERROR]", err);
    const status = err.status || 500;
    const message = err.status ? err.message : "Internal server error";
    return fail(message, status);
}

export async function parseJson(request) {
    try {
        return await request.json();
    } catch {
        return {};
    }
}