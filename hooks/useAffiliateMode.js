// hooks/useAffiliateMode.js
"use client";

import { useCallback, useEffect, useState } from "react";

const KEY_PREFIX = "affiliateMode:";
const EVENT = "affiliate-mode-change";

function storageKey(userId) {
    return userId ? `${KEY_PREFIX}${userId}` : null;
}

function read(userId) {
    const key = storageKey(userId);
    if (!key || typeof window === "undefined") return false;
    try {
        return window.localStorage.getItem(key) === "1";
    } catch {
        return false;
    }
}

function write(userId, value) {
    const key = storageKey(userId);
    if (!key || typeof window === "undefined") return;
    try {
        if (value) window.localStorage.setItem(key, "1");
        else window.localStorage.removeItem(key);
        // Notify other hook instances in this tab
        window.dispatchEvent(new CustomEvent(EVENT, { detail: { userId, value } }));
    } catch {
        /* ignore quota / privacy mode */
    }
}

/**
 * Clear a specific user's affiliate mode flag.
 */
export function clearAffiliateMode(userId) {
    const key = storageKey(userId);
    if (!key || typeof window === "undefined") return;
    try {
        window.localStorage.removeItem(key);
        window.dispatchEvent(
            new CustomEvent(EVENT, { detail: { userId, value: false } })
        );
    } catch {
        /* ignore */
    }
}

/**
 * Remove every `affiliateMode:*` key from localStorage.
 * Call this on logout so the next user (and the same user after re-login)
 * starts with affiliate mode off.
 */
export function clearAllAffiliateModes() {
    if (typeof window === "undefined") return;
    try {
        const keys = [];
        for (let i = 0; i < window.localStorage.length; i++) {
            const k = window.localStorage.key(i);
            if (k && k.startsWith(KEY_PREFIX)) keys.push(k);
        }
        keys.forEach((k) => window.localStorage.removeItem(k));

        // Broadcast a "cleared" event so every mounted hook resets,
        // regardless of which userId it was watching.
        window.dispatchEvent(
            new CustomEvent(EVENT, {
                detail: { userId: null, value: false, cleared: true },
            })
        );
    } catch {
        /* ignore quota / privacy mode */
    }
}

/**
 * Persistent per-user affiliate mode flag.
 * @param {string|number|null|undefined} userId
 * @returns {{
 *   enabled: boolean,
 *   ready: boolean,
 *   setEnabled: (v: boolean) => void,
 *   toggle: () => void
 * }}
 */
export function useAffiliateMode(userId) {
    const [enabled, setEnabledState] = useState(false);
    const [ready, setReady] = useState(false);

    // Hydrate from localStorage after mount (avoids SSR mismatch)
    useEffect(() => {
        if (!userId) {
            setEnabledState(false);
            setReady(true);
            return;
        }
        setEnabledState(read(userId));
        setReady(true);

        const onLocal = (e) => {
            // A global clear (logout) resets every hook instance
            if (e?.detail?.cleared) {
                setEnabledState(false);
                return;
            }
            if (e?.detail?.userId === userId) {
                setEnabledState(Boolean(e.detail.value));
            }
        };
        // Cross-tab sync
        const onStorage = (e) => {
            if (e.key === storageKey(userId)) {
                setEnabledState(e.newValue === "1");
            }
        };
        window.addEventListener(EVENT, onLocal);
        window.addEventListener("storage", onStorage);
        return () => {
            window.removeEventListener(EVENT, onLocal);
            window.removeEventListener("storage", onStorage);
        };
    }, [userId]);

    const setEnabled = useCallback(
        (value) => {
            if (!userId) return;
            setEnabledState(Boolean(value));
            write(userId, Boolean(value));
        },
        [userId]
    );

    const toggle = useCallback(() => {
        setEnabled(!enabled);
    }, [enabled, setEnabled]);

    return { enabled, ready, setEnabled, toggle };
}