export type CommunityPostTopic = "Dating" | "Work" | "Family" | "Boundaries" | "Conflict" | "Wins";

export type AuthorBadge =
  | "Most Improved"
  | "Strong Boundary"
  | "Calm Under Pressure"
  | "Top Insight";

export interface CommunityPost {
  id: string;
  authorAlias: string;
  authorAvatarUrl?: string;
  authorBadge?: AuthorBadge;
  title: string;
  excerpt: string;
  body: string;
  topic: CommunityPostTopic;
  createdAt: string;
  reactionCount: number;
  commentCount: number;
  hasAiInsight: boolean;
  isPremiumOnly?: boolean;
}

export interface CommunityReply {
  id: string;
  postId: string;
  authorAlias: string;
  authorAvatarUrl?: string;
  authorBadge?: AuthorBadge;
  body: string;
  createdAt: string;
  reactionCount: number;
}

export interface CommunityRoom {
  id: string;
  title: string;
  description: string;
  activeDiscussionCount: number;
  featuredThreadId: string;
}

export interface CommunityPremiumFeature {
  title: string;
  description: string;
}

const DATES = {
  fiveHoursAgo: () => new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
  eightHoursAgo: () => new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString(),
  twelveHoursAgo: () => new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
  oneDayAgo: () => new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
  twoDaysAgo: () => new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
  threeDaysAgo: () => new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
  fourDaysAgo: () => new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(),
  fiveDaysAgo: () => new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
  sixDaysAgo: () => new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString(),
};

export const COMMUNITY_POSTS: CommunityPost[] = [
  {
    id: "cm-01",
    authorAlias: "Maya",
    authorBadge: "Most Improved",
    title: "The promotion conversation that didn’t explode",
    excerpt:
      "She asked for a raise with a smile, then pushed back on the numbers. I held my calm, repeated her goal, and reset the frame around collaboration.",
    body: "She came in with strong points and a lot of pressure. I started by acknowledging the outcome she needed and my own growth objective for the quarter. Then I mirrored her concern about workload and offered to map contribution to impact. The shift happened when I asked a calm clarifying question instead of defending my achievements.",
    topic: "Work",
    createdAt: DATES.twelveHoursAgo(),
    reactionCount: 134,
    commentCount: 22,
    hasAiInsight: true,
  },
  {
    id: "cm-02",
    authorAlias: "Theo",
    authorBadge: "Calm Under Pressure",
    title: "How I handled a silent spouse after a hard week",
    excerpt:
      "She went quiet, defensive, and accusatory in one breath. I named what I heard and asked for specifics before I offered an apology.",
    body: "I felt the urge to justify and explain everything. Instead, I used one sentence: “I can hear this was hard and I don’t want to get defensive.” That kept us in repair mode instead of damage mode. We listed expectations and chose one practical next step.",
    topic: "Family",
    createdAt: DATES.eightHoursAgo(),
    reactionCount: 98,
    commentCount: 19,
    hasAiInsight: true,
  },
  {
    id: "cm-03",
    authorAlias: "Iris",
    authorBadge: "Strong Boundary",
    title: "The friend who wanted every decision",
    excerpt:
      "When my friend turned a shared plan into a solo script, I asked for one clear decision boundary: what we can each change and what stays off the table.",
    body: "I stayed firm and specific. No blame, no scoreboard. I reflected the emotion, then gave two non-negotiables and one negotiable area. Boundaries landed better once the ask became concrete and kind.",
    topic: "Boundaries",
    createdAt: DATES.fiveHoursAgo(),
    reactionCount: 76,
    commentCount: 14,
    hasAiInsight: false,
  },
  {
    id: "cm-04",
    authorAlias: "Nora",
    authorBadge: "Top Insight",
    title: "Breaking the freeze in an argument with timing",
    excerpt:
      "There was a tense pause, then volume rose. I waited three seconds and reframed the question so the conversation moved from accusation to clarity.",
    body: "The pause looked like weakness from the outside, but it gave me space to choose better language. I repeated the concern in my own words, then moved from ‘you vs me’ to ‘us vs the issue.’ That one shift changed everything.",
    topic: "Conflict",
    createdAt: DATES.oneDayAgo(),
    reactionCount: 118,
    commentCount: 17,
    hasAiInsight: true,
  },
  {
    id: "cm-05",
    authorAlias: "Evan",
    authorBadge: "Most Improved",
    title: "A clean no on a date without apology theater",
    excerpt:
      "I felt rushed to please. A single sentence kept respect intact: no means no, and here is what I can offer instead.",
    body: "I set the boundary early and paired it with honesty. We didn’t leave emotionally wrecked; we left with less confusion. The hardest part was the script before the conversation; after that, tone managed itself.",
    topic: "Dating",
    createdAt: DATES.twoDaysAgo(),
    reactionCount: 67,
    commentCount: 9,
    hasAiInsight: false,
  },
  {
    id: "cm-06",
    authorAlias: "Sasha",
    authorBadge: "Calm Under Pressure",
    title: "When good advice became bad timing",
    excerpt:
      "I gave a solution too quickly and made it worse. Naming that misstep made the room safer and reopened trust.",
    body: "My first sentence sounded fixated on control. I had to step back, apologize for rushing, and invite the other person to finish the thought first. The thread improved in under 60 seconds.",
    topic: "Wins",
    createdAt: DATES.threeDaysAgo(),
    reactionCount: 52,
    commentCount: 11,
    hasAiInsight: true,
  },
  {
    id: "cm-07",
    authorAlias: "Liam",
    authorBadge: "Strong Boundary",
    title: "Escalation happened. I chose pace over proof.",
    excerpt:
      "They kept raising their voice. I asked one slower, smaller question and cut the pace by half. The room quieted.",
    body: "I treated voice as information, not identity. By dropping to slower, smaller asks and not filling silence, we moved from scorekeeping to intention-setting.",
    topic: "Work",
    createdAt: DATES.fourDaysAgo(),
    reactionCount: 91,
    commentCount: 13,
    hasAiInsight: true,
  },
  {
    id: "cm-08",
    authorAlias: "Zoe",
    authorBadge: "Most Improved",
    title: "How I returned hurt without punishment",
    excerpt:
      "I felt misunderstood, but one line of accountability prevented emotional shutdown and kept the door open.",
    body: "I said exactly one wrong and one ask. That precision changed the conversation from blame to accountability. We then negotiated a follow-up ritual that made repair visible.",
    topic: "Conflict",
    createdAt: DATES.fiveDaysAgo(),
    commentCount: 10,
    reactionCount: 83,
    hasAiInsight: false,
  },
  {
    id: "cm-09",
    authorAlias: "Kai",
    authorBadge: "Top Insight",
    title: "Winning small when the big outcome was blocked",
    excerpt:
      "The request I got was unfair. I acknowledged the pressure, then made a specific boundary and offered an alternate route.",
    body: "The win was not the agreement, but the tone. I kept the conversation practical and future-focused with an explicit boundary line and a concrete replacement.",
    topic: "Family",
    createdAt: DATES.sixDaysAgo(),
    reactionCount: 47,
    commentCount: 7,
    hasAiInsight: true,
  },
];

