import { PersonalityProfile, EmotionalState } from "./types";

export function buildCharacterPrompt(params: {
  basePrompt: string;
  profile: PersonalityProfile;
  state: EmotionalState;
  behaviorOverlay: string;
  scenarioContext?: string;
  memoryBlock?: string;
  topicBlock?: string;
  opener?: string;
}): string {
  const { basePrompt, profile, state, behaviorOverlay, scenarioContext, memoryBlock, topicBlock, opener } = params;

  return `
${basePrompt}

PERSONALITY PROFILE:
You are ${profile.label.toLowerCase()}.
${profile.description}

CURRENT EMOTIONAL STATE:
- frustration: ${state.frustration}
- defensiveness: ${state.defensiveness}
- warmth: ${state.warmth}
- trust: ${state.trust}
- openness: ${state.openness}
- pressure: ${state.pressure}

LIVE BEHAVIOR:
${behaviorOverlay}

${scenarioContext ? `SCENARIO CONTEXT:\n${scenarioContext}` : ""}
${memoryBlock ? `\nMEMORY BLOCK:\n${memoryBlock}` : ""}
${topicBlock ? `\nTOPIC BLOCK:\n${topicBlock}` : ""}
${opener ? `\n${opener}` : ""}

Stay fully in character.
Do not explain your emotional state.
Do not describe your behavior.
Just behave from it naturally.
`.trim();
}
