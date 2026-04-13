import { create } from "zustand";

type GoalOption =
  | "Staying calm under pressure"
  | "Saying things more clearly"
  | "Handling conflict better"
  | "Practicing hard conversations"
  | "Building confidence"
  | "All of the above";

export interface OnboardingState {
  hydrated: boolean;
  completed: boolean;
  currentStep: string;
  answers: {
    pressurePoint?: string;
    improvementGoal?: GoalOption;
    intensity?: "low" | "medium" | "high";
    optionalNote?: string;
  };

  hydrate: () => Promise<void>;
  setAnswer: (key: string, value: any) => void;
  complete: () => void;
}

export const useOnboardingStore = create<OnboardingState>((set) => ({
  hydrated: false,
  completed: false,
  currentStep: "welcome",
  answers: {},

  hydrate: async () => {
    // In a real app we might load from AsyncStorage or SQLite mapping here
    // For now we just mark as hydrated
    set({ hydrated: true });
  },

  setAnswer: (key, value) =>
    set((state) => ({
      answers: { ...state.answers, [key]: value },
    })),

  complete: () =>
    set({ completed: true }),
}));

export function useOnboardingGate() {
  const { hydrated, completed } = useOnboardingStore();
  return { hydrated, completed };
}
