import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import AnimatedPressable from "@/components/AnimatedPressable";
import Colors from "@/constants/colors";

interface CommunityHeaderProps {
  title: string;
  subtitle: string;
  onSearchPress?: () => void;
  onFilterPress?: () => void;
}

export default function CommunityHeader({
  title,
  subtitle,
  onSearchPress,
  onFilterPress,
}: CommunityHeaderProps) {
  return (
    <View style={styles.wrapper}>
      <View>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>
      <View style={styles.actions}>
        <AnimatedPressable
          onPress={() => onSearchPress?.()}
          style={styles.iconBtn}
          scaleDown={0.92}
          accessibilityLabel="Search community"
        >
          <Feather name="search" size={17} color={Colors.palette.textSecondary} />
        </AnimatedPressable>
        <AnimatedPressable
          onPress={() => onFilterPress?.()}
          style={styles.iconBtn}
          scaleDown={0.92}
          accessibilityLabel="Open filters"
        >
          <Feather name="sliders" size={17} color={Colors.palette.textSecondary} />
        </AnimatedPressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginHorizontal: 0,
    paddingBottom: 12,
    paddingTop: 4,
    marginBottom: 4,
  },
  title: {
    fontFamily: "Inter_700Bold",
    fontSize: 26,
    color: Colors.palette.textPrimary,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.textSecondary,
    marginTop: 4,
  },
  actions: {
    position: "absolute",
    top: 4,
    right: 0,
    flexDirection: "row",
    gap: 8,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: Colors.palette.glassSurface,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    alignItems: "center",
    justifyContent: "center",
  },
});
