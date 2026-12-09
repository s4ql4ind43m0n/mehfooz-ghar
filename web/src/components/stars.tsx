export function Stars({ value, count }: { value: number; count?: number }) {
  if (count === 0) return <span className="text-sm text-ink-500">New: no reviews yet</span>;
  const rounded = Math.round(value);
  return (
    <span className="flex items-center gap-1 text-sm" aria-label={`Rated ${value.toFixed(1)} out of 5${count !== undefined ? `, ${count} reviews` : ""}`}>
      <span aria-hidden className="tracking-tight">
        {[1, 2, 3, 4, 5].map((i) => (
          <span key={i} className={i <= rounded ? "text-star" : "text-ink-300"}>★</span>
        ))}
      </span>
      <span aria-hidden className="text-ink-500">{value.toFixed(1)}{count !== undefined ? ` (${count})` : ""}</span>
    </span>
  );
}
