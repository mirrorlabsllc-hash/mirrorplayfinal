import { TriggerType } from "./types";

type TriggerRule = {
  type: TriggerType;
  patterns: RegExp[];
};

const TRIGGER_RULES: TriggerRule[] = [
  {
    type: "blame",
    patterns: [
      /\byou never\b/i,
      /\byou always\b/i,
      /\bwhy do i always\b/i,
      /\bit'?s always me\b/i,
      /\bthis is on you\b/i,
      /\byou keep doing this\b/i,
      /\bevery time this happens\b/i,
      /\byou made this happen\b/i,
      /\bthis happened because of you\b/i,
    ],
  },
  {
    type: "criticism",
    patterns: [
      /\bthat'?s not good enough\b/i,
      /\byou should have\b/i,
      /\byou failed\b/i,
      /\byou don'?t listen\b/i,
      /\byou handled that badly\b/i,
      /\bthat was immature\b/i,
      /\bthat was selfish\b/i,
      /\bthat was weak\b/i,
      /\byou messed this up\b/i,
      /\byou did this wrong\b/i,
    ],
  },
  {
    type: "pressure",
    patterns: [
      /\banswer me now\b/i,
      /\bright now\b/i,
      /\bstop avoiding\b/i,
      /\bjust do it\b/i,
      /\brespond right now\b/i,
      /\bdon'?t dodge this\b/i,
      /\bwe are doing this now\b/i,
      /\bhandle this right now\b/i,
      /\bi need an answer now\b/i,
      /\bwhy aren'?t you answering\b/i,
    ],
  },
  {
    type: "vulnerability",
    patterns: [
      /\bi miss you\b/i,
      /\bi feel hurt\b/i,
      /\bi'?m scared\b/i,
      /\bi'?m trying\b/i,
      /\bthis hurts\b/i,
      /\bi feel embarrassed\b/i,
      /\bi feel ashamed\b/i,
      /\bthat really hurt me\b/i,
      /\bi don'?t feel okay\b/i,
      /\bthis is hard for me to say\b/i,
      /\bi feel vulnerable\b/i,
      /\bi feel exposed\b/i,
    ],
  },
  {
    type: "apology",
    patterns: [
      /\bi'?m sorry\b/i,
      /\bi apologize\b/i,
      /\bmy fault\b/i,
      /\bi was wrong\b/i,
      /\bi shouldn'?t have\b/i,
      /\byou were right\b/i,
      /\bi messed up\b/i,
      /\bthat was on me\b/i,
      /\bi own that\b/i,
    ],
  },
  {
    type: "empathy",
    patterns: [
      /\bi understand\b/i,
      /\bi get why\b/i,
      /\bthat makes sense\b/i,
      /\bi hear you\b/i,
      /\bi can see why you(?:'?d| would) feel that way\b/i,
      /\bi get why that bothered you\b/i,
      /\bthat probably felt awful\b/i,
      /\bi can see how that hurt\b/i,
      /\byou have every right to feel that way\b/i,
      /\bi can understand why you reacted like that\b/i,
    ],
  },
  {
    type: "reassurance",
    patterns: [
      /\bi'?m here\b/i,
      /\bi'?m not leaving\b/i,
      /\bwe can work through this\b/i,
      /\byou'?re safe\b/i,
      /\bi want to fix this\b/i,
      /\bwe'?re okay\b/i,
      /\bi'?m with you\b/i,
      /\bi'?m not going anywhere\b/i,
      /\bwe can get through this\b/i,
      /\bi still care about us\b/i,
    ],
  },
  {
    type: "rejection",
    patterns: [
      /\bleave me alone\b/i,
      /\bi'?m done\b/i,
      /\bforget it\b/i,
      /\bi don'?t want this\b/i,
      /\bwe'?re done\b/i,
      /\bstop talking to me\b/i,
      /\bi don'?t care anymore\b/i,
      /\bjust go\b/i,
      /\bI want out\b/i,
    ],
  },
  {
    type: "disrespect",
    patterns: [
      /\bshut up\b/i,
      /\bthat'?s stupid\b/i,
      /\byou'?re ridiculous\b/i,
      /\bwhat the hell is wrong with you\b/i,
      /\byou sound crazy\b/i,
      /\byou'?re pathetic\b/i,
      /\byou'?re a joke\b/i,
      /\bthat'?s insane\b/i,
      /\bidiot\b/i,
      /\bmoron\b/i,
    ],
  },
  {
    type: "affection",
    patterns: [
      /\bi love you\b/i,
      /\bi care about you\b/i,
      /\bi appreciate you\b/i,
      /\bthank you\b/i,
      /\byou matter to me\b/i,
      /\bi value you\b/i,
      /\bi'm grateful for you\b/i,
      /\byou mean a lot to me\b/i,
    ],
  },
  {
    type: "control",
    patterns: [
      /\byou need to\b/i,
      /\byou have to\b/i,
      /\bi'?m telling you\b/i,
      /\bjust listen to me\b/i,
      /\byou will\b/i,
      /\byou are going to\b/i,
      /\bdo what i said\b/i,
      /\bdo what i'?m asking\b/i,
      /\bwe are doing it my way\b/i,
    ],
  },
  {
    type: "dismissal",
    patterns: [
      /\bwhatever\b/i,
      /\bforget it\b/i,
      /\bit doesn'?t matter\b/i,
      /\byou'?re overreacting\b/i,
      /\bit'?s not that serious\b/i,
      /\byou'?re making a big deal out of nothing\b/i,
      /\bhere we go again\b/i,
      /\byou'?re being dramatic\b/i,
      /\bcalm down\b/i,
      /\bi was just joking\b/i,
      /\byou'?re too sensitive\b/i,
    ],
  },
];

function countPatternMatches(text: string, patterns: RegExp[]): number {
  let count = 0;
  for (const pattern of patterns) {
    if (pattern.test(text)) count += 1;
  }
  return count;
}

/**
 * Broader trigger detection:
 * still regex-based, but less dependent on exact magic phrases.
 */
export function detectTriggers(message: string): TriggerType[] {
  const text = message.toLowerCase();
  const matches = new Set<TriggerType>();

  for (const rule of TRIGGER_RULES) {
    const count = countPatternMatches(text, rule.patterns);
    if (count > 0) {
      matches.add(rule.type);
    }
  }

  // Mild contextual stacking for realism
  // Repeated dismissive + blaming language tends to feel controlling.
  if (
    matches.has("blame") &&
    (matches.has("pressure") || matches.has("dismissal"))
  ) {
    matches.add("control");
  }

  // Disrespect often carries criticism tone too.
  if (matches.has("disrespect")) {
    matches.add("criticism");
  }

  // Vulnerability paired with empathy or apology should still register as repair context.
  if (
    matches.has("vulnerability") &&
    (matches.has("empathy") || matches.has("apology") || matches.has("reassurance"))
  ) {
    matches.add("reassurance");
  }

  return Array.from(matches);
}