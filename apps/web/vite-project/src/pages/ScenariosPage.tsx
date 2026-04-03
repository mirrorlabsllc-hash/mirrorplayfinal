import { useState } from "react";
import { useNavigate } from "react-router";
import { useListScenarios } from "@workspace/api-client-react";
import type { Scenario } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Briefcase,
  Home,
  Users,
  Heart,
  Sparkles,
  ChevronRight,
  Zap,
  Target,
  Search,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const CATEGORY_CONFIG: Record<
  string,
  { color: string; bg: string; icon: React.ReactNode; label: string }
> = {
  work: {
    color: "#6366F1",
    bg: "bg-indigo-500/10 border-indigo-500/20",
    icon: <Briefcase className="w-5 h-5" />,
    label: "Work & Career",
  },
  family: {
    color: "#10B981",
    bg: "bg-emerald-500/10 border-emerald-500/20",
    icon: <Home className="w-5 h-5" />,
    label: "Family",
  },
  friends: {
    color: "#F59E0B",
    bg: "bg-amber-500/10 border-amber-500/20",
    icon: <Users className="w-5 h-5" />,
    label: "Friendships",
  },
  romantic: {
    color: "#EC4899",
    bg: "bg-pink-500/10 border-pink-500/20",
    icon: <Heart className="w-5 h-5" />,
    label: "Romantic",
  },
  default: {
    color: "#8B5CF6",
    bg: "bg-violet-500/10 border-violet-500/20",
    icon: <Sparkles className="w-5 h-5" />,
    label: "Other",
  },
};

const DIFFICULTY_CONFIG = {
  easy: { label: "Beginner", color: "text-emerald-400", icon: <Zap className="w-3 h-3" /> },
  medium: { label: "Intermediate", color: "text-amber-400", icon: <Target className="w-3 h-3" /> },
  hard: { label: "Advanced", color: "text-rose-400", icon: <Sparkles className="w-3 h-3" /> },
};

function getCategoryConfig(category: string) {
  return CATEGORY_CONFIG[category.toLowerCase()] ?? CATEGORY_CONFIG.default;
}

function ScenarioCard({ scenario, index }: { scenario: Scenario; index: number }) {
  const navigate = useNavigate();
  const cat = getCategoryConfig(scenario.category);
  const diff = DIFFICULTY_CONFIG[scenario.difficulty] ?? DIFFICULTY_CONFIG.medium;
  const slugOrId = (scenario as any).slug ?? scenario.id;

  return (
    <button
      onClick={() => navigate(`/session/${slugOrId}`)}
      className={cn(
        "group relative flex flex-col text-left rounded-2xl border border-border/60 bg-card/80",
        "p-5 transition-all duration-200",
        "hover:border-border hover:bg-card hover:shadow-lg hover:shadow-black/10 hover:-translate-y-0.5",
        "active:scale-[0.99] cursor-pointer"
      )}
      style={{
        animationDelay: `${index * 60}ms`,
        animation: "fadeInUp 0.4s ease-out both",
      }}
    >
      {/* Category + Difficulty row */}
      <div className="flex items-center justify-between mb-3">
        <div
          className={cn(
            "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
            cat.bg
          )}
          style={{ color: cat.color }}
        >
          {cat.icon}
          <span className="hidden sm:inline">{cat.label}</span>
        </div>
        <div className={cn("flex items-center gap-1 text-xs", diff.color)}>
          {diff.icon}
          {diff.label}
        </div>
      </div>

      {/* Title */}
      <h3 className="text-base font-semibold text-foreground leading-snug mb-1.5 group-hover:text-primary transition-colors">
        {scenario.name}
      </h3>

      {/* Description */}
      <p className="text-sm text-muted-foreground leading-relaxed line-clamp-2 mb-4">
        {scenario.description}
      </p>

      {/* Footer: persona + arrow */}
      <div className="mt-auto flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div
            className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white"
            style={{ background: `linear-gradient(135deg, ${cat.color}, ${cat.color}99)` }}
          >
            {scenario.persona.charAt(0).toUpperCase()}
          </div>
          <span className="text-xs text-muted-foreground">
            with <span className="text-foreground/80">{scenario.persona}</span>
          </span>
        </div>
        <div className="w-7 h-7 rounded-full bg-secondary flex items-center justify-center text-muted-foreground group-hover:bg-primary group-hover:text-primary-foreground transition-all">
          <ChevronRight className="w-4 h-4" />
        </div>
      </div>
    </button>
  );
}

