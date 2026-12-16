"use client";

/**
 * RadarChart — SVG spider chart.
 *
 * Props:
 *   data: [{ label, value, color? }]   — one entry per axis (3..8 recommended)
 *   size: number (px)                  — total width/height, default 320
 *   maxValue: number | null            — if null, auto-computed from data
 *   color: string                      — polygon fill/stroke color, default indigo
 *   showGrid: boolean                  — draw concentric rings (default true)
 *   levels: number                     — number of grid rings, default 4
 */
export default function RadarChart({
    data = [],
    size = 320,
    maxValue = null,
    color = "#6366f1",
    showGrid = true,
    levels = 4,
}) {
    if (!data || data.length < 3) {
        return (
            <div className="flex items-center justify-center text-xs text-slate-400" style={{ height: size }}>
                Need at least 3 data points for a radar chart.
            </div>
        );
    }

    const n = data.length;
    const center = size / 2;
    const padding = 40; // space for labels
    const radius = center - padding;

    const computedMax =
        maxValue ?? Math.max(1, ...data.map((d) => Number(d.value) || 0));
    const scale = (v) => (Math.max(0, Math.min(v, computedMax)) / computedMax) * radius;

    // Angle for each axis — starts at top (-90°), goes clockwise
    const angleFor = (i) => (Math.PI * 2 * i) / n - Math.PI / 2;

    const point = (i, value) => {
        const angle = angleFor(i);
        const r = scale(value);
        return {
            x: center + r * Math.cos(angle),
            y: center + r * Math.sin(angle),
        };
    };

    // Outer polygon for the grid
    const gridPolygons = Array.from({ length: levels }, (_, l) => {
        const levelRadius = (radius * (l + 1)) / levels;
        return Array.from({ length: n }, (_, i) => {
            const angle = angleFor(i);
            return {
                x: center + levelRadius * Math.cos(angle),
                y: center + levelRadius * Math.sin(angle),
            };
        });
    });

    // Data polygon
    const dataPoints = data.map((d, i) => point(i, Number(d.value) || 0));
    const dataPolygon = dataPoints.map((p) => `${p.x},${p.y}`).join(" ");

    // Axis lines (center → outer vertex)
    const axisLines = Array.from({ length: n }, (_, i) => {
        const angle = angleFor(i);
        return {
            x: center + radius * Math.cos(angle),
            y: center + radius * Math.sin(angle),
        };
    });

    return (
        <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className="overflow-visible"
            role="img"
            aria-label="Radar chart"
        >
            {/* Grid rings */}
            {showGrid &&
                gridPolygons.map((poly, l) => (
                    <polygon
                        key={`grid-${l}`}
                        points={poly.map((p) => `${p.x},${p.y}`).join(" ")}
                        fill={l === levels - 1 ? "none" : "none"}
                        stroke="#e2e8f0"
                        strokeWidth={1}
                    />
                ))}

            {/* Axis spokes */}
            {showGrid &&
                axisLines.map((p, i) => (
                    <line
                        key={`axis-${i}`}
                        x1={center}
                        y1={center}
                        x2={p.x}
                        y2={p.y}
                        stroke="#e2e8f0"
                        strokeWidth={1}
                    />
                ))}

            {/* Data polygon — fill + stroke */}
            <polygon
                points={dataPolygon}
                fill={color}
                fillOpacity={0.15}
                stroke={color}
                strokeWidth={2}
                strokeLinejoin="round"
            />

            {/* Data points (dots) */}
            {dataPoints.map((p, i) => (
                <circle
                    key={`dot-${i}`}
                    cx={p.x}
                    cy={p.y}
                    r={3.5}
                    fill="white"
                    stroke={color}
                    strokeWidth={2}
                />
            ))}

            {/* Labels + value annotations */}
            {data.map((d, i) => {
                const angle = angleFor(i);
                const labelRadius = radius + 20;
                const lx = center + labelRadius * Math.cos(angle);
                const ly = center + labelRadius * Math.sin(angle);
                const cos = Math.cos(angle);
                const sin = Math.sin(angle);
                const anchor =
                    Math.abs(cos) < 0.1
                        ? "middle"
                        : cos > 0
                            ? "start"
                            : "end";
                const dy = sin > 0.5 ? "0.9em" : sin < -0.5 ? "-0.2em" : "0.3em";

                return (
                    <g key={`label-${i}`}>
                        <text
                            x={lx}
                            y={ly}
                            textAnchor={anchor}
                            dominantBaseline="middle"
                            dy={dy}
                            className="fill-slate-600"
                            style={{ fontSize: 11, fontWeight: 500 }}
                        >
                            {d.label}
                        </text>
                        <text
                            x={lx}
                            y={ly + 14}
                            textAnchor={anchor}
                            dominantBaseline="middle"
                            dy={dy}
                            className="fill-slate-400"
                            style={{ fontSize: 10 }}
                        >
                            {d.value}
                        </text>
                    </g>
                );
            })}
        </svg>
    );
}