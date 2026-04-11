import { cn } from "@/lib/utils";
import type { VariantStats } from "../lib/analyticsApi";

function calcRate(numerator: number, denominator: number) {
  if (!denominator) return "0.0%";
  return ((numerator / denominator) * 100).toFixed(1) + "%";
}

interface VariantTableProps {
  name: string;
  data: Record<string, VariantStats>;
}

export default function VariantTable({ name, data }: VariantTableProps) {
  const entries = Object.entries(data);

  // Find best conversion rate to highlight the winner
  let bestVariant = "";
  let bestRate = -1;
  for (const [variant, stats] of entries) {
    const rate = stats.views ? stats.purchases / stats.views : 0;
    if (rate > bestRate) {
      bestRate = rate;
      bestVariant = variant;
    }
  }

  return (
    <div className="space-y-3">
      <h3 className="text-base font-semibold tracking-tight">{name}</h3>

      <div className="rounded-xl border border-border overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted/40 text-muted-foreground text-xs uppercase tracking-wider">
              <th className="text-left px-4 py-2.5 font-medium">Variant</th>
              <th className="text-right px-4 py-2.5 font-medium">Views</th>
              <th className="text-right px-4 py-2.5 font-medium">Clicks</th>
              <th className="text-right px-4 py-2.5 font-medium">Purchases</th>
              <th className="text-right px-4 py-2.5 font-medium">CTR</th>
              <th className="text-right px-4 py-2.5 font-medium">Conversion</th>
            </tr>
          </thead>
          <tbody>
            {entries.map(([variant, stats]) => {
              const ctr = calcRate(stats.clicks, stats.views);
              const conversion = calcRate(stats.purchases, stats.views);
              const isWinner = variant === bestVariant && entries.length > 1;

              return (
                <tr
                  key={variant}
                  className={cn(
                    "border-t border-border transition-colors hover:bg-muted/20",
                    isWinner && "bg-emerald-500/[0.06]"
                  )}
                >
                  <td className="px-4 py-2.5 font-medium flex items-center gap-2">
                    {variant}
                    {isWinner && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded-full">
                        Winner
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{stats.views}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{stats.clicks}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{stats.purchases}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
                    {ctr}
                  </td>
                  <td
                    className={cn(
                      "px-4 py-2.5 text-right tabular-nums font-semibold",
                      isWinner ? "text-emerald-400" : "text-foreground"
                    )}
                  >
                    {conversion}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
