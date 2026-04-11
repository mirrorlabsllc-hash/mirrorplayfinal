import { useAuth } from "@/contexts/AuthContext";
import { LogOut, MessageSquare, Sparkles } from "lucide-react";
import { useProfile } from "@/hooks/useProfile";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, signOut } = useAuth();
  const { data: profile } = useProfile();
  const navigate = useNavigate();

  const finiteLimit = profile?.dailySessionsLimit ?? null;
  const limitPct = profile && finiteLimit
    ? Math.min(100, Math.round((profile.dailySessionsUsed / finiteLimit) * 100))
    : 0;
  const nearLimit = !profile?.isPremium && limitPct >= 67;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="sticky top-0 z-50 border-b border-white/8 bg-[linear-gradient(180deg,rgba(8,10,18,0.92),rgba(8,10,18,0.76))] backdrop-blur-xl">
        <div className="max-w-6xl mx-auto flex items-center justify-between h-16 px-4 sm:px-6">
          <a href="/" className="flex items-center gap-3 group">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 shadow-[0_0_24px_rgba(92,96,255,0.18)]">
              <div className="absolute inset-[1px] rounded-[14px] bg-[radial-gradient(circle_at_top,_rgba(123,134,255,0.28),_transparent_60%)]" />
              <MessageSquare className="relative w-4 h-4 text-primary" />
            </div>
            <div>
              <span className="block text-sm font-semibold tracking-tight text-foreground group-hover:text-white transition-colors">
                Mirror Play
              </span>
              <span className="block text-[11px] uppercase tracking-[0.24em] text-muted-foreground">
                Ink / electric glass
              </span>
            </div>
          </a>

          {user && (
            <div className="flex items-center gap-3">
              <div className="hidden md:flex items-center gap-2 rounded-full border border-white/8 bg-white/5 px-3 py-1.5 text-xs text-muted-foreground">
                <Sparkles className="w-3.5 h-3.5 text-primary" />
                {user.email}
              </div>
              <button
                onClick={signOut}
                className="w-10 h-10 rounded-2xl flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-white/8 transition-colors"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </header>

      {profile && (
        <div className="border-b border-white/8 bg-[linear-gradient(180deg,rgba(11,15,29,0.92),rgba(9,12,24,0.68))] backdrop-blur-xl">
          <div className="max-w-6xl mx-auto px-4 py-3 sm:px-6">
            <div className="flex flex-col gap-3 rounded-[24px] border border-white/8 bg-white/[0.04] px-4 py-4 shadow-[0_20px_80px_rgba(0,0,0,0.22)] sm:px-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em]",
                      profile.isPremium
                        ? "border-emerald-400/30 bg-emerald-400/12 text-emerald-300"
                        : nearLimit
                          ? "border-amber-300/30 bg-amber-300/12 text-amber-200"
                          : "border-primary/30 bg-primary/10 text-primary"
                    )}
                  >
                    {profile.isPremium ? "Pro access" : "Daily cadence"}
                  </span>
                  <span className="text-sm font-medium text-foreground">
                    {profile.isPremium
                      ? "Unlimited insights unlocked."
                      : `${profile.dailySessionsUsed} of ${finiteLimit ?? 0} free insights used today`}
                  </span>
                </div>
                {!profile.isPremium && (
                  <button
                    type="button"
                    onClick={() => navigate("/pricing")}
                    className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium transition-colors hover:text-white group"
                    style={{ color: "#d4c9a8" }}
                  >
                    <Sparkles className="h-3 w-3 transition-transform group-hover:scale-110" />
                    Unlock unlimited insights → Upgrade to Pro
                  </button>
                )}
                <p className="mt-2 text-xs text-muted-foreground">
                  Mirror Play trains emotional control, tone awareness, and clarity under pressure.
                </p>
              </div>

              <div className="flex w-full flex-col gap-2 lg:w-[280px]">
                <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                  <span>{profile.isPremium ? "Unlimited" : "Daily limit"}</span>
                  <span>{profile.isPremium ? "Always on" : `${limitPct}% used`}</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-white/8">
                  <div
                    className={cn(
                      "h-full rounded-full transition-[width] duration-500",
                      profile.isPremium
                        ? "w-full bg-[linear-gradient(90deg,#34d399,#5f7cff)]"
                        : nearLimit
                          ? "bg-[linear-gradient(90deg,#f59e0b,#f97316)]"
                          : "bg-[linear-gradient(90deg,#5f7cff,#35d6ff)]"
                    )}
                    style={{ width: `${profile.isPremium ? 100 : limitPct}%` }}
                  />
                </div>
                {!profile.isPremium && (
                  <button
                    type="button"
                    onClick={() => navigate("/pricing")}
                    className="self-start text-xs font-medium transition-colors hover:text-white"
                    style={{ color: "#d4c9a8" }}
                  >
                    Need more reps? Upgrade to Pro →
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1">{children}</main>
    </div>
  );
}
