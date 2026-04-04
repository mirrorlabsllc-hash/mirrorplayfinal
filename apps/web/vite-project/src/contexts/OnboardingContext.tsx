import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "@/contexts/AuthContext";

interface OnboardingContextValue {
  bypassForSession: boolean;
  skipForNow: () => void;
  completeOnboarding: () => void;
}

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [bypassForSession, setBypassForSession] = useState(false);

  useEffect(() => {
    setBypassForSession(false);
  }, [user?.id]);

  const value = useMemo<OnboardingContextValue>(
    () => ({
      bypassForSession,
      skipForNow: () => setBypassForSession(true),
      completeOnboarding: () => setBypassForSession(false),
    }),
    [bypassForSession]
  );

  return (
    <OnboardingContext.Provider value={value}>
      {children}
    </OnboardingContext.Provider>
  );
}

export function useOnboarding() {
  const context = useContext(OnboardingContext);
  if (!context) {
    throw new Error("useOnboarding must be used within OnboardingProvider");
  }
  return context;
}
