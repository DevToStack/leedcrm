
// components/admin/Sparkline.jsx
export default function Sparkline({ data = [], height = 32, width = 80, color = "#ffffff" }) {
    if (!data.length) return <div style={{ width, height }} />;

    const values = data.map((d) => Number(d) || 0);
    const max = Math.max(...values, 1);
    const min = Math.min(...values, 0);
    const range = max - min || 1;

    const points = values
        .map((v, i) => {
            const x = (i / Math.max(1, values.length - 1)) * width;
            const y = height - ((v - min) / range) * height;
            return `${x},${y}`;
        })
        .join(" ");

    return (
        <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            fill="none"
            className="overflow-visible"
        >
            <polyline
                points={points}
                fill="none"
                stroke={color}
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.9}
            />
        </svg>
    );
}