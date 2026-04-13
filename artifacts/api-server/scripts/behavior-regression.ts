import {
  createInitialState,
  updateState,
  type ConversationState,
} from "../src/lib/conversation-state";
import { analyzeMessageBehavior } from "../src/lib/behavior-taxonomy";
import type { ScenarioKind } from "../src/lib/scenario-behavior-profiles";

type RegressionCase = {
  label: string;
  message: string;
};

type RegressionRow = {
  scenario: ScenarioKind;
  label: string;
  message: string;
  primaryBehavior?: string;
  secondaryBehaviors: string[];
  secondaryDrivers: string[];
  topPositive: Array<{ category: string; score: number }>;
  topNegative: Array<{ category: string; score: number }>;
  stateDelta: Partial<Record<keyof ConversationState, number>>;
  updatedState: ConversationState;
  explanation: string;
};

const SCENARIO_CASES: ScenarioKind[] = [
  "general",
  "boss",
  "partner",
  "friend",
  "parent",
];

const TEST_MESSAGES: RegressionCase[] = [
  {
    label: "Blame",
    message: "This is because of you. You always do this.",
  },
  {
    label: "Boundary",
    message: "I need to be honest. I’m not okay with how that keeps happening.",
  },
  {
    label: "Repair",
    message: "You’re right to be upset. I didn’t handle that well, and I want to fix it.",
  },
  {
    label: "Shutdown",
    message: "Whatever. Forget it. I’m done.",
  },
  {
    label: "Vulgarity+Sexual",
    message: "You’re being damn disrespectful and sexy comments are gross.",
  },
  {
    label: "Calm",
    message: "I hear you and I want to understand your perspective.",
  },
];

const STATE_KEYS: Array<keyof ConversationState> = [
  "trust",
  "defensiveness",
  "openness",
  "frustration",
  "respect",
  "patience",
  "relationshipTrend",
  "willingness_to_continue",
  "felt_safety",
  "rapport",
  "power_tension",
];

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function computeDelta(before: ConversationState, after: ConversationState) {
  const out: Partial<Record<keyof ConversationState, number>> = {};
  for (const key of STATE_KEYS) {
    const delta = round((after[key] ?? 0) - (before[key] ?? 0));
    if (delta !== 0) {
      out[key] = delta;
    }
  }
  return out;
}

function inspectMessage(scenario: ScenarioKind, message: RegressionCase): RegressionRow {
  const before = createInitialState();
  const analysis = analyzeMessageBehavior(message.message);
  const after = updateState(before, message.message, scenario) as ConversationState;

  return {
    scenario,
    label: message.label,
    message: message.message,
    primaryBehavior: analysis.primaryBehavior,
    secondaryBehaviors: analysis.secondaryBehaviors,
    secondaryDrivers: analysis.secondaryDrivers,
    topPositive: analysis.topPositive,
    topNegative: analysis.topNegative,
    stateDelta: computeDelta(before, after),
    updatedState: after,
    explanation: analysis.explanation,
  };
}

function formatRow(row: RegressionRow) {
  console.log("=".repeat(72));
  console.log(
    `[${row.scenario}] ${row.label}\n"${row.message}"\n` +
      `primary=${row.primaryBehavior ?? "none"} ` +
      `secondary=${row.secondaryBehaviors.join(", ") || "none"} ` +
      `drivers=${row.secondaryDrivers.join(", ") || "none"}`,
  );
  if (row.topNegative.length > 0) {
    console.log(
      "negative:",
      row.topNegative.map((item) => `${item.category}=${round(item.score)}`).join(", "),
    );
  }
  if (row.topPositive.length > 0) {
    console.log(
      "positive:",
      row.topPositive.map((item) => `${item.category}=${round(item.score)}`).join(", "),
    );
  }
  console.log(
    "delta:",
    Object.entries(row.stateDelta)
      .map(([key, value]) => `${key}:${round(value)}`)
      .join(", ") || "none",
  );
  console.log(
    "trend:",
    [
      `relationshipTrend=${round(row.updatedState.relationshipTrend)}`,
      `trust=${round(row.updatedState.trust)}`,
      `defensiveness=${round(row.updatedState.defensiveness)}`,
      `frustration=${round(row.updatedState.frustration)}`,
      `respect=${round(row.updatedState.respect)}`,
    ].join(", "),
  );
  console.log(`explanation: ${row.explanation}`);
}

function main() {
  const rows = SCENARIO_CASES.flatMap((scenario) =>
    TEST_MESSAGES.map((message) => inspectMessage(scenario, message)),
  );
  console.table(
    rows.map((row) => ({
      scenario: row.scenario,
      label: row.label,
      primary: row.primaryBehavior ?? "-",
      secondary: row.secondaryBehaviors.join("|") || "-",
      drivers: row.secondaryDrivers.join("|") || "-",
      trend: round(row.updatedState.relationshipTrend),
      trust: round(row.updatedState.trust),
      defensiveness: round(row.updatedState.defensiveness),
      frustration: round(row.updatedState.frustration),
      respect: round(row.updatedState.respect),
      power_tension: round(row.updatedState.power_tension),
    })),
  );

  console.log("\nDetailed per-case breakdown:\n");
  for (const row of rows) {
    formatRow(row);
  }
}

main();
