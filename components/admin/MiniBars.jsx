// components/admin/MiniBars.jsx
export default function MiniBars({ data = [], height = 40, color = "#ffffff" }) {
    if (!data.length) return null;
    const values = data.map((d) => Number(d) || 0);
    const max = Math.max(...values, 1);

    return (
        <div className="flex items-end gap-0.5" style={{ height }}>
            {values.map((v, i) => {
                const h = (v / max) * height;
                return (
                    <div
                        key={i}
                        className="rounded-sm"
                        style={{
                            width: 4,
                            height: Math.max(2, h),
                            backgroundColor: color,
                            opacity: 0.3 + 0.7 * (v / max),
                        }}
                    />
                );
            })}
        </div>
    );
}