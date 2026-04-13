import appJson from "./app.json";

const baseConfig = appJson.expo ?? {};

export default {
  ...appJson,
  expo: {
    ...baseConfig,
    scheme: baseConfig.scheme ?? "mirror-play",
    extra: {
      ...baseConfig.extra,
      supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? "",
      supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "",
    },
  },
};
