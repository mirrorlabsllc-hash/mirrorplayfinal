import { CharacterSessionState, PersonalityType, TriggerType } from "./types";
import { personalityProfiles } from "./profiles";
import { detectTriggers } from "./triggers";
import { updateEmotionalState } from "./emotion";
import { buildBehaviorOverlay } from "./behaviorOverlay";
import { buildCharacterPrompt } from "./promptBuilder";

export function createCharacterSessionState(
  personality?: PersonalityType,
): CharacterSessionState {
  const personalities: PersonalityType[] = [
    "defensive",
    "avoidant",
    "aggressive",
    "emotionally_intelligent",
    "passive_aggressive",
  ];
  const selectedPersonality =
    personality ?? personalities[Math.floor(Math.random() * personalities.length)];
  const profile = personalityProfiles[selectedPersonality];

  return {
    personality: selectedPersonality,
    emotion: { ...profile.baselineState },
    turnCount: 0,
    lastTriggers: [],
    residue: 0,
  };
}

export interface TurnProcessingResult {
  nextState: CharacterSessionState;
  triggers: TriggerType[];
  behaviorOverlay: string;
  prompt: string;
}

export function processUserTurn(params: {
  currentState: CharacterSessionState;
  userMessage?: string;
  basePrompt: string;
  scenarioContext?: string;
  memoryBlock?: string;
  topicBlock?: string;
  opener?: string;
}): TurnProcessingResult {
  const {
    currentState,
    userMessage,
    basePrompt,
    scenarioContext,
    memoryBlock,
    topicBlock,
    opener,
  } = params;

  const profile = personalityProfiles[currentState.personality];
  const triggers = userMessage ? detectTriggers(userMessage) : [];

  const updated = userMessage
    ? updateEmotionalState(
      currentState.emotion,
      profile,
      triggers,
      currentState.residue ?? 0,
    )
    : {
      emotion: currentState.emotion,
      residue: currentState.residue ?? 0,
    };

  const behaviorOverlay = buildBehaviorOverlay(updated.emotion, updated.residue);

  const prompt = buildCharacterPrompt({
    basePrompt,
    profile,
    state: updated.emotion,
    behaviorOverlay,
    scenarioContext,
    memoryBlock,
    topicBlock,
    opener,
  });

  return {
    triggers,
    behaviorOverlay,
    prompt,
    nextState: {
      personality: currentState.personality,
      emotion: updated.emotion,
      turnCount: currentState.turnCount + 1,
      lastTriggers: triggers,
      residue: updated.residue,
    },
  };
}