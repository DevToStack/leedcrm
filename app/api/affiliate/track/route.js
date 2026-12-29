// app/api/affiliate/track/route.js
import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import db from "@/lib/db";
import { getAffiliateByCode } from "@/lib/affiliate";

function hashIp(ip) {
    if (!ip) return null;
    return createHash("sha256")
        .update(ip + (process.env.IP_HASH_SALT || "salt"))
        .digest("hex");
}

export async function GET(request) {
    const { searchParams } = new URL(request.url);
    const code = (searchParams.get("ref") || "").trim().toUpperCase();
    const rawRedirect = searchParams.get("redirect") || "/register";

    // Same-origin relative redirect only (prevents open redirect)
    const redirect =
        rawRedirect.startsWith("/") && !rawRedirect.startsWith("//")
            ? rawRedirect
            : "/register";

    const res = NextResponse.redirect(new URL(redirect, request.url));
    res.headers.set("Cache-Control", "no-store, max-age=0");

    if (code) {
        try {
            const affiliate = await getAffiliateByCode(db, code);

            if (affiliate) {
                // 1) Attribution cookie (30 days)
                res.cookies.set("ref", code, {
                    maxAge: 60 * 60 * 24 * 30,
                    httpOnly: true,
                    secure: process.env.NODE_ENV === "production",
                    sameSite: "lax",
                    path: "/",
                });

                // 2) Log the click (best effort — never break the redirect)
                try {
                    const ip =
                        request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
                        request.headers.get("x-real-ip") ||
                        null;

                    await db.execute(
                        `INSERT INTO affiliate_clicks
                            (affiliate_id, referral_code, ip_hash,
                             user_agent, referer, landing_path)
                         VALUES (?, ?, ?, ?, ?, ?)`,
                        [
                            affiliate.id,
                            code,
                            hashIp(ip),
                            (request.headers.get("user-agent") || "").slice(0, 512) || null,
                            (request.headers.get("referer") || "").slice(0, 512) || null,
                            redirect.slice(0, 512),
                        ]
                    );
                } catch (e) {
                    console.error("[affiliate/track] click log failed:", e);
                }
            }
        } catch (e) {
            console.error("[affiliate/track] lookup failed:", e);
        }
    }

    return res;
}