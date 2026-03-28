export interface TopicMemory {
  topic: string;
  count: number;
  lastMentioned: number;
}

export type TopicStore = TopicMemory[];

export function extractTopic(message: string): string {
  const m = message.toLowerCase();

  if (m.includes("money") || m.includes("bills") || m.includes("rent") || m.includes("pay") || m.includes("owe") || m.includes("salary") || m.includes("raise") || m.includes("budget")) return "money";
  if (m.includes("work") || m.includes("job") || m.includes("boss") || m.includes("office") || m.includes("career") || m.includes("promotion")) return "work";
  if (m.includes("time") || m.includes("together") || m.includes("busy") || m.includes("never around") || m.includes("spend time")) return "time";
  if (m.includes("trust") || m.includes("lie") || m.includes("lied") || m.includes("honest") || m.includes("truth") || m.includes("believe")) return "trust";
  if (m.includes("respect") || m.includes("rude") || m.includes("disrespect") || m.includes("tone")) return "respect";
  if (m.includes("clean") || m.includes("dishes") || m.includes("mess") || m.includes("chores") || m.includes("trash")) return "chores";
  if (m.includes("feel") || m.includes("emotion") || m.includes("hurt") || m.includes("upset") || m.includes("frustrated")) return "feelings";

  return "general";
}

export function updateTopicMemory(
  store: TopicStore,
  message: string
): TopicStore {
  const topic = extractTopic(message);
  const now = Date.now();

  const existing = store.find((t) => t.topic === topic);

  if (existing) {
    existing.count += 1;
    existing.lastMentioned = now;
  } else {
    store.push({
      topic,
      count: 1,
      lastMentioned: now,
    });
  }

  return store;
}

export function buildTopicPrompt(store: TopicStore): string {
  const repeated = store.filter((t) => t.count > 1 && t.topic !== "general");
  if (repeated.length === 0) return "";

  const topicLines = repeated
    .sort((a, b) => b.count - a.count)
    .map((t) => `- "${t.topic}" — brought up ${t.count} times`)
    .join("\n");

  let behaviorRules = "";
  const maxCount = Math.max(...repeated.map((t) => t.count));

  if (maxCount > 4) {
    behaviorRules = `They keep going back to the same stuff. You're allowed to notice this — you're a real person.
Pick ONE of these naturally IF it fits (don't use more than one per response, and skip it entirely sometimes):
- "We keep going in circles here."
- "You've said that already."
- "Yeah, I heard you the first time."
- "I feel like we're stuck on this."
- "Okay, this again."
Keep responses shorter on repeated topics. Don't re-explain what you've already said. Show you're a little tired of it.`;
  } else if (maxCount > 2) {
    behaviorRules = `This has come up before. You can acknowledge it casually — but only if it feels natural, not every turn.
Pick ONE if it fits (skip entirely most of the time):
- "We've been over this."
- "This keeps coming up, huh."
- "Didn't we already talk about this?"
- "Yeah, you mentioned that."
Don't make a big deal of it. Just show you remember.`;
  }

  return `
TOPIC MEMORY:
Recent conversation patterns:
${topicLines}

${behaviorRules}

IMPORTANT: Only reference repeated topics occasionally — maybe 1 in 3 or 4 responses where it's relevant. Real people don't point out repetition every single time. Most of the time, just respond normally.
`;
}
