const palette = {
  // Foundation — deep warm dark
  ivory: "#0D0D0F",
  ivoryWarm: "#131316",
  ivoryDeep: "#1A1A1F",
  parchment: "#222228",

  // Surfaces — layered dark
  surface: "#0D0D0F",
  surfaceWhite: "#18181C",
  surfaceElevated: "#1E1E24",
  surfacePressed: "#2A2A32",
  surfaceBorder: "rgba(255,255,255,0.06)",
  surfaceBorderStrong: "rgba(255,255,255,0.12)",

  // Backwards-compat aliases for old glass* / cosmic* / slate* tokens
  // NOTE: glass* must stay hex — many files concat hex alpha (e.g. glassSurface + "E8")
  cosmicDepth: "#0D0D0F",
  cosmicSurface: "#131316",
  cosmicSurfaceStrong: "#1A1A1F",
  cosmicVoid: "#0D0D0F",
  glassSurface: "#18181C",
  glassSurfaceStrong: "#222228",
  glassSurfaceHover: "#2A2A32",
  glassBorder: "#2C2C34",
  glassBorderStrong: "#3A3A44",
  glassGlow: "#3D3550",
  slate: "#18181C",
  slateCard: "#1E1E24",
  slateBorder: "#2C2C34",

  // Sandstone — primary warm accent
  sandstone: "#D8CBB0",
  sandstoneLight: "#E5DBC5",
  sandstoneDark: "#C4B497",
  sandstoneGlow: "rgba(216,203,176,0.18)",
  sandstoneSoft: "rgba(216,203,176,0.08)",

  // Warm Gray — secondary accent
  warmGray: "#8A8279",
  warmGrayLight: "#A39B92",
  warmGrayMuted: "#6E675F",
  warmGrayFaint: "#3A3632",

  // Charcoal — deep emphasis
  charcoal: "#0D0D0F",
  charcoalLight: "#18181C",
  charcoalMuted: "#2A2A32",
  charcoalSoft: "rgba(255,255,255,0.04)",

  // Desaturated Lavender — feature accent
  lavender: "#C4B8D3",
  lavenderLight: "#D6CDE3",
  lavenderDark: "#A898BF",
  lavenderGlow: "rgba(196,184,211,0.20)",
  lavenderSoft: "rgba(196,184,211,0.08)",

  // Backwards-compat: old indigo → lavender mapping
  indigo: "#A898BF",
  indigoLight: "#C4B8D3",
  indigoDark: "#8E7DA8",
  indigoGlow: "rgba(196,184,211,0.20)",
  indigoSoft: "rgba(196,184,211,0.08)",

  // Text hierarchy — light-on-dark
  textPrimary: "#F0EDE8",
  textSecondary: "#9A9490",
  textMuted: "#6E675F",
  textGhost: "#3A3632",

  // Semantic accents — vivid on dark
  success: "#5FBF7E",
  successGlow: "rgba(95,191,126,0.16)",
  warning: "#E0AD4A",
  warningGlow: "rgba(224,173,74,0.16)",
  danger: "#D65B66",
  dangerGlow: "rgba(214,91,102,0.16)",
  electric: "#9A96D4",
  electricGlow: "rgba(154,150,212,0.16)",
  gold: "#D4B44E",
  goldGlow: "rgba(212,180,78,0.14)",

  // Difficulty
  easy: "#5FBF7E",
  medium: "#E0AD4A",
  hard: "#D65B66",

  // Gradient tuples — dark premium
  gradientIndigo: ["#C4B8D3", "#A898BF"] as const,
  gradientIndigoSoft: ["rgba(196,184,211,0.14)", "rgba(168,152,191,0.04)"] as const,
  gradientCard: ["#1E1E24", "#18181C"] as const,
  gradientSurface: ["#131316", "#0D0D0F"] as const,
  gradientSuccess: ["#5FBF7E", "#4CA96A"] as const,
  gradientCosmic: ["#0D0D0F", "#131316", "#1A1A1F"] as const,
  gradientHero: ["#0D0D0F", "#111114", "#1A1A1F"] as const,
  gradientGlass: ["rgba(255,255,255,0.04)", "rgba(255,255,255,0.01)"] as const,
  gradientSandstone: ["#D8CBB0", "#C4B497"] as const,
  gradientSandstoneSoft: ["rgba(216,203,176,0.14)", "rgba(196,180,151,0.04)"] as const,
  gradientLavender: ["rgba(196,184,211,0.12)", "rgba(196,184,211,0.03)"] as const,
  gradientWarm: ["#0D0D0F", "#131316", "#1A1A1F"] as const,
};

export default {
  palette,
  light: {
    text: palette.textPrimary,
    background: palette.surface,
    tint: palette.lavender,
    tabIconDefault: palette.textMuted,
    tabIconSelected: palette.lavender,
  },
};
