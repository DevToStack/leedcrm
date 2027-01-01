// lib/use-admin-api.js
"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Fetches a GET endpoint under /api/admin/* and exposes
 * { data, loading, error, reload, setData }.
 *
 * - `url` can be null/empty to skip fetching (useful before an id is known).
 * - `auto` controls the initial fetch (default true).
 * - `deps` re-triggers the fetch when any value changes.
 */
export function useAdminApi(url, { auto = true, deps = [] } = {}) {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(auto && Boolean(url));
    const [error, setError] = useState(null);
    const abortRef = useRef(null);

    const reload = useCallback(
        async (overrideUrl) => {
            const target = overrideUrl ?? url;
            if (!target) return null;

            // Cancel any in-flight request
            if (abortRef.current) abortRef.current.abort();
            const controller = new AbortController();
            abortRef.current = controller;

            setLoading(true);
            setError(null);

            try {
                const res = await fetch(target, {
                    signal: controller.signal,
                    headers: { Accept: "application/json" },
                });

                // Try to parse JSON even on error responses
                let json = null;
                try {
                    json = await res.json();
                } catch {
                    /* non-JSON body */
                }

                if (!res.ok) {
                    const msg =
                        json?.error ||
                        `Request failed (${res.status} ${res.statusText})`;
                    const err = new Error(msg);
                    err.status = res.status;
                    throw err;
                }

                if (json && json.success === false) {
                    throw new Error(json.error || "Request failed");
                }

                const payload = json?.data ?? json ?? null;
                setData(payload);
                return payload;
            } catch (e) {
                if (e.name === "AbortError") return null;
                setError(e.message || "Something went wrong");
                return null;
            } finally {
                // Only clear loading if this controller is still the active one
                if (abortRef.current === controller) {
                    setLoading(false);
                }
            }
        },
        [url]
    );

    useEffect(() => {
        if (!auto || !url) return;
        reload();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [auto, url, ...deps]);

    // Abort on unmount
    useEffect(() => {
        return () => {
            if (abortRef.current) abortRef.current.abort();
        };
    }, []);

    return { data, loading, error, reload, setData };
}

/**
 * Mutating helper for POST/PATCH/PUT/DELETE.
 * Throws an Error with `.status` and `.payload` on failure.
 */
export async function adminMutate(url, method = "POST", body) {
    const res = await fetch(url, {
        method,
        headers: {
            Accept: "application/json",
            ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    let json = null;
    try {
        json = await res.json();
    } catch {
        /* non-JSON body */
    }

    if (!res.ok) {
        const err = new Error(
            json?.error || `Request failed (${res.status} ${res.statusText})`
        );
        err.status = res.status;
        err.payload = json;
        throw err;
    }

    if (json && json.success === false) {
        const err = new Error(json.error || "Request failed");
        err.payload = json;
        throw err;
    }

    return json?.data ?? json;
}

/**
 * Convenience wrappers
 */
export const adminPost = (url, body) => adminMutate(url, "POST", body);
export const adminPatch = (url, body) => adminMutate(url, "PATCH", body);
export const adminDelete = (url) => adminMutate(url, "DELETE");