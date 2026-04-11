import { useState } from "react";
import { useNavigate } from "react-router";
import { useListScenarios } from "@workspace/api-client-react";
import type { Scenario } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Briefcase,
  Flame,
  Heart,
  Home,
  Lock,
  Search,
  Sparkles,
  Target,
  Users,
  Zap,
  ChevronRight,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { useProfile } from "@/hooks/useProfile";
import { buildFocusChips, getPreferenceLabel } from "@/lib/profile";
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

function ScenarioCard({ scenario, index, isPremium }: { scenario: Scenario; index: number; isPremium: boolean }) {
  const navigate = useNavigate();
  const cat = getCategoryConfig(scenario.category);
  const diff = DIFFICULTY_CONFIG[scenario.difficulty] ?? DIFFICULTY_CONFIG.medium;
  const slugOrId = (scenario as { slug?: string }).slug ?? scenario.id;

  return (
    <button
      onClick={() => navigate(`/session/${slugOrId}`)}
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-[24px] border border-white/8 bg-[linear-gradient(180deg,rgba(15,18,31,0.96),rgba(8,10,19,0.88))] p-5 text-left transition-all duration-200",
        "hover:border-white/14 hover:shadow-[0_24px_80px_rgba(0,0,0,0.24)] hover:-translate-y-1 active:scale-[0.99] cursor-pointer"
      )}
      style={{
        animationDelay: `${index * 60}ms`,
        animation: "fadeInUp 0.4s ease-out both",
      }}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(95,124,255,0.14),transparent_34%)] opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

      <div className="relative flex items-center justify-between mb-3">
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

      <h3 className="relative text-base font-semibold text-foreground leading-snug mb-1.5 group-hover:text-white transition-colors">
        {scenario.name}
      </h3>
      <p className="relative text-sm text-muted-foreground leading-relaxed line-clamp-2 mb-4">
        {scenario.description}
      </p>

      {!isPremium && scenario.difficulty !== "easy" && (
        <div
          className="relative mb-3 inline-flex items-center gap-1.5 self-start rounded-full px-2.5 py-1 text-[11px] font-medium"
          style={{
            background: "linear-gradient(135deg, rgba(212,201,168,0.10), rgba(176,168,160,0.06))",
            border: "1px solid rgba(212,201,168,0.16)",
            color: "#d4c9a8",
          }}
        >
          <Lock className="h-3 w-3" />
          Includes advanced insight tracking
        </div>
      )}

      <div className="relative mt-auto flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white"
            style={{ background: `linear-gradient(135deg, ${cat.color}, ${cat.color}99)` }}
          >
            {scenario.persona.charAt(0).toUpperCase()}
          </div>
          <span className="text-xs text-muted-foreground">
            with <span className="text-foreground/80">{scenario.persona}</span>
          </span>
        </div>
        <div className="w-8 h-8 rounded-full bg-white/6 flex items-center justify-center text-muted-foreground group-hover:bg-primary group-hover:text-primary-foreground transition-all">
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
        <div key={i} className="rounded-[24px] border border-white/8 bg-white/[0.03] p-5">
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
  const { data: profile } = useProfile();
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const scenarioData = scenarios as Scenario[] | { scenarios?: Scenario[] } | undefined;
  const scenarioList: Scenario[] = Array.isArray(scenarioData)
    ? scenarioData
    : Array.isArray(scenarioData?.scenarios)
      ? scenarioData.scenarios
      : [];

  const categories = scenarioList.length
    ? [...new Set(scenarioList.map((scenario) => scenario.category.toLowerCase()))]
    : [];

  const filtered = scenarioList.filter((scenario) => {
    const matchesSearch =
      !search ||
      scenario.name.toLowerCase().includes(search.toLowerCase()) ||
      scenario.description.toLowerCase().includes(search.toLowerCase());
    const matchesCategory =
      !selectedCategory || scenario.category.toLowerCase() === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const focusChips = profile ? buildFocusChips(profile) : [];
  const breakdownLabel = getPreferenceLabel(profile?.breakdownArea);
  const focusLabel = getPreferenceLabel(profile?.focusArea);

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 sm:px-6">
      <div className="relative overflow-hidden rounded-[32px] border border-white/8 bg-[linear-gradient(180deg,rgba(16,19,34,0.98),rgba(8,10,18,0.9))] px-5 py-6 shadow-[0_30px_120px_rgba(0,0,0,0.35)] sm:px-7 sm:py-7">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(94,108,255,0.24),transparent_30%),radial-gradient(circle_at_bottom_left,rgba(53,214,255,0.12),transparent_20%)]" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs uppercase tracking-[0.18em] text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              Conversation training system
            </div>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Choose the pressure test you want to rehearse next.
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-7 text-slate-300">
              Every scenario trains emotional control, tone awareness, and clarity under pressure.
              Your onboarding focus stays visible so each rep has a purpose.
            </p>
          </div>

          {profile && focusChips.length > 0 && (
            <div className="w-full max-w-md rounded-[28px] border border-white/8 bg-white/[0.04] p-5 backdrop-blur-xl">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.22em] text-cyan-300">Personal focus</p>
                  <h2 className="mt-2 text-lg font-semibold text-white">
                    {breakdownLabel ?? "Stay intentional"}
                  </h2>
                </div>
                <div className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-xs text-cyan-200">
                  {focusLabel ?? "Adaptive mode"}
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {focusChips.map((chip) => (
                  <span
                    key={chip.label}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-xs leading-none",
                      chip.tone === "accent"
                        ? "border-primary/35 bg-primary/12 text-primary-foreground"
                        : "border-white/10 bg-white/6 text-slate-300"
                    )}
                  >
                    {chip.label}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="mt-7 flex flex-col sm:flex-row items-start sm:items-center gap-3 mb-6">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search scenarios..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="h-10 rounded-xl border-white/10 bg-white/5 pl-9"
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            onClick={() => setSelectedCategory(null)}
            className={cn(
              "px-3 py-1.5 rounded-full text-xs font-medium transition-all whitespace-nowrap border",
              !selectedCategory
                ? "border-primary/30 bg-primary/12 text-white"
                : "border-transparent bg-white/5 text-muted-foreground hover:text-foreground"
            )}
          >
            All
          </button>
          {categories.map((category) => {
            const config = getCategoryConfig(category);
            const isActive = selectedCategory === category;
            return (
              <button
                key={category}
                onClick={() => setSelectedCategory(isActive ? null : category)}
                className={cn(
                  "px-3 py-1.5 rounded-full text-xs font-medium transition-all whitespace-nowrap border",
                  isActive
                    ? config.bg
                    : "bg-transparent border-transparent text-muted-foreground hover:text-foreground"
                )}
                style={isActive ? { color: config.color } : undefined}
              >
                {config.label}
              </button>
            );
          })}
        </div>
      </div>

      {!profile && (
        <div className="mb-6 rounded-[24px] border border-white/8 bg-white/[0.03] p-4 text-sm text-muted-foreground">
          We could not load your profile details, so focus chips are hidden for now. Scenario practice still works.
        </div>
      )}

      {error && (
        <div className="rounded-[24px] border border-destructive/20 bg-destructive/5 p-6 text-center">
          <p className="text-sm text-destructive">
            Failed to load scenarios. Make sure the API server is running.
          </p>
        </div>
      )}

      {isLoading && <LoadingGrid />}

      {filtered.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((scenario, index) => (
            <ScenarioCard key={scenario.id} scenario={scenario} index={index} isPremium={profile?.isPremium ?? false} />
          ))}
        </div>
      )}

      {!isLoading && filtered.length === 0 && (
        <div className="rounded-[24px] border border-white/8 bg-white/[0.03] p-12 text-center">
          <Flame className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">
            {search || selectedCategory
              ? "No scenarios match your filters"
              : "No scenarios available yet"}
          </p>
        </div>
      )}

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
