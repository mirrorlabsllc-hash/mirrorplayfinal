import { cn } from "@/lib/utils";

interface MetricCardProps {
  title: string;
  value: string | number;
  highlight?: boolean;
}

export default function MetricCard({ title, value, highlight }: MetricCardProps) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-border bg-white/[0.03] p-4 flex-1 space-y-1 transition-colors",
        highlight && "ring-1 ring-primary/40 bg-primary/[0.04]"
      )}
    >
      <p className="text-xs font-medium text-muted-foreground tracking-wide uppercase">
        {title}
      </p>
      <h2 className="text-2xl font-bold tabular-nums tracking-tight">{value}</h2>
    </div>
  );
}
