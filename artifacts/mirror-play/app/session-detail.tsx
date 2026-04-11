import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import AnimatedPressable from "@/components/AnimatedPressable";
import MessageBubble from "@/components/MessageBubble";
import ScoreRing from "@/components/ScoreRing";
import ShareCard from "@/components/ShareCard";
import Colors from "@/constants/colors";
import { getApiUrl } from "@/lib/query-client";
import { authHeaders } from "@/lib/supabase";
import { captureAndShare } from "@/lib/share-utils";
import type { ChatMessage, Session } from "@/lib/types";

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function SessionDetailScreen() {
  const insets = useSafeAreaInsets();
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const shareCardRef = useRef<View>(null);
  const [sharing, setSharing] = useState(false);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  useEffect(() => {
    if (sessionId) fetchSession();
  }, [sessionId]);

  const handleShare = useCallback(async () => {
    setSharing(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      await captureAndShare(shareCardRef);
    } finally {
      setSharing(false);
    }
  }, []);

  const chatMessages: ChatMessage[] = useMemo(
    () => session?.messages.map((m, i) => ({ id: `t-${i}`, role: m.role, content: m.content })) ?? [],
    [session?.messages]
  );

  async function fetchSession() {
    try {
      setLoading(true);
      setError(false);
      const baseUrl = getApiUrl();
      const headers = await authHeaders();
      const res = await fetch(`${baseUrl}api/mirror-play/sessions/${encodeURIComponent(sessionId!)}`, { headers });
      if (!res.ok) throw new Error("Not found");
      const data: Session = await res.json();
      setSession(data);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <LinearGradient
        colors={[Colors.palette.cosmicDepth, Colors.palette.surface, Colors.palette.cosmicSurface]}
        style={styles.gradientBg}
      >
        <View style={[styles.container, styles.centered, { paddingTop: topPad }]}>
          <DetailSkeletonLoader />
        </View>
      </LinearGradient>
    );
  }

  if (error || !session) {
    return (
      <LinearGradient
        colors={[Colors.palette.cosmicDepth, Colors.palette.surface, Colors.palette.cosmicSurface]}
        style={styles.gradientBg}
      >
        <View style={[styles.container, { paddingTop: topPad }]}>
          <View style={styles.header}>
            <AnimatedPressable onPress={() => router.back()} style={styles.backBtn} scaleDown={0.9}>
              <Feather name="chevron-left" size={22} color={Colors.palette.textPrimary} />
            </AnimatedPressable>
            <Text style={styles.headerTitle}>Session Detail</Text>
            <View style={{ width: 36 }} />
          </View>
          <View style={styles.centered}>
            <Feather name="alert-circle" size={32} color={Colors.palette.textMuted} />
            <Text style={styles.errorText}>Session not found</Text>
          </View>
        </View>
      </LinearGradient>
    );
  }

  const fb = session.feedback as any;
  // Support both new format (overall/breakdown) and legacy (scores)
  const breakdown = fb?.breakdown ?? null;
  const overallNum = fb?.overall
    ? Math.round(fb.overall)
    : fb?.scores
      ? Math.round(((fb.scores.empathy ?? 0) + (fb.scores.clarity ?? 0) + (fb.scores.defensiveness ?? 0) + (fb.scores.effectiveness ?? 0)) / 4)
      : 0;
  const overall = overallNum > 0 ? String(overallNum) : "\u2014";
  const msgCount = session.messages.filter((m) => m.role === "user").length;

  // Extract key insight for share card
  const positives = fb?.feedback?.filter((f: any) => f.type === "positive") ?? [];
  const improvements = fb?.feedback?.filter((f: any) => f.type === "improvement") ?? [];
  const keyInsight = overallNum >= 70
    ? (positives[0]?.message ?? fb?.strengths?.[0] ?? "")
    : (improvements[0]?.message ?? fb?.improvements?.[0] ?? "");

  return (
    <LinearGradient
      colors={[Colors.palette.cosmicDepth, Colors.palette.surface, Colors.palette.cosmicSurface]}
      style={styles.gradientBg}
    >
      <View style={[styles.container, { paddingTop: topPad }]}>
      <View style={styles.header}>
        <AnimatedPressable onPress={() => router.back()} style={styles.backBtn} scaleDown={0.9}>
          <Feather name="chevron-left" size={22} color={Colors.palette.textPrimary} />
        </AnimatedPressable>
        <Text style={styles.headerTitle}>Session Detail</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: bottomPad + 24 }]}
      >
        <View style={styles.metaCard}>
          <View style={styles.metaLeft}>
            <Text style={styles.scenarioName}>{session.scenarioName}</Text>
            <Text style={styles.metaDate}>{formatDate(session.createdAt)}</Text>
            <Text style={styles.metaExchanges}>{msgCount} exchanges</Text>
          </View>
          <View style={styles.overallBadge}>
            <Text style={styles.overallValue}>{overall}</Text>
            <Text style={styles.overallLabel}>Score</Text>
          </View>
        </View>

        <View style={styles.sectionHeaderRow}>
          <Feather name="message-circle" size={16} color={Colors.palette.indigo} />
          <Text style={styles.sectionTitle}>Conversation</Text>
        </View>

            <View style={styles.transcriptCard}>
          {chatMessages.map((msg) => (
            <MessageBubble key={msg.id} message={msg} />
          ))}
        </View>

        {breakdown ? (
          <>
            <View style={styles.sectionHeaderRow}>
              <Feather name="bar-chart-2" size={16} color={Colors.palette.indigo} />
              <Text style={styles.sectionTitle}>Scores</Text>
            </View>

              <View style={styles.scoresRow}>
              <ScoreRing label="Clarity" value={breakdown.clarity ?? 0} color={Colors.palette.success} />
              <ScoreRing label="Control" value={breakdown.emotionalControl ?? 0} color={Colors.palette.warning} />
              <ScoreRing label="Assert" value={breakdown.assertiveness ?? 0} color={Colors.palette.indigo} />
              <ScoreRing label="Empathy" value={breakdown.empathy ?? 0} color={Colors.palette.indigoLight} />
              <ScoreRing label="Effective" value={breakdown.effectiveness ?? 0} color={Colors.palette.lavender} />
            </View>
          </>
        ) : fb?.scores ? (
          <>
            <View style={styles.sectionHeaderRow}>
              <Feather name="bar-chart-2" size={16} color={Colors.palette.indigo} />
              <Text style={styles.sectionTitle}>Scores</Text>
            </View>

            <View style={styles.scoresRow}>
              <ScoreRing label="Empathy" value={fb.scores.empathy} color={Colors.palette.indigo} maxValue={10} />
              <ScoreRing label="Clarity" value={fb.scores.clarity} color={Colors.palette.success} maxValue={10} />
              <ScoreRing label="Composure" value={fb.scores.defensiveness} color={Colors.palette.warning} maxValue={10} />
              <ScoreRing label="Effective" value={fb.scores.effectiveness} color={Colors.palette.indigoLight} maxValue={10} />
            </View>
          </>
        ) : null}

        {session.feedback?.summary && (
          <View style={styles.summaryCard}>
            <Text style={styles.summaryText}>{session.feedback.summary}</Text>
          </View>
        )}

        {positives.length > 0 ? (
          <FeedbackSection
            title="What you did well"
            icon="check-circle"
            color={Colors.palette.success}
            items={positives.map((f: any) => f.message)}
          />
        ) : fb?.strengths?.length > 0 ? (
          <FeedbackSection
            title="What you did well"
            icon="check-circle"
            color={Colors.palette.success}
            items={fb.strengths}
          />
        ) : null}

        {improvements.length > 0 ? (
          <FeedbackSection
            title="Areas to improve"
            icon="arrow-up-circle"
            color={Colors.palette.warning}
            items={improvements.map((f: any) => f.message)}
          />
        ) : fb?.improvements?.length > 0 ? (
          <FeedbackSection
            title="Areas to improve"
            icon="arrow-up-circle"
            color={Colors.palette.warning}
            items={fb.improvements}
          />
        ) : null}

        {fb?.suggestions?.length > 0 ? (
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Feather name="message-square" size={16} color={Colors.palette.indigoLight} />
              <Text style={styles.sectionTitle}>Try saying this instead</Text>
            </View>
            {fb.suggestions.map((s: any, i: number) => (
              <View key={i} style={styles.quoteItem}>
                <Text style={[styles.quoteText, { color: Colors.palette.textMuted }]}>{`\u274C "${s.original}"`}</Text>
                <Text style={styles.quoteText}>{`\u2705 "${s.improved}"`}</Text>
              </View>
            ))}
          </View>
        ) : fb?.suggestedResponses?.length > 0 ? (
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Feather name="message-square" size={16} color={Colors.palette.indigoLight} />
              <Text style={styles.sectionTitle}>Try saying this instead</Text>
            </View>
            {fb.suggestedResponses.map((item: string, i: number) => (
              <View key={i} style={styles.quoteItem}>
                <Text style={styles.quoteText}>"{item}"</Text>
              </View>
            ))}
          </View>
        ) : null}

        {(breakdown || fb?.scores) && (
          <AnimatedPressable
            onPress={handleShare}
            disabled={sharing}
            style={[
              styles.shareBtn,
              sharing && { opacity: 0.6 },
            ]}
            scaleDown={0.96}
            haptic
          >
            <Feather name="share" size={16} color="#FFF" />
            <Text style={styles.shareBtnText}>
              {sharing ? "Preparing..." : "Share Score Card"}
            </Text>
          </AnimatedPressable>
        )}

        <AnimatedPressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            router.push({
              pathname: "/session/[scenarioId]",
              params: {
                scenarioId: session.scenarioId,
                ...(breakdown ? { previousBreakdownJson: JSON.stringify(breakdown) } : {}),
              },
            });
          }}
          style={styles.tryAgainBtn}
          scaleDown={0.96}
        >
          <Feather name="rotate-ccw" size={16} color={Colors.palette.indigo} />
          <Text style={styles.tryAgainText}>Try Again</Text>
        </AnimatedPressable>
      </ScrollView>

      {breakdown && (
        <View style={styles.offscreen} pointerEvents="none">
          <View ref={shareCardRef} collapsable={false}>
            <ShareCard
              scenarioName={session.scenarioName}
              breakdown={breakdown}
              overall={overallNum}
              insight={keyInsight}
            />
          </View>
        </View>
      )}
      </View>
    </LinearGradient>
  );
}

