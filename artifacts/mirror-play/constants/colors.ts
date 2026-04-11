const palette = {
  // Foundation — near-black
  ivory: "#0A0A0C",
  ivoryWarm: "#0E0E11",
  ivoryDeep: "#141418",
  parchment: "#1A1A20",

  // Surfaces — layered charcoal / graphite
  surface: "#0A0A0C",
  surfaceWhite: "#141418",
  surfaceElevated: "#1A1A20",
  surfacePressed: "#242430",
  surfaceBorder: "rgba(255,255,255,0.06)",
  surfaceBorderStrong: "rgba(255,255,255,0.12)",

  // Backwards-compat aliases — hex for alpha-concat usage
  cosmicDepth: "#0A0A0C",
  cosmicSurface: "#0E0E11",
  cosmicSurfaceStrong: "#141418",
  cosmicVoid: "#0A0A0C",
  glassSurface: "#141418",
  glassSurfaceStrong: "#1A1A20",
  glassSurfaceHover: "#242430",
  glassBorder: "#262630",
  glassBorderStrong: "#32323E",
  glassGlow: "#2A2A3E",
  slate: "#141418",
  slateCard: "#1A1A20",
  slateBorder: "#262630",

  // Sandstone — warm accent (retained, desaturated slightly)
  sandstone: "#C8BBAA",
  sandstoneLight: "#D6CCB8",
  sandstoneDark: "#B0A290",
  sandstoneGlow: "rgba(200,187,170,0.14)",
  sandstoneSoft: "rgba(200,187,170,0.06)",

  // Warm Gray — secondary accent
  warmGray: "#7A7570",
  warmGrayLight: "#928D88",
  warmGrayMuted: "#5E5A55",
  warmGrayFaint: "#302C28",

  // Charcoal — deep emphasis
  charcoal: "#0A0A0C",
  charcoalLight: "#141418",
  charcoalMuted: "#242430",
  charcoalSoft: "rgba(255,255,255,0.03)",

  // Accent — blue-indigo (replaces lavender)
  lavender: "#6366F1",
  lavenderLight: "#818CF8",
  lavenderDark: "#4F46E5",
  lavenderGlow: "rgba(99,102,241,0.20)",
  lavenderSoft: "rgba(99,102,241,0.06)",

  // Primary accent — indigo / controlled violet
  indigo: "#6366F1",
  indigoLight: "#818CF8",
  indigoDark: "#4F46E5",
  indigoGlow: "rgba(99,102,241,0.22)",
  indigoSoft: "rgba(99,102,241,0.06)",

  // Text hierarchy — cool-white on dark
  textPrimary: "#EEEEF2",
  textSecondary: "#8E8E9A",
  textMuted: "#5A5A68",
  textGhost: "#32323E",

  // Semantic accents
  success: "#34D399",
  successGlow: "rgba(52,211,153,0.16)",
  warning: "#FBBF24",
  warningGlow: "rgba(251,191,36,0.16)",
  danger: "#F87171",
  dangerGlow: "rgba(248,113,113,0.16)",
  electric: "#818CF8",
  electricGlow: "rgba(129,140,248,0.16)",
  gold: "#F59E0B",
  goldGlow: "rgba(245,158,11,0.14)",

  // Difficulty
  easy: "#34D399",
  medium: "#FBBF24",
  hard: "#F87171",

  // Gradient tuples — dark + indigo accents
  gradientIndigo: ["#6366F1", "#4F46E5"] as const,
  gradientIndigoSoft: ["rgba(99,102,241,0.14)", "rgba(79,70,229,0.04)"] as const,
  gradientCard: ["#1A1A20", "#141418"] as const,
  gradientSurface: ["#0E0E11", "#0A0A0C"] as const,
  gradientSuccess: ["#34D399", "#10B981"] as const,
  gradientCosmic: ["#0A0A0C", "#0E0E11", "#141418"] as const,
  gradientHero: ["#0A0A0C", "#0C0C10", "#141418"] as const,
  gradientGlass: ["rgba(255,255,255,0.04)", "rgba(255,255,255,0.01)"] as const,
  gradientSandstone: ["#C8BBAA", "#B0A290"] as const,
  gradientSandstoneSoft: ["rgba(200,187,170,0.14)", "rgba(176,162,144,0.04)"] as const,
  gradientLavender: ["rgba(99,102,241,0.12)", "rgba(99,102,241,0.03)"] as const,
  gradientWarm: ["#0A0A0C", "#0E0E11", "#141418"] as const,
};

export default {
  palette,
  light: {
    text: palette.textPrimary,
    background: palette.surface,
    tint: palette.indigo,
    tabIconDefault: palette.textMuted,
    tabIconSelected: palette.indigo,
  },
};
