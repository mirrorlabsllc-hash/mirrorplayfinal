import type { ConversationState } from "./conversation-state";

export interface UserEmotionalProfile {
  averageTrust: number;
  averageDefensiveness: number;
  averageFrustration: number;
  averageRespect: number;
  averagePatience: number;
  totalSessions: number;
  lastSessionTone: "calm" | "tense" | "hostile";
}

export function createDefaultProfile(): UserEmotionalProfile {
  return {
    averageTrust: 50,
    averageDefensiveness: 50,
    averageFrustration: 50,
    averageRespect: 50,
    averagePatience: 50,
    totalSessions: 0,
    lastSessionTone: "calm",
  };
}

function classifyTone(state: ConversationState): "calm" | "tense" | "hostile" {
  const tension = (state.frustration + state.defensiveness) / 2;
  if (tension >= 70) return "hostile";
  if (tension >= 45) return "tense";
  return "calm";
}

export function updateUserProfile(
  profile: UserEmotionalProfile,
  finalState: ConversationState
): UserEmotionalProfile {
  const n = profile.totalSessions + 1;

  return {
    averageTrust:
      (profile.averageTrust * profile.totalSessions + finalState.trust) / n,
    averageDefensiveness:
      (profile.averageDefensiveness * profile.totalSessions +
        finalState.defensiveness) /
      n,
    averageFrustration:
      (profile.averageFrustration * profile.totalSessions +
        finalState.frustration) /
      n,
    averageRespect:
      (profile.averageRespect * profile.totalSessions + finalState.respect) / n,
    averagePatience:
      (profile.averagePatience * profile.totalSessions + finalState.patience) /
      n,
    totalSessions: n,
    lastSessionTone: classifyTone(finalState),
  };
}

export function buildMemoryPrompt(profile: UserEmotionalProfile): string {
  if (profile.totalSessions === 0) return "";

  const trust = Math.round(profile.averageTrust);
  const defensiveness = Math.round(profile.averageDefensiveness);
  const frustration = Math.round(profile.averageFrustration);
  const respect = Math.round(profile.averageRespect);
  const patience = Math.round(profile.averagePatience);

  let guidance = "";
  if (defensiveness > 60) guidance += "\n- Expect pushback early";
  if (frustration > 60) guidance += "\n- Expect escalation faster";
  if (trust < 40) guidance += "\n- Remain guarded at first";
  if (respect < 40) guidance += "\n- Enforce boundaries sooner";
  if (patience < 40) guidance += "\n- Keep responses short, they lose patience quickly";
  if (trust > 60) guidance += "\n- This person tends to be open — match that energy";
  if (respect > 60) guidance += "\n- This person is generally respectful — give benefit of the doubt";

  return `
USER PATTERN MEMORY (from ${profile.totalSessions} previous session${profile.totalSessions > 1 ? "s" : ""}):

Trust tendency: ${trust}/100
Defensiveness tendency: ${defensiveness}/100
Frustration tendency: ${frustration}/100
Respect tendency: ${respect}/100
Patience tendency: ${patience}/100

Previous interaction tone: ${profile.lastSessionTone}
${profile.lastSessionTone === "tense" ? "Start slightly guarded." : ""}${profile.lastSessionTone === "hostile" ? "Start guarded. Be ready to set boundaries early." : ""}
${guidance ? `Behavior guidance:${guidance}` : ""}`;
}
