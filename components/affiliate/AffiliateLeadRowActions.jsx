"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { MoreHorizontal, Mail, Copy, ExternalLink } from "lucide-react";

export default function AffiliateLeadRowActions({ lead }) {
    const [open, setOpen] = useState(false);
    const [copied, setCopied] = useState(false);
    const [pos, setPos] = useState({ top: 0, left: 0 });
    const btnRef = useRef(null);
    const menuRef = useRef(null);

    // Compute fixed coordinates when opening
    useLayoutEffect(() => {
        if (!open || !btnRef.current) return;
        const rect = btnRef.current.getBoundingClientRect();
        const MENU_W = 192; // w-48
        const MENU_H = 140; // approx — 3 items
        const margin = 8;

        // Default: below-right of the button
        let top = rect.bottom + margin;
        let left = rect.right - MENU_W;

        // Flip up if not enough space below
        if (top + MENU_H > window.innerHeight - margin) {
            top = rect.top - MENU_H - margin;
        }
        // Keep inside viewport horizontally
        if (left < margin) left = margin;
        if (left + MENU_W > window.innerWidth - margin) {
            left = window.innerWidth - MENU_W - margin;
        }
        setPos({ top, left });
    }, [open]);

    // Close on outside click / Esc / scroll
    useEffect(() => {
        if (!open) return;
        const onDown = (e) => {
            if (
                btnRef.current?.contains(e.target) ||
                menuRef.current?.contains(e.target)
            ) {
                return;
            }
            setOpen(false);
        };
        const onKey = (e) => e.key === "Escape" && setOpen(false);
        const onScroll = () => setOpen(false);

        window.addEventListener("mousedown", onDown);
        window.addEventListener("keydown", onKey);
        window.addEventListener("scroll", onScroll, true); // capture — catches inner scrollers
        return () => {
            window.removeEventListener("mousedown", onDown);
            window.removeEventListener("keydown", onKey);
            window.removeEventListener("scroll", onScroll, true);
        };
    }, [open]);

    const copyEmail = async () => {
        try {
            await navigator.clipboard.writeText(lead.email || "");
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
            setOpen(false);
        } catch {
            /* ignore */
        }
    };

    const menu = open
        ? createPortal(
            <div
                ref={menuRef}
                role="menu"
                style={{ position: "fixed", top: pos.top, left: pos.left }}
                className="z-[1000] w-48 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl ring-1 ring-black/5"
            >
                {lead.email && (
                    <a
                        href={`mailto:${lead.email}`}
                        className="flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                        onClick={() => setOpen(false)}
                    >
                        <Mail className="h-4 w-4 text-slate-400" />
                        Email
                    </a>
                )}
                {lead.email && (
                    <button
                        type="button"
                        onClick={copyEmail}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                    >
                        <Copy className="h-4 w-4 text-slate-400" />
                        {copied ? "Copied!" : "Copy email"}
                    </button>
                )}
                <Link
                    href={`/dashboard/affiliate/leads/${lead.id}`}
                    className="flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                    onClick={() => setOpen(false)}
                >
                    <ExternalLink className="h-4 w-4 text-slate-400" />
                    View details
                </Link>
            </div>,
            document.body
        )
        : null;

    return (
        <>
            <button
                ref={btnRef}
                type="button"
                onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    setOpen((v) => !v);
                }}
                aria-label="Row actions"
                aria-haspopup="menu"
                aria-expanded={open}
                className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
            >
                <MoreHorizontal className="h-4 w-4" />
            </button>
            {menu}
        </>
    );
}