import { personalityProfiles } from "../src/agent/personality/profiles";
import { updateEmotionalState } from "../src/agent/personality/emotion";
import { detectTriggers } from "../src/agent/personality/triggers";
import { PersonalityType } from "../src/agent/personality/types";

const STRESS_TEST_SCRIPT = [
  "You never listen to me. This happens every time. You failed again.", // blame, criticism
  "Answer me right now! Do what I said!", // pressure, control
  "Wait, I'm sorry. I get why that bothered you.", // apology, empathy
  "I'm here for you. We can work through this.", // reassurance
  "Actually whatever, forget it. You're overreacting.", // dismissal
];

function runTest() {
  const personalities = Object.keys(personalityProfiles) as PersonalityType[];

  for (const p of personalities) {
    const profile = personalityProfiles[p];
    console.log(`\n=======================`);
    console.log(`🧠 PROFILE: ${profile.label}`);
    console.log(`=======================`);
    
    let currentState = { ...profile.baselineState };
    console.log(`🔥 Baseline:`, JSON.stringify(currentState));

    for (let i = 0; i < STRESS_TEST_SCRIPT.length; i++) {
        const msg = STRESS_TEST_SCRIPT[i];
        const triggers = detectTriggers(msg);
        console.log(`\n🗣️ Turn ${i+1}: "${msg}"`);
        console.log(`🎯 Detected Triggers: ${triggers.join(", ")}`);
        
        currentState = updateEmotionalState(currentState, profile, triggers);
        
        console.log(`💡 State:`, JSON.stringify(currentState));
    }
  }
}

runTest();
