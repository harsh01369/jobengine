const TIERS = [
  { min: 80, ring: "ring-emerald-500/40", bg: "bg-emerald-500/10", text: "text-emerald-400" },
  { min: 50, ring: "ring-amber-500/40", bg: "bg-amber-500/10", text: "text-amber-400" },
  { min: 0, ring: "ring-white/10", bg: "bg-white/[0.04]", text: "text-zinc-400" },
];

export function ScoreBadge({ score, size = "md" }: { score: number; size?: "sm" | "md" }) {
  const pct = Math.round(score * 100);
  const tier = TIERS.find((t) => pct >= t.min)!;
  const dims = size === "sm" ? "h-10 w-10" : "h-14 w-14";
  const textSize = size === "sm" ? "text-sm" : "text-lg";

  return (
    <div
      className={`shrink-0 flex flex-col items-center justify-center ${dims} rounded-full ring-1 ${tier.ring} ${tier.bg}`}
    >
      <span className={`${textSize} font-bold tabular-nums leading-none ${tier.text}`}>{pct}</span>
      {size === "md" && <span className="text-[9px] text-zinc-500 leading-none mt-0.5">score</span>}
    </div>
  );
}