function LoadingGrid() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="rounded-2xl border border-border/40 bg-card/50 p-5">
          <div className="flex items-center gap-2 mb-3">
            <Skeleton className="h-6 w-20 rounded-full" />
            <Skeleton className="h-4 w-16 ml-auto" />
          </div>
          <Skeleton className="h-5 w-3/4 mb-2" />
          <Skeleton className="h-4 w-full mb-1" />
          <Skeleton className="h-4 w-2/3 mb-4" />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Skeleton className="h-7 w-7 rounded-full" />
              <Skeleton className="h-3 w-20" />
            </div>
            <Skeleton className="h-7 w-7 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function ScenariosPage() {
  const { data: scenarios, isLoading, error } = useListScenarios();
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  // API currently returns either Scenario[] (per typings) or { scenarios: Scenario[], unlockedScenarioIds: string[] }
  const scenarioList: Scenario[] = Array.isArray(scenarios)
    ? scenarios
    : Array.isArray((scenarios as any)?.scenarios)
      ? (scenarios as any).scenarios
      : [];

  console.log("[ScenariosPage]", {
    isLoading,
    error: error?.message,
    scenarioCount: scenarioList.length,
    rawType: typeof scenarios,
  });

  const categories = scenarioList.length
    ? [...new Set(scenarioList.map((s) => s.category.toLowerCase()))]
    : [];

  const filtered = scenarioList.filter((s) => {
    const matchesSearch =
      !search ||
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.description.toLowerCase().includes(search.toLowerCase());
    const matchesCategory =
      !selectedCategory || s.category.toLowerCase() === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-foreground tracking-tight mb-1">
          Choose a scenario
        </h1>
        <p className="text-sm text-muted-foreground">
          Pick a conversation to practice. Each scenario has a unique persona
          and challenge.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 mb-6">
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search scenarios..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9"
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            onClick={() => setSelectedCategory(null)}
            className={cn(
              "px-3 py-1.5 rounded-full text-xs font-medium transition-all whitespace-nowrap",
              !selectedCategory
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-muted-foreground hover:text-foreground"
            )}
          >
            All
          </button>
          {categories.map((cat) => {
            const cfg = getCategoryConfig(cat);
            const isActive = selectedCategory === cat;
            return (
              <button
                key={cat}
                onClick={() =>
                  setSelectedCategory(isActive ? null : cat)
                }
                className={cn(
                  "px-3 py-1.5 rounded-full text-xs font-medium transition-all whitespace-nowrap border",
                  isActive ? cfg.bg : "bg-transparent border-transparent text-muted-foreground hover:text-foreground"
                )}
                style={isActive ? { color: cfg.color } : undefined}
              >
                {cfg.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Error state */}
      {error && (
        <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-6 text-center">
          <p className="text-sm text-destructive">
            Failed to load scenarios. Make sure the API server is running.
          </p>
        </div>
      )}

      {/* Loading state */}
      {isLoading && <LoadingGrid />}

      {/* Scenario grid */}
      {filtered && filtered.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((scenario, i) => (
            <ScenarioCard key={scenario.id} scenario={scenario} index={i} />
          ))}
        </div>
      )}

      {/* Empty state */}
      {filtered && filtered.length === 0 && (
        <div className="rounded-2xl border border-border/40 bg-card/50 p-12 text-center">
          <Sparkles className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">
            {search || selectedCategory
              ? "No scenarios match your filters"
              : "No scenarios available yet"}
          </p>
        </div>
      )}

      {/* Fade-in animation keyframes */}
      <style>{`
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(12px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
}
