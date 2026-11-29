const TIERS = [
  { min: 80, dot: "bg-emerald-400", text: "text-emerald-400 light:text-emerald-600" },
  { min: 50, dot: "bg-amber-400", text: "text-amber-400 light:text-amber-600" },
  { min: 0, dot: "bg-zinc-500", text: "text-zinc-400 light:text-zinc-500" },
];

export function ScoreBadge({ score, size = "md" }: { score: number; size?: "sm" | "md" }) {
  const pct = Math.round(score * 100);
  const tier = TIERS.find((t) => pct >= t.min)!;
  const textSize = size === "sm" ? "text-xs" : "text-sm";

  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 ${textSize} font-semibold tabular-nums ${tier.text}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${tier.dot}`} />
      {pct}
    </span>
  );
}
