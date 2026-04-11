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
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    overflow: "hidden",
  },
  bubbleUser: {
    backgroundColor: Colors.palette.indigo,
    borderBottomRightRadius: 6,
    borderColor: Colors.palette.indigo + "44",
    shadowColor: Colors.palette.indigo,
    shadowOpacity: 0.45,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 20,
    elevation: 8,
  },
  bubbleAssistant: {
    borderWidth: 1,
    borderColor: Colors.palette.glassBorderStrong,
    borderBottomLeftRadius: 6,
    shadowColor: Colors.palette.indigo,
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 14,
    elevation: 3,
  },
  gloss: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  glossUser: {
    opacity: 0.14,
  },
  glossAssistant: {
    opacity: 0.04,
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
