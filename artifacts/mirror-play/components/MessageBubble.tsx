import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeInLeft, FadeInRight } from "react-native-reanimated";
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
        <Text style={[styles.text, isUser ? styles.textUser : styles.textAssistant]}>
          {message.content}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: 16,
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
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
  },
  bubbleUser: {
    backgroundColor: Colors.palette.indigo,
    borderBottomRightRadius: 4,
  },
  bubbleAssistant: {
    backgroundColor: Colors.palette.slateCard,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
    borderBottomLeftRadius: 4,
  },
  text: {
    fontSize: 15,
    lineHeight: 22,
  },
  textUser: {
    fontFamily: "Inter_400Regular",
    color: "#FFFFFF",
  },
  textAssistant: {
    fontFamily: "Inter_400Regular",
    color: Colors.palette.textPrimary,
  },
});
