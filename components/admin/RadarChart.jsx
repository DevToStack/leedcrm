// components/admin/RadarChart.jsx
"use client";

export default function RadarChart({
    data = [],          // [{ label, value }]  value 0–100
    size = 320,
    levels = 5,
    color = "#ffffff",
    fillOpacity = 0.15,
}) {
    const count = data.length;
    if (!count) return null;

    const center = size / 2;
    const radius = size / 2 - 40; // leave room for labels
    const angleStep = (Math.PI * 2) / count;
    const startAngle = -Math.PI / 2; // top

    // Point at angle `i`, scaled radius `r`
    const point = (i, r) => {
        const angle = startAngle + i * angleStep;
        return [
            center + Math.cos(angle) * r,
            center + Math.sin(angle) * r,
        ];
    };

    const ring = (r) =>
        data.map((_, i) => point(i, r).join(",")).join(" ");

    // Data polygon
    const dataPoints = data
        .map((d, i) => {
            const v = Math.max(0, Math.min(100, Number(d.value) || 0));
            return point(i, (v / 100) * radius).join(",");
        })
        .join(" ");

    return (
        <div className="relative inline-block">
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
                {/* Grid rings */}
                {Array.from({ length: levels }).map((_, l) => {
                    const r = ((l + 1) / levels) * radius;
                    return (
                        <polygon
                            key={`ring-${l}`}
                            points={ring(r)}
                            fill="none"
                            stroke="rgba(255,255,255,0.08)"
                            strokeWidth="1"
                        />
                    );
                })}

                {/* Axes */}
                {data.map((_, i) => {
                    const [x, y] = point(i, radius);
                    return (
                        <line
                            key={`axis-${i}`}
                            x1={center}
                            y1={center}
                            x2={x}
                            y2={y}
                            stroke="rgba(255,255,255,0.08)"
                            strokeWidth="1"
                        />
                    );
                })}

                {/* Data polygon */}
                <polygon
                    points={dataPoints}
                    fill={color}
                    fillOpacity={fillOpacity}
                    stroke={color}
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                />

                {/* Data points */}
                {data.map((d, i) => {
                    const v = Math.max(0, Math.min(100, Number(d.value) || 0));
                    const [x, y] = point(i, (v / 100) * radius);
                    return (
                        <circle
                            key={`pt-${i}`}
                            cx={x}
                            cy={y}
                            r="3"
                            fill={color}
                        />
                    );
                })}

                {/* Labels */}
                {data.map((d, i) => {
                    const [x, y] = point(i, radius + 20);
                    const anchor =
                        Math.abs(x - center) < 5
                            ? "middle"
                            : x > center
                                ? "start"
                                : "end";
                    return (
                        <text
                            key={`label-${i}`}
                            x={x}
                            y={y}
                            textAnchor={anchor}
                            dominantBaseline="middle"
                            className="fill-neutral-400"
                            style={{ fontSize: 11 }}
                        >
                            {d.label}
                        </text>
                    );
                })}
            </svg>
        </div>
    );
}