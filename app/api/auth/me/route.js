// app/api/auth/me/route.js
import { getCurrentUser } from "@/lib/auth";
import { ok, fail } from "@/lib/api-helpers";

export async function GET() {
    const user = await getCurrentUser();
    if (!user) return fail("Unauthorized", 401);
    return ok(user);
}