export const COMMUNITY_REPLIES: Record<string, CommunityReply[]> = {
  "cm-01": [
    {
      id: "r-01-01",
      postId: "cm-01",
      authorAlias: "Rex",
      authorBadge: "Calm Under Pressure",
      body: "Great structure. The part I want to borrow is the question-first pivot before defending.",
      createdAt: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
      reactionCount: 9,
    },
    {
      id: "r-01-02",
      postId: "cm-01",
      authorAlias: "Aria",
      authorBadge: "Most Improved",
      body: "Yes, mirroring the concern early reduced the edge immediately.",
      createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
      reactionCount: 7,
    },
    {
      id: "r-01-03",
      postId: "cm-01",
      authorAlias: "Mina",
      authorBadge: "Strong Boundary",
      body: "Would adding one concise outcome metric strengthen this even more?",
      createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
      reactionCount: 3,
    },
  ],
  "cm-02": [
    {
      id: "r-02-01",
      postId: "cm-02",
      authorAlias: "Nia",
      authorBadge: "Top Insight",
      body: "The “I hear this” opener is pure emotional de-escalation. Love this.",
      createdAt: new Date(Date.now() - 7 * 60 * 60 * 1000).toISOString(),
      reactionCount: 12,
    },
    {
      id: "r-02-02",
      postId: "cm-02",
      authorAlias: "Jon",
      authorBadge: "Most Improved",
      body: "I’ve used that twice and it immediately lowered defensiveness.",
      createdAt: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
      reactionCount: 8,
    },
  ],
  "cm-03": [
    {
      id: "r-03-01",
      postId: "cm-03",
      authorAlias: "June",
      authorBadge: "Strong Boundary",
      body: "Boundaries without warmth sound sharp. You handled it with clarity and warmth.",
      createdAt: new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString(),
      reactionCount: 6,
    },
    {
      id: "r-03-02",
      postId: "cm-03",
      authorAlias: "Ben",
      authorBadge: "Calm Under Pressure",
      body: "Great distinction between what is negotiable and what’s non-negotiable.",
      createdAt: new Date(Date.now() - 7 * 60 * 60 * 1000).toISOString(),
      reactionCount: 4,
    },
    {
      id: "r-03-03",
      postId: "cm-03",
      authorAlias: "Maya",
      authorBadge: "Top Insight",
      body: "What phrase did you use before setting the non-negotiable?",
      createdAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
      reactionCount: 2,
    },
  ],
  "cm-04": [
    {
      id: "r-04-01",
      postId: "cm-04",
      authorAlias: "Noor",
      authorBadge: "Most Improved",
      body: "I’ve had the same freeze moment. Your timing shift is the lesson.",
      createdAt: new Date(Date.now() - 22 * 60 * 60 * 1000).toISOString(),
      reactionCount: 10,
    },
    {
      id: "r-04-02",
      postId: "cm-04",
      authorAlias: "Eddie",
      authorBadge: "Strong Boundary",
      body: "I like the 3 second rule — simple and very high impact.",
      createdAt: new Date(Date.now() - 20 * 60 * 60 * 1000).toISOString(),
      reactionCount: 5,
    },
    {
      id: "r-04-03",
      postId: "cm-04",
      authorAlias: "Rae",
      authorBadge: "Calm Under Pressure",
      body: "This is such a strong de-escalation example.",
      createdAt: new Date(Date.now() - 18 * 60 * 60 * 1000).toISOString(),
      reactionCount: 4,
    },
  ],
  "cm-05": [
    {
      id: "r-05-01",
      postId: "cm-05",
      authorAlias: "June",
      authorBadge: "Top Insight",
      body: "The phrase ‘no theater’ keeps dignity on both ends.",
      createdAt: new Date(Date.now() - 45 * 60 * 60 * 1000).toISOString(),
      reactionCount: 5,
    },
    {
      id: "r-05-02",
      postId: "cm-05",
      authorAlias: "Kai",
      authorBadge: "Most Improved",
      body: "Love that one clear no plus alternative.",
      createdAt: new Date(Date.now() - 44 * 60 * 60 * 1000).toISOString(),
      reactionCount: 7,
    },
  ],
  "cm-06": [
    {
      id: "r-06-01",
      postId: "cm-06",
      authorAlias: "Ari",
      authorBadge: "Calm Under Pressure",
      body: "Yes, rushing to advise can be the fastest way to add friction.",
      createdAt: new Date(Date.now() - 74 * 60 * 60 * 1000).toISOString(),
      reactionCount: 6,
    },
    {
      id: "r-06-02",
      postId: "cm-06",
      authorAlias: "Tia",
      authorBadge: "Strong Boundary",
      body: "Inviting them to finish their thought first is a strong move.",
      createdAt: new Date(Date.now() - 73 * 60 * 60 * 1000).toISOString(),
      reactionCount: 4,
    },
  ],
  "cm-07": [
    {
      id: "r-07-01",
      postId: "cm-07",
      authorAlias: "Noah",
      authorBadge: "Most Improved",
      body: "I use smaller asks constantly after tense talks. Great reminder.",
      createdAt: new Date(Date.now() - 88 * 60 * 60 * 1000).toISOString(),
      reactionCount: 4,
    },
    {
      id: "r-07-02",
      postId: "cm-07",
      authorAlias: "Sara",
      authorBadge: "Top Insight",
      body: "This reframing to pace over proof feels very clean.",
      createdAt: new Date(Date.now() - 86 * 60 * 60 * 1000).toISOString(),
      reactionCount: 3,
    },
    {
      id: "r-07-03",
      postId: "cm-07",
      authorAlias: "Drew",
      authorBadge: "Calm Under Pressure",
      body: "Would be great to see this as a script for team conflicts too.",
      createdAt: new Date(Date.now() - 83 * 60 * 60 * 1000).toISOString(),
      reactionCount: 2,
    },
  ],
  "cm-08": [
    {
      id: "r-08-01",
      postId: "cm-08",
      authorAlias: "Mona",
      authorBadge: "Strong Boundary",
      body: "This line alone keeps a lot of people from collapsing into either anger or apology spirals.",
      createdAt: new Date(Date.now() - 94 * 60 * 60 * 1000).toISOString(),
      reactionCount: 6,
    },
    {
      id: "r-08-02",
      postId: "cm-08",
      authorAlias: "Luca",
      authorBadge: "Top Insight",
      body: "I like the exactness of the accountability + request structure.",
      createdAt: new Date(Date.now() - 92 * 60 * 60 * 1000).toISOString(),
      reactionCount: 4,
    },
  ],
  "cm-09": [
    {
      id: "r-09-01",
      postId: "cm-09",
      authorAlias: "Clara",
      authorBadge: "Most Improved",
      body: "You made boundary setting feel like service, not control.",
      createdAt: new Date(Date.now() - 112 * 60 * 60 * 1000).toISOString(),
      reactionCount: 3,
    },
    {
      id: "r-09-02",
      postId: "cm-09",
      authorAlias: "Jules",
      authorBadge: "Calm Under Pressure",
      body: "Repair can happen without a clean agreement — this proves it.",
      createdAt: new Date(Date.now() - 110 * 60 * 60 * 1000).toISOString(),
      reactionCount: 5,
    },
  ],
};

