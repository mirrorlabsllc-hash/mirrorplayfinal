import React from "react";
import { Modal, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import AnimatedPressable from "@/components/AnimatedPressable";
import Colors from "@/constants/colors";

type PremiumModalVariant = "reply" | "post" | "save" | "thread";

interface PremiumActionModalProps {
  visible: boolean;
  variant: PremiumModalVariant;
  onPrimary: () => void;
  onSecondary: () => void;
  title?: string;
  body?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
}

const MODAL_COPY = {
  reply: {
    title: "Join the conversation",
    body: "Premium members can reply, react, save discussions, and take part in the full community.",
    primaryLabel: "Unlock to Reply",
    secondaryLabel: "Cancel",
  },
  post: {
    title: "Start your own conversation",
    body: "Premium unlocks posting, replies, and full access to the community.",
    primaryLabel: "Unlock Posting",
    secondaryLabel: "Back",
  },
  save: {
    title: "Save this discussion",
    body: "Premium members can save conversations and come back to them anytime.",
    primaryLabel: "Unlock Saves",
    secondaryLabel: "Not Now",
  },
  thread: {
    title: "This conversation keeps going",
    body: "You’ve reached the free preview. Unlock Premium to read the full thread, see every reply, and access deeper community discussions.",
    primaryLabel: "See Full Thread",
    secondaryLabel: "Maybe Later",
  },
};

export default function PremiumActionModal({
  visible,
  variant,
  onPrimary,
  onSecondary,
  title,
  body,
  primaryLabel,
  secondaryLabel,
}: PremiumActionModalProps) {
  const fallback = MODAL_COPY[variant];
  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onSecondary}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Feather name="lock" size={22} color={Colors.palette.sandstone} />
          <Text style={styles.title}>{title ?? fallback.title}</Text>
          <Text style={styles.body}>{body ?? fallback.body}</Text>
          <View style={styles.actions}>
            <AnimatedPressable onPress={onPrimary} style={styles.primary} scaleDown={0.94}>
              <Text style={styles.primaryText}>{primaryLabel ?? fallback.primaryLabel}</Text>
            </AnimatedPressable>
            <AnimatedPressable onPress={onSecondary} style={styles.secondary} scaleDown={0.94}>
              <Text style={styles.secondaryText}>{secondaryLabel ?? fallback.secondaryLabel}</Text>
            </AnimatedPressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.72)",
    alignItems: "center",
    justifyContent: "center",
    padding: 22,
  },
  sheet: {
    width: "100%",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurfaceStrong,
    padding: 20,
    gap: 12,
  },
  title: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    color: Colors.palette.textPrimary,
  },
  body: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.textSecondary,
    lineHeight: 20,
  },
  actions: {
    marginTop: 4,
    gap: 10,
  },
  primary: {
    backgroundColor: Colors.palette.sandstone,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.palette.sandstone + "88",
  },
  primaryText: {
    fontFamily: "Inter_700Bold",
    color: Colors.palette.cosmicDepth,
  },
  secondary: {
    alignItems: "center",
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    borderRadius: 14,
  },
  secondaryText: {
    fontFamily: "Inter_600SemiBold",
    color: Colors.palette.textMuted,
  },
});
