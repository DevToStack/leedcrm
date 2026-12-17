"use client";

import { useState, useRef, useEffect, useLayoutEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowUpRight, MoreVertical, Pencil, Trash2 } from "lucide-react";
import ConfirmDialog from "@/components/ConfirmDialog";
import { useToast } from "@/components/Toast";

const MENU_WIDTH = 160; // matches w-40
const MENU_OFFSET = 4;
const VIEWPORT_PADDING = 8;

export default function LeadRowActions({ lead }) {
    const router = useRouter();
    const toast = useToast();
    const [menuOpen, setMenuOpen] = useState(false);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [coords, setCoords] = useState({ top: 0, left: 0, placement: "bottom" });

    const triggerRef = useRef(null);
    const menuRef = useRef(null);

    const name = `${lead.first_name ?? ""} ${lead.last_name ?? ""}`.trim();

    // Position the menu relative to the trigger, flipping up if needed.
    const positionMenu = useCallback(() => {
        const trigger = triggerRef.current;
        const menu = menuRef.current;
        if (!trigger) return;

        const rect = trigger.getBoundingClientRect();
        const menuHeight = menu?.offsetHeight || 88; // fallback: 2 items

        const spaceBelow = window.innerHeight - rect.bottom;
        const spaceAbove = rect.top;

        let placement = "bottom";
        let top = rect.bottom + MENU_OFFSET;
        if (spaceBelow < menuHeight + VIEWPORT_PADDING && spaceAbove > spaceBelow) {
            placement = "top";
            top = rect.top - menuHeight - MENU_OFFSET;
        }

        // Right-align to the trigger, clamp inside viewport.
        let left = rect.right - MENU_WIDTH;
        left = Math.max(
            VIEWPORT_PADDING,
            Math.min(left, window.innerWidth - MENU_WIDTH - VIEWPORT_PADDING)
        );

        setCoords({ top, left, placement });
    }, []);

    // Recompute position when opening, on scroll, and on resize.
    useLayoutEffect(() => {
        if (!menuOpen) return;
        positionMenu();
    }, [menuOpen, positionMenu]);

    useEffect(() => {
        if (!menuOpen) return;

        const onScroll = () => positionMenu();
        const onResize = () => positionMenu();
        const onKey = (e) => {
            if (e.key === "Escape") setMenuOpen(false);
        };
        const onPointerDown = (e) => {
            if (
                menuRef.current?.contains(e.target) ||
                triggerRef.current?.contains(e.target)
            ) {
                return;
            }
            setMenuOpen(false);
        };

        // capture: true so we catch scrolls on the table wrapper too
        window.addEventListener("scroll", onScroll, true);
        window.addEventListener("resize", onResize);
        document.addEventListener("keydown", onKey);
        document.addEventListener("pointerdown", onPointerDown, true);

        return () => {
            window.removeEventListener("scroll", onScroll, true);
            window.removeEventListener("resize", onResize);
            document.removeEventListener("keydown", onKey);
            document.removeEventListener("pointerdown", onPointerDown, true);
        };
    }, [menuOpen, positionMenu]);

    async function handleDelete() {
        setDeleting(true);
        try {
            const res = await fetch(`/api/leads/${lead.id}`, {
                method: "DELETE",
            });
            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                throw new Error(data.message || "Failed to delete lead");
            }
            toast.success(`“${name || "Lead"}” deleted`);
            setConfirmOpen(false);
            router.refresh();
        } catch (err) {
            toast.error(err.message || "Something went wrong");
        } finally {
            setDeleting(false);
        }
    }

    return (
        <>
            <div className="flex items-center justify-end gap-1">
                <Link
                    href={`/dashboard/leads/${lead.id}`}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 opacity-0 transition-all hover:bg-slate-100 hover:text-slate-700 group-hover:opacity-100 focus-visible:opacity-100"
                    aria-label="Open lead"
                >
                    <ArrowUpRight className="h-4 w-4" />
                </Link>

                <div className="relative">
                    <button
                        ref={triggerRef}
                        onClick={() => setMenuOpen((v) => !v)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 opacity-0 transition-all hover:bg-slate-100 hover:text-slate-700 group-hover:opacity-100 focus-visible:opacity-100"
                        aria-label="More actions"
                        aria-haspopup="menu"
                        aria-expanded={menuOpen}
                    >
                        <MoreVertical className="h-4 w-4" />
                    </button>
                </div>
            </div>

            {/* Portal the menu so it escapes the table's overflow + stacking context */}
            {menuOpen &&
                typeof document !== "undefined" &&
                createPortal(
                    <div
                        ref={menuRef}
                        role="menu"
                        style={{
                            position: "fixed",
                            top: coords.top,
                            left: coords.left,
                            width: MENU_WIDTH,
                        }}
                        className="z-[100] overflow-hidden rounded-xl border border-slate-200/70 bg-white p-1 shadow-xl shadow-slate-900/10 ring-1 ring-slate-900/5 animate-[menu-in_0.12s_ease-out]"
                    >
                        <Link
                            href={`/dashboard/leads/${lead.id}/edit`}
                            onClick={() => setMenuOpen(false)}
                            className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
                        >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                        </Link>
                        <button
                            onClick={() => {
                                setMenuOpen(false);
                                setConfirmOpen(true);
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50"
                        >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                        </button>
                        <style jsx global>{`
                            @keyframes menu-in {
                                from {
                                    opacity: 0;
                                    transform: scale(0.96);
                                }
                                to {
                                    opacity: 1;
                                    transform: scale(1);
                                }
                            }
                        `}</style>
                    </div>,
                    document.body
                )}

            <ConfirmDialog
                open={confirmOpen}
                tone="danger"
                title={`Delete ${name || "this lead"}?`}
                description="This will permanently remove the lead and its activity history. This action cannot be undone."
                confirmLabel={deleting ? "Deleting…" : "Delete lead"}
                loading={deleting}
                onConfirm={handleDelete}
                onCancel={() => setConfirmOpen(false)}
            />
        </>
    );
}