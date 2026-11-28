export function Spark({ values, className = "spark" }: { values: number[]; className?: string }) {
  const width = 240;
  const height = 78;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const points = values.map((value, index) => {
    const x = 8 + (index / (values.length - 1)) * (width - 16);
    const y = height - 8 - ((value - min) / span) * (height - 18);
    return [x, y] as const;
  });
  const d = points
    .map(([x, y], index) => `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(" ");
  const last = points[points.length - 1];

  return (
    <svg className={className} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <path d={d} pathLength={1} />
      <circle cx={last[0]} cy={last[1]} r="2.4" />
    </svg>
  );
}
