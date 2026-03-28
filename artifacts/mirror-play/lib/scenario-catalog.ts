import type { Scenario } from "@/lib/types";

export const fallbackScenarioCatalog: Scenario[] = [
  {
    id: "salary-negotiation",
    slug: "salary-negotiation",
    title: "Negotiating Your Value",
    name: "Negotiating Your Value",
    category: "Career",
    difficulty: "medium",
    description:
      "Ask your manager for a raise after a year of strong performance. They're known to push back.",
    persona: "Alex Chen - Senior Manager",
    openingMessage:
      "Hey, you wanted to meet? I've got about 15 minutes before my next call. What's up?",
  },
  {
    id: "roommate-conflict",
    slug: "roommate-conflict",
    title: "Handling Conflict",
    name: "Handling Conflict",
    category: "Personal",
    difficulty: "easy",
    description:
      "Address recurring issues with your roommate about cleanliness and shared responsibilities.",
    persona: "Jordan - Your Roommate",
    openingMessage:
      "Oh hey, I was just heading out. Did you need something? Everything okay?",
  },
  {
    id: "difficult-parent",
    slug: "difficult-parent",
    title: "Setting Boundaries",
    name: "Setting Boundaries",
    category: "Family",
    difficulty: "hard",
    description:
      "Tell your parent you need more space and that their unsolicited advice is affecting your relationship.",
    persona: "Mom - Your Mother",
    openingMessage:
      "Oh! I was just thinking about you. Are you eating properly? I saw your Instagram and you looked tired. Is everything okay at work?",
  },
  {
    id: "friend-boundaries",
    slug: "friend-boundaries",
    title: "Holding Your Ground",
    name: "Holding Your Ground",
    category: "Personal",
    difficulty: "medium",
    description:
      "A close friend keeps borrowing money and never pays it back. You need to address it.",
    persona: "Sam - Close Friend",
    openingMessage:
      "Dude! Perfect timing, I was literally about to text you. You free Saturday? Also... ugh, okay, awkward thing to ask but-are you good for like $200? It's for rent, I'll pay you back next week I swear.",
  },
  {
    id: "workplace-feedback",
    slug: "workplace-feedback",
    title: "Receiving Feedback",
    name: "Receiving Feedback",
    category: "Career",
    difficulty: "medium",
    description:
      "Your manager is giving you critical feedback about your work quality and communication.",
    persona: "Morgan - Your Manager",
    openingMessage:
      "Thanks for making time. I wanted to touch base on a few things I've been noticing with your recent work. Can I be honest with you?",
  },
  {
    id: "breakup-conversation",
    slug: "breakup-conversation",
    title: "Ending with Compassion",
    name: "Ending with Compassion",
    category: "Relationships",
    difficulty: "hard",
    description:
      "End a long-term relationship with care and clarity, without being hurtful.",
    persona: "Riley - Your Partner",
    openingMessage:
      "You've been quiet today. Is something going on? You can tell me.",
  },
  {
    id: "confronting-gossip",
    slug: "confronting-gossip",
    title: "Addressing Betrayal",
    name: "Addressing Betrayal",
    category: "Personal",
    difficulty: "medium",
    description:
      "You found out a close friend has been talking about you behind your back. Time to address it directly.",
    persona: "Tasha - Close Friend",
    openingMessage:
      "Hey! I haven't seen you in forever. We should totally grab coffee this week-what's your schedule like?",
  },
  {
    id: "asking-extension",
    slug: "asking-extension",
    title: "Asking for More Time",
    name: "Asking for More Time",
    category: "Career",
    difficulty: "easy",
    description:
      "You need more time on an important deadline. Ask your professor or boss for an extension without making excuses.",
    persona: "Dr. Patel - Professor",
    openingMessage:
      "Office hours are almost over, but come in. What can I help you with?",
  },
  {
    id: "declining-favor",
    slug: "declining-favor",
    title: "Saying No with Kindness",
    name: "Saying No with Kindness",
    category: "Personal",
    difficulty: "easy",
    description:
      "Someone asks you for a big favor you can't or don't want to do. Say no without guilt or damaging the relationship.",
    persona: "Priya - A Good Friend",
    openingMessage:
      "Hey, so I have a huge favor to ask and you're literally the only person I trust with this. Can you hear me out before you say anything?",
  },
  {
    id: "expressing-hurt",
    slug: "expressing-hurt",
    title: "Expressing Hurt Feelings",
    name: "Expressing Hurt Feelings",
    category: "Relationships",
    difficulty: "medium",
    description:
      "Someone you care about said or did something that hurt you. Tell them how you feel without starting a fight.",
    persona: "Casey - Your Close Friend / Partner",
    openingMessage:
      "What's up? You've been kinda weird with me the last couple days. Did I do something?",
  },
  {
    id: "giving-critical-feedback",
    slug: "giving-critical-feedback",
    title: "Giving Feedback",
    name: "Giving Feedback",
    category: "Career",
    difficulty: "hard",
    description:
      "You need to deliver tough but fair feedback to a direct report whose work has been slipping. Do it without crushing them.",
    persona: "Jamie - Your Direct Report",
    openingMessage:
      "Hey, you wanted to chat? Is this about the project update? I know I sent it late, things have just been crazy.",
  },
];
