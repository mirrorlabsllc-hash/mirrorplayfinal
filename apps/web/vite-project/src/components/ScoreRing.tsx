interface ScoreRingProps {
  label: string;
  value: number;
  color: string;
  size?: number;
  maxValue?: number;
}

export function ScoreRing({
  label,
  value,
  color,
  size = 80,
  maxValue = 100,
}: ScoreRingProps) {
  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const filled = circumference * (value / maxValue);
  const offset = circumference - filled;

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          className="-rotate-90"
        >
          {/* Background ring */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="hsl(240 6% 16%)"
            strokeWidth={strokeWidth}
            fill="none"
          />
          {/* Value ring */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={color}
            strokeWidth={strokeWidth}
            fill="none"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={offset}
            strokeLinecap="round"
            className="transition-all duration-1000 ease-out"
          />
        </svg>
        {/* Center value */}
        <div
          className="absolute inset-0 flex items-center justify-center"
        >
          <span
            className="text-lg font-bold"
            style={{ color }}
          >
            {Number.isInteger(value) ? value : value.toFixed(1)}
          </span>
        </div>
      </div>
      <span className="text-xs font-medium text-muted-foreground text-center">
        {label}
      </span>
    </div>
  );
}
