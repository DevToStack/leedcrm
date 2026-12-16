"use client";

import { useState } from "react";
import { GripVertical, TrendingUp } from "lucide-react";

const INITIAL_STAGES = [
    { key: "new", label: "New", color: "#0ea5e9" },
    { key: "qualified", label: "Qualified", color: "#8b5cf6" },
    { key: "proposal", label: "Proposal", color: "#f97316" },
    { key: "won", label: "Won", color: "#10b981" },
];

const INITIAL_LEADS = [
    { id: 1, name: "Jane Doe", company: "Acme Corp", value: 4200, stage: "new" },
    { id: 2, name: "Sam Patel", company: "Globex", value: 8900, stage: "new" },
    { id: 3, name: "Maria Chen", company: "Northwind", value: 12000, stage: "qualified" },
    { id: 4, name: "Alex Kim", company: "Initech", value: 6500, stage: "proposal" },
    { id: 5, name: "Priya Shah", company: "Umbrella", value: 15000, stage: "won" },
    { id: 6, name: "Tom Reid", company: "Reid Co", value: 3200, stage: "new" },
    { id: 7, name: "Nina Roy", company: "Roy LLC", value: 9800, stage: "qualified" },
];

const INR = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
});
const fmt = (v) => INR.format(Number.isFinite(Number(v)) ? Number(v) : 0);

export function HeroDemo() {
    const [leads, setLeads] = useState(INITIAL_LEADS);
    const [dragging, setDragging] = useState(null);
    const [dragOver, setDragOver] = useState(null);

    function onDragStart(e, lead) {
        setDragging(lead.id);
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", String(lead.id));
    }

    function onDragEnd() {
        setDragging(null);
        setDragOver(null);
    }

    function onDragOver(e, stageKey) {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        if (dragOver !== stageKey) setDragOver(stageKey);
    }

    function onDrop(e, stageKey) {
        e.preventDefault();
        const id = Number(e.dataTransfer.getData("text/plain")) || dragging;
        setDragOver(null);
        setDragging(null);
        if (!id) return;
        setLeads((prev) =>
            prev.map((l) => (l.id === id ? { ...l, stage: stageKey } : l))
        );
    }

    const totalValue = leads.reduce((s, l) => s + l.value, 0);
    const wonLeads = leads.filter((l) => l.stage === "won");

    return (
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/10">
            {/* Fake browser bar */}
            <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-3">
                <div className="flex gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                </div>
                <div className="mx-auto flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-1 text-[11px] text-slate-500">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    app.pipeline.io/pipeline
                </div>
            </div>

            {/* Demo body */}
            <div className="p-4 sm:p-6">
                {/* Top bar */}
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <p className="text-xs font-semibold text-slate-900">
                            Q4 Sales Pipeline
                        </p>
                        <p className="text-[11px] text-slate-500">
                            {leads.length} leads · {fmt(totalValue)} total
                        </p>
                    </div>
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                        <TrendingUp className="h-3 w-3" />
                        {wonLeads.length} won · {fmt(wonLeads.reduce((s, l) => s + l.value, 0))}
                    </div>
                </div>

                {/* Columns */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
                    {INITIAL_STAGES.map((stage) => {
                        const columnLeads = leads.filter((l) => l.stage === stage.key);
                        const columnValue = columnLeads.reduce((s, l) => s + l.value, 0);
                        const isOver = dragOver === stage.key;

                        return (
                            <div
                                key={stage.key}
                                onDragOver={(e) => onDragOver(e, stage.key)}
                                onDragLeave={() => setDragOver((s) => (s === stage.key ? null : s))}
                                onDrop={(e) => onDrop(e, stage.key)}
                                className={`flex flex-col rounded-xl border transition-all ${isOver
                                        ? "border-indigo-300 bg-indigo-50/60 ring-2 ring-indigo-200"
                                        : "border-slate-200 bg-slate-50/60"
                                    }`}
                            >
                                {/* Header */}
                                <div className="flex items-center justify-between px-2.5 pb-1.5 pt-2.5">
                                    <div className="flex items-center gap-1.5">
                                        <span
                                            className="h-1.5 w-1.5 rounded-full"
                                            style={{ backgroundColor: stage.color }}
                                        />
                                        <span className="text-[11px] font-semibold text-slate-900">
                                            {stage.label}
                                        </span>
                                    </div>
                                    <span className="rounded-full bg-white px-1.5 text-[9px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200">
                                        {columnLeads.length}
                                    </span>
                                </div>

                                <div className="px-2.5 pb-1 text-[10px] font-medium tabular-nums text-slate-500">
                                    {fmt(columnValue)}
                                </div>

                                {/* Cards */}
                                <div className="flex-1 space-y-1.5 px-2 pb-2.5">
                                    {columnLeads.map((lead) => (
                                        <div
                                            key={lead.id}
                                            draggable
                                            onDragStart={(e) => onDragStart(e, lead)}
                                            onDragEnd={onDragEnd}
                                            className={`group cursor-grab rounded-lg border border-slate-200 bg-white p-2 shadow-[0_1px_0_0_rgba(15,23,42,0.03)] transition-all hover:-translate-y-0.5 hover:shadow-md active:cursor-grabbing ${dragging === lead.id ? "opacity-40" : ""
                                                }`}
                                        >
                                            <div className="flex items-start gap-1.5">
                                                <GripVertical className="mt-0.5 h-3 w-3 shrink-0 text-slate-300 opacity-0 transition-opacity group-hover:opacity-100" />
                                                <div className="min-w-0 flex-1">
                                                    <p className="truncate text-[11px] font-semibold text-slate-900">
                                                        {lead.name}
                                                    </p>
                                                    <p className="truncate text-[10px] text-slate-500">
                                                        {lead.company}
                                                    </p>
                                                </div>
                                            </div>
                                            <p className="mt-1 text-[10px] font-semibold tabular-nums text-slate-700">
                                                {fmt(lead.value)}
                                            </p>
                                        </div>
                                    ))}

                                    {columnLeads.length === 0 && (
                                        <div
                                            className={`flex items-center justify-center rounded-lg border border-dashed py-4 text-[10px] ${isOver
                                                    ? "border-indigo-400 text-indigo-600"
                                                    : "border-slate-300 text-slate-400"
                                                }`}
                                        >
                                            {isOver ? "Drop here" : "No leads"}
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}