import React, { useState } from "react";
import { ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import AnimatedPressable from "@/components/AnimatedPressable";
import Colors from "@/constants/colors";

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const [fontSize, setFontSize] = useState(16);
  const [highContrast, setHighContrast] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  const fontSizes = [12, 14, 16, 18, 20, 24];

  return (
    <LinearGradient
      colors={[Colors.palette.cosmicDepth, Colors.palette.cosmicSurface]}
      style={styles.gradientBg}
    >
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <AnimatedPressable
          onPress={() => {
            Haptics.selectionAsync();
            router.back();
          }}
          scaleDown={0.9}
        >
          <Feather name="arrow-left" size={22} color={Colors.palette.textSecondary} />
        </AnimatedPressable>
        <Text style={styles.headerTitle}>Settings</Text>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Accessibility section */}
        <Animated.View entering={FadeInDown.delay(50).duration(300).springify().damping(18)}>
          <Text style={styles.sectionTitle}>Accessibility</Text>
          <View style={styles.card}>
            <View style={styles.row}>
              <View style={styles.labelCol}>
                <Text style={styles.label}>Font Size</Text>
                <Text style={styles.labelSub}>{fontSize}px</Text>
              </View>
              <View style={styles.fontSizeRow}>
                {fontSizes.map((s) => (
                  <TouchableOpacity
                    key={s}
                    onPress={() => {
                      Haptics.selectionAsync();
                      setFontSize(s);
                    }}
                    style={[
                      styles.fontSizeBtn,
                      fontSize === s && styles.fontSizeBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.fontSizeBtnText,
                        fontSize === s && styles.fontSizeBtnTextActive,
                      ]}
                    >
                      {s}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <View style={styles.divider} />

            <View style={styles.row}>
              <View style={styles.labelCol}>
                <Text style={styles.label}>High Contrast</Text>
                <Text style={styles.labelSub}>Increase text and border contrast</Text>
              </View>
              <Switch
                value={highContrast}
                onValueChange={setHighContrast}
                trackColor={{
                  false: Colors.palette.slateBorder,
                  true: Colors.palette.indigo + "88",
                }}
                thumbColor={highContrast ? Colors.palette.indigo : Colors.palette.textSecondary}
              />
            </View>
            <View style={styles.divider} />

            <View style={styles.row}>
              <View style={styles.labelCol}>
                <Text style={styles.label}>Reduce Motion</Text>
                <Text style={styles.labelSub}>Tone down animations</Text>
              </View>
              <Switch
                value={reduceMotion}
                onValueChange={setReduceMotion}
                trackColor={{
                  false: Colors.palette.slateBorder,
                  true: Colors.palette.indigo + "88",
                }}
                thumbColor={reduceMotion ? Colors.palette.indigo : Colors.palette.textSecondary}
              />
            </View>
          </View>
        </Animated.View>

        {/* Legal section */}
        <Animated.View entering={FadeInDown.delay(150).duration(300).springify().damping(18)}>
          <Text style={styles.sectionTitle}>Legal</Text>
          <View style={styles.card}>
            <AnimatedPressable
              onPress={() => {
                Haptics.selectionAsync();
                router.push("/legal" as Parameters<typeof router.push>[0]);
              }}
              scaleDown={0.97}
            >
              <View style={styles.linkRow}>
                <Feather name="file-text" size={18} color={Colors.palette.textSecondary} />
                <Text style={styles.linkLabel}>Privacy Policy &amp; FAQ</Text>
                <Feather name="chevron-right" size={18} color={Colors.palette.textSecondary} />
              </View>
            </AnimatedPressable>
          </View>
        </Animated.View>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradientBg: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurface + "80",
  },
  headerTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    color: Colors.palette.textPrimary,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
    gap: 24,
  },
  sectionTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    color: Colors.palette.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  card: {
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 48,
  },
  labelCol: {
    flex: 1,
    marginRight: 12,
  },
  label: {
    fontFamily: "Inter_500Medium",
    fontSize: 15,
    color: Colors.palette.textPrimary,
  },
  labelSub: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.textSecondary,
    marginTop: 2,
  },
  slider: {
    width: 140,
    height: 36,
  },
  fontSizeRow: {
    flexDirection: "row",
    gap: 6,
  },
  fontSizeBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: Colors.palette.glassSurface,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  fontSizeBtnActive: {
    backgroundColor: Colors.palette.indigo + "22",
    borderColor: Colors.palette.indigo + "66",
  },
  fontSizeBtnText: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.palette.textSecondary,
  },
  fontSizeBtnTextActive: {
    color: Colors.palette.indigo,
    fontFamily: "Inter_600SemiBold",
  },
  divider: {
    height: 1,
    backgroundColor: Colors.palette.glassBorder,
    marginVertical: 4,
  },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 4,
  },
  linkLabel: {
    flex: 1,
    fontFamily: "Inter_500Medium",
    fontSize: 15,
    color: Colors.palette.textPrimary,
  },
});
