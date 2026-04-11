import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeInLeft, FadeInRight } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import Colors from "@/constants/colors";
import type { ChatMessage } from "@/lib/types";

interface Props {
  message: ChatMessage;
  animated?: boolean;
  delay?: number;
}

export default function MessageBubble({ message }: Props) {
  const isUser = message.role === "user";
  const entering = isUser
    ? FadeInRight.duration(250).springify().damping(18).stiffness(140)
    : FadeInLeft.duration(250).springify().damping(18).stiffness(140);

  return (
    <Animated.View
      entering={entering}
      style={[styles.wrapper, isUser ? styles.wrapperUser : styles.wrapperAssistant]}
    >
      <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAssistant]}>
        <LinearGradient
          colors={
            isUser
              ? [Colors.palette.indigo, Colors.palette.indigoDark]
              : [Colors.palette.glassSurface, Colors.palette.glassSurfaceStrong, Colors.palette.glassSurface]
          }
          style={StyleSheet.absoluteFill}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        />
        <View style={[styles.gloss, isUser ? styles.glossUser : styles.glossAssistant]} />
        <Text style={[styles.text, isUser ? styles.textUser : styles.textAssistant]}>
          {message.content}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: 12,
    paddingVertical: 3,
  },
  wrapperUser: {
    alignItems: "flex-end",
  },
  wrapperAssistant: {
    alignItems: "flex-start",
  },
  bubble: {
    maxWidth: "82%",
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    overflow: "hidden",
  },
  bubbleUser: {
    backgroundColor: Colors.palette.indigo,
    borderBottomRightRadius: 4,
    borderColor: Colors.palette.indigo + "66",
    shadowColor: Colors.palette.indigo,
    shadowOpacity: 0.35,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 16,
    elevation: 6,
  },
  bubbleAssistant: {
    borderWidth: 1,
    borderColor: Colors.palette.glassBorderStrong,
    borderBottomLeftRadius: 4,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 2,
  },
  gloss: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  glossUser: {
    opacity: 0.12,
  },
  glossAssistant: {
    opacity: 0.06,
  },
  text: {
    fontSize: 15,
    lineHeight: 22,
  },
  textUser: {
    fontFamily: "Inter_400Regular",
    color: Colors.palette.textPrimary,
  },
  textAssistant: {
    fontFamily: "Inter_400Regular",
    color: Colors.palette.textPrimary,
  },
});
