import { useAuth } from "@/contexts/AuthContext";
import { LogOut, MessageSquare } from "lucide-react";
import { useProfile } from "@/hooks/useProfile";
import { cn } from "@/lib/utils";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, signOut } = useAuth();
  const { data: profile } = useProfile();

  const showLimitBanner = profile && profile.dailySessionsLimit > 0;
  const limitPct = profile
    ? Math.min(
        100,
        Math.round((profile.dailySessionsUsed / profile.dailySessionsLimit) * 100)
      )
    : 0;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Top navigation */}
      <header className="sticky top-0 z-50 border-b border-border/50 bg-background/80 backdrop-blur-md">
        <div className="max-w-5xl mx-auto flex items-center justify-between h-14 px-4">
          <a href="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center">
              <MessageSquare className="w-4 h-4 text-primary" />
            </div>
            <span className="font-semibold text-sm text-foreground tracking-tight">
              Mirror Play
            </span>
          </a>

          {user && (
            <div className="flex items-center gap-3">
              <span className="text-xs text-muted-foreground hidden sm:block">
                {user.email}
              </span>
              <button
                onClick={signOut}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </header>

      {showLimitBanner && (
        <div className="border-b border-border/60 bg-secondary/60 backdrop-blur-sm">
          <div className="max-w-5xl mx-auto px-4 py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-foreground/80">
              <span
                className={cn(
                  "px-2 py-0.5 rounded-full text-[11px] font-semibold",
                  profile?.isPremium
                    ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                    : "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                )}
              >
                {profile?.isPremium ? "Pro" : profile?.subscriptionTier ?? "Free"}
              </span>
              <span>
                Daily sessions: {profile.dailySessionsUsed}/{profile.dailySessionsLimit}
              </span>
              <div className="w-24 h-1.5 rounded-full bg-border overflow-hidden">
                <div
                  className={cn(
                    "h-full",
                    limitPct > 80 ? "bg-amber-400" : "bg-primary"
                  )}
                  style={{ width: `${limitPct}%` }}
                />
              </div>
            </div>
            {!profile.isPremium && (
              <a
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  alert("Upgrade flow coming soon.");
                }}
                className="text-xs font-medium text-primary hover:underline"
              >
                Near limit? Upgrade to Pro
              </a>
            )}
          </div>
        </div>
      )}

      {/* Main content */}
      <main className="flex-1">{children}</main>
    </div>
  );
}
