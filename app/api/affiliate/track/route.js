// app/api/affiliate/track/route.js
import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getAffiliateByCode } from "@/lib/affiliate";

export async function GET(request) {
    const { searchParams } = new URL(request.url);
    const code = (searchParams.get("ref") || "").trim().toUpperCase();
    const redirect = searchParams.get("redirect") || "/register";

    const res = NextResponse.redirect(new URL(redirect, request.url));

    if (code) {
        const affiliate = await getAffiliateByCode(db, code);
        if (affiliate) {
            res.cookies.set("ref", code, {
                maxAge: 60 * 60 * 24 * 30,
                httpOnly: true,
                sameSite: "lax",
                path: "/",
            });
        }
    }
    return res;
}