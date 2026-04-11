import React, { useCallback, useState } from "react";
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import Animated, { FadeInDown } from "react-native-reanimated";
import AnimatedPressable from "@/components/AnimatedPressable";
import Colors from "@/constants/colors";
import { getApiUrl } from "@/lib/query-client";
import { authHeaders } from "@/lib/supabase";
import type { Session } from "@/lib/types";

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function scoreColor(score: number) {
  if (score >= 75) return Colors.palette.success;
  if (score >= 50) return Colors.palette.warning;
  return Colors.palette.danger;
}

export default function HistoryScreen() {
  const insets = useSafeAreaInsets();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      fetchSessions();
    }, [])
  );

  async function fetchSessions() {
    try {
      setLoading(true);
      const baseUrl = getApiUrl();
      const headers = await authHeaders();
      const res = await fetch(`${baseUrl}api/mirror-play/sessions`, { headers });
      const data = await res.json();
      setSessions(data);
    } catch {
      setSessions([]);
    } finally {
      setLoading(false);
    }
  }

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  return (
    <LinearGradient
      colors={[Colors.palette.cosmicDepth, Colors.palette.surface, Colors.palette.cosmicSurface]}
      style={styles.gradientBg}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
    <View style={[styles.container, { paddingTop: topPad }]}>
      <View style={styles.header}>
        <AnimatedPressable
          onPress={() => {
            Haptics.selectionAsync();
            router.back();
          }}
          style={styles.backBtn}
          scaleDown={0.9}
        >
          <Feather name="chevron-left" size={22} color={Colors.palette.textPrimary} />
        </AnimatedPressable>
        <Text style={styles.headerTitle}>Past Sessions</Text>
        <View style={{ width: 36 }} />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <HistorySkeletonLoader />
        </View>
      ) : sessions.length === 0 ? (
        <View style={styles.centered}>
          <View style={styles.emptyIcon}>
            <Feather name="clock" size={28} color={Colors.palette.textMuted} />
          </View>
          <Text style={styles.emptyTitle}>No sessions yet</Text>
          <Text style={styles.emptySubtitle}>
            Complete a conversation to see your feedback history here.
          </Text>
          <AnimatedPressable
            onPress={() => router.back()}
            style={styles.startBtn}
            scaleDown={0.96}
          >
            <Text style={styles.startBtnText}>Start Practicing</Text>
          </AnimatedPressable>
        </View>
      ) : (
        <FlatList
          data={sessions}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.list, { paddingBottom: bottomPad + 20 }]}
          showsVerticalScrollIndicator={false}
          renderItem={({ item, index }) => {
            const fb = item.feedback as any;
            const overall = fb?.overall
              ? Math.round(fb.overall)
              : fb?.scores
                ? Math.round(((fb.scores.empathy ?? 0) + (fb.scores.clarity ?? 0) + (fb.scores.defensiveness ?? 0) + (fb.scores.effectiveness ?? 0)) / 4)
                : 0;
            const color = scoreColor(overall);
            const msgCount = item.messages.filter((m) => m.role === "user").length;

            return (
              <Animated.View entering={FadeInDown.delay(index * 40).duration(300).springify().damping(18)}>
              <AnimatedPressable
                onPress={() => {
                  Haptics.selectionAsync();
                  router.push({
                    pathname: "/session-detail",
                    params: { sessionId: item.id },
                  });
                }}
                style={styles.sessionCard}
                scaleDown={0.98}
              >
                <View style={styles.sessionLeft}>
                  <View style={[styles.scoreCircle, { borderColor: color }]}>
                    <Text style={[styles.scoreValue, { color }]}>{overall}</Text>
                  </View>
                </View>
                <View style={styles.sessionMid}>
                  <Text style={styles.sessionName} numberOfLines={1}>
                    {item.scenarioName}
                  </Text>
                  <Text style={styles.sessionMeta}>
                    {msgCount} exchanges · {formatDate(item.createdAt)}
                  </Text>
                </View>
                <Feather
                  name="chevron-right"
                  size={16}
                  color={Colors.palette.textMuted}
                />
              </AnimatedPressable>
              </Animated.View>
            );
          }}
        />
      )}
    </View>
    </LinearGradient>
  );
}

function HistorySkeletonLoader() {
  return (
    <View style={{ width: "100%", paddingHorizontal: 20, gap: 10 }}>
      {[0, 1, 2, 3].map((i) => (
        <View
          key={i}
          style={[styles.sessionCard, { opacity: 0.5 }]}
        >
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: Colors.palette.slateBorder }} />
          <View style={{ flex: 1, gap: 6 }}>
            <View style={{ width: "70%", height: 14, borderRadius: 4, backgroundColor: Colors.palette.slateBorder }} />
            <View style={{ width: "50%", height: 12, borderRadius: 4, backgroundColor: Colors.palette.slateBorder }} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  gradientBg: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: Colors.palette.cosmicSurface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.palette.glassBorder,
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: Colors.palette.glassSurface,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
  },
  headerTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: Colors.palette.textPrimary,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 32,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    borderColor: Colors.palette.glassBorder,
    borderWidth: 1,
    backgroundColor: Colors.palette.glassSurface,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  emptyTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 18,
    color: Colors.palette.textPrimary,
  },
  emptySubtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.palette.textSecondary,
    textAlign: "center",
    lineHeight: 21,
  },
  startBtn: {
    paddingHorizontal: 28,
    paddingVertical: 14,
    backgroundColor: Colors.palette.indigo,
    borderRadius: 18,
    marginTop: 4,
    shadowColor: Colors.palette.indigo,
    shadowOpacity: 0.45,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 20,
    elevation: 8,
  },
  startBtnText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.textPrimary,
  },
  list: {
    padding: 20,
    gap: 10,
  },
  sessionCard: {
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 20,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 20,
    elevation: 5,
  },
  sessionCardPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.99 }],
  },
  sessionLeft: {
    flexShrink: 0,
  },
  scoreCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2.5,
    alignItems: "center",
    justifyContent: "center",
  },
  scoreValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
  },
  sessionMid: {
    flex: 1,
    gap: 3,
  },
  sessionName: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: Colors.palette.textPrimary,
  },
  sessionMeta: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.textSecondary,
  },
});