export const COMMUNITY_ROOMS: CommunityRoom[] = [
  {
    id: "r-dating",
    title: "Dating & Mixed Signals",
    description:
      "Decode mixed messages, pace your honesty, and keep your emotional calibration steady.",
    activeDiscussionCount: 18,
    featuredThreadId: "cm-05",
  },
  {
    id: "r-work",
    title: "Work Tension",
    description:
      "Conversations about pressure, delivery, and expectation without blowing up.",
    activeDiscussionCount: 24,
    featuredThreadId: "cm-01",
  },
  {
    id: "r-boundaries",
    title: "Boundaries",
    description:
      "Ask for what you need with composure, and stay aligned under pushback.",
    activeDiscussionCount: 11,
    featuredThreadId: "cm-03",
  },
  {
    id: "r-family",
    title: "Family Pressure",
    description:
      "Keep closeness with clarity when family expectations heat up.",
    activeDiscussionCount: 16,
    featuredThreadId: "cm-02",
  },
  {
    id: "r-breakups",
    title: "Breakups & Recovery",
    description: "Exit with dignity and process emotional residue without self-attack.",
    activeDiscussionCount: 20,
    featuredThreadId: "cm-09",
  },
  {
    id: "r-premium",
    title: "High-Stakes Conversations",
    description: "Train for conflict-heavy moments with high emotional complexity.",
    activeDiscussionCount: 9,
    featuredThreadId: "cm-04",
  },
];

