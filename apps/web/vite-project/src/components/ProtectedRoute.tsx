import { Navigate, useLocation } from "react-router";
import { useAuth } from "@/contexts/AuthContext";
import { useProfile } from "@/hooks/useProfile";
import { useOnboarding } from "@/contexts/OnboardingContext";

type ProtectedRouteProps = {
  children: React.ReactNode;
  allowOnboardingIncomplete?: boolean;
};

export function ProtectedRoute({
  children,
  allowOnboardingIncomplete = false,
}: ProtectedRouteProps) {
  const { user, loading } = useAuth();
  const location = useLocation();
  const { bypassForSession } = useOnboarding();
  const { data: profile, isLoading: profileLoading, error: profileError } = useProfile();

  if (loading || (!!user && profileLoading && !allowOnboardingIncomplete)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const needsOnboarding = !profileError && !profile?.onboardingCompletedAt && !bypassForSession;

  if (!allowOnboardingIncomplete && needsOnboarding) {
    return (
      <Navigate
        to="/welcome"
        replace
        state={{ from: `${location.pathname}${location.search}${location.hash}` }}
      />
    );
  }

  if (allowOnboardingIncomplete && profile?.onboardingCompletedAt) {
    const destination = (location.state as { from?: string } | null)?.from ?? "/";
    return <Navigate to={destination} replace />;
  }

  return <>{children}</>;
}