function DetailSkeletonLoader() {
  return (
    <View style={{ width: "100%", paddingHorizontal: 20, gap: 16 }}>
      <View style={[styles.metaCard, { opacity: 0.5 }]}>
        <View style={{ flex: 1, gap: 8 }}>
          <View style={{ width: "70%", height: 18, borderRadius: 6, backgroundColor: Colors.palette.glassSurface }} />
          <View style={{ width: "50%", height: 14, borderRadius: 4, backgroundColor: Colors.palette.glassSurface }} />
        </View>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: Colors.palette.glassSurface }} />
      </View>
      <View style={{ opacity: 0.5, backgroundColor: `${Colors.palette.glassSurface}D8`, borderRadius: 20, height: 200, borderWidth: 1, borderColor: Colors.palette.glassBorder }} />
    </View>
  );
}

function FeedbackSection({
  title,
  icon,
  color,
  items,
}: {
  title: string;
  icon: string;
  color: string;
  items: string[];
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeaderRow}>
        <Feather name={icon as "check-circle"} size={16} color={color} />
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {items.map((item, i) => (
        <View key={i} style={styles.bulletItem}>
          <View style={[styles.bullet, { backgroundColor: color }]} />
          <Text style={styles.bulletText}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  gradientBg: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurface,
    marginHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    marginTop: 8,
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: Colors.palette.textPrimary,
  },
  errorText: {
    fontFamily: "Inter_500Medium",
    fontSize: 15,
    color: Colors.palette.textSecondary,
  },
  content: {
    padding: 20,
    gap: 16,
  },
  metaCard: {
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 20,
    padding: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
  },
  metaLeft: {
    flex: 1,
    gap: 4,
  },
  scenarioName: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    color: Colors.palette.textPrimary,
  },
  metaDate: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.textSecondary,
  },
  metaExchanges: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.textMuted,
  },
  overallBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 3,
    borderColor: Colors.palette.indigo,
    alignItems: "center",
    justifyContent: "center",
  },
  overallValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    color: Colors.palette.indigo,
  },
  overallLabel: {
    fontFamily: "Inter_400Regular",
    fontSize: 10,
    color: Colors.palette.textSecondary,
    marginTop: -2,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sectionTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.textPrimary,
  },
  transcriptCard: {
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 20,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
  },
  scoresRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
  },
  summaryCard: {
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    borderLeftWidth: 3,
    borderLeftColor: Colors.palette.indigo,
  },
  summaryText: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.palette.textSecondary,
    lineHeight: 22,
  },
  section: {
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 16,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
  },
  bulletItem: {
    flexDirection: "row",
    gap: 10,
    alignItems: "flex-start",
  },
  bullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 7,
    flexShrink: 0,
  },
  bulletText: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.textSecondary,
    lineHeight: 20,
    flex: 1,
  },
  quoteItem: {
    backgroundColor: `${Colors.palette.glassSurface}CC`,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
  },
  quoteText: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.textSecondary,
    lineHeight: 20,
    fontStyle: "italic",
  },
  shareBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.palette.indigo,
    borderRadius: 16,
    paddingVertical: 14,
    marginTop: 8,
    shadowColor: "#000",
    shadowOpacity: 0.22,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 16,
    elevation: 6,
  },
  shareBtnText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: Colors.palette.textPrimary,
  },
  offscreen: {
    position: "absolute",
    left: -9999,
    top: 0,
    opacity: 1,
  },
  tryAgainBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.palette.indigo + "22",
    borderWidth: 1,
    borderColor: Colors.palette.indigo + "44",
    borderRadius: 16,
    paddingVertical: 16,
    marginTop: 8,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 10,
    elevation: 3,
  },
  tryAgainText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: Colors.palette.indigo,
  },
});


