const palette = {
  indigo: "#5B5FEF",
  indigoLight: "#7B7FF5",
  indigoDark: "#3D40D4",
  slate: "#1A1B2E",
  slateCard: "#242541",
  slateBorder: "#2E2F52",
  surface: "#12131F",
  textPrimary: "#EEEEF8",
  textSecondary: "#9898B8",
  textMuted: "#5E5E88",
  success: "#34C77B",
  warning: "#F6A623",
  danger: "#FF5C6C",
  easy: "#34C77B",
  medium: "#F6A623",
  hard: "#FF5C6C",

  gradientIndigo: ["#5B5FEF", "#3D40D4"] as const,
  gradientCard: ["#2A2B4A", "#242541"] as const,
  gradientSurface: ["#181930", "#12131F"] as const,
  gradientSuccess: ["#34C77B", "#28A366"] as const,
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