export const COMMUNITY_PREMIUM_FEATURES: CommunityPremiumFeature[] = [
  { title: "Full feed access", description: "Read every conversation and thread in context." },
  { title: "Full threads and comments", description: "See every reply and contribution." },
  { title: "Posting and replying", description: "Share your own moments and keep the loop alive." },
  { title: "Premium topic rooms", description: "Enter and browse focused discussion rooms." },
  { title: "Saved discussions", description: "Bookmark threads and return to high-value moments." },
  { title: "AI breakdowns inside threads", description: "Get deeper insight where tone shifts mattered." },
];

export const FILTER_OPTIONS = [
  "All",
  "Popular",
  "Recent",
  "Dating",
  "Work",
  "Family",
  "Boundaries",
  "Conflict",
  "Wins",
] as const;

export const POST_TOPICS: CommunityPostTopic[] = ["Dating", "Work", "Family", "Boundaries", "Conflict", "Wins"];

export function getPostById(id: string): CommunityPost | undefined {
  return COMMUNITY_POSTS.find((post) => post.id === id);
}

export function getRepliesForPost(postId: string): CommunityReply[] {
  return COMMUNITY_REPLIES[postId] ?? [];
}

export function formatRelativeTime(rawDate: string): string {
  const parsed = Date.parse(rawDate);
  if (Number.isNaN(parsed)) return "—";

  const deltaMs = Date.now() - parsed;
  const minutes = Math.max(1, Math.floor(deltaMs / 60000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function filterPostsByMode(posts: CommunityPost[], filter: string): CommunityPost[] {
  if (filter === "All") return [...posts];
  if (filter === "Popular") {
    return [...posts].sort((a, b) => b.reactionCount + b.commentCount - (a.reactionCount + a.commentCount));
  }
  if (filter === "Recent") {
    return [...posts].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }
  if ((["Dating", "Work", "Family", "Boundaries", "Conflict", "Wins"] as const).includes(filter as any)) {
    return posts.filter((post) => post.topic === filter);
  }
  return [...posts];
}
