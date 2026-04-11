import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import Colors from "@/constants/colors";

interface Props {
  label: string;
  value: number;
  from?: number;
  color: string;
  size?: number;
  maxValue?: number;
  delay?: number;
  animated?: boolean;
}

export default function ScoreRing({
  label,
  value,
  color,
  size = 72,
  maxValue = 100,
}: Props) {
  const safeValue = typeof value === 'number' && !Number.isNaN(value) ? value : 0;
  const radius = (size - 8) / 2;
  const circumference = 2 * Math.PI * radius;
  const filled = circumference * (safeValue / maxValue);

  return (
    <View style={styles.container}>
      <Svg
        width={size}
        height={size}
        style={{ transform: [{ rotate: "-90deg" }] }}
      >
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={Colors.palette.slateBorder}
          strokeWidth={7}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={7}
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeLinecap="round"
          strokeDashoffset={circumference - filled}
        />
      </Svg>
      <View style={[styles.inner, { width: size, height: size }]}>
        <Text
          style={[styles.value, { color }]}
        >
          {Number.isInteger(safeValue) ? safeValue : safeValue.toFixed(1)}
        </Text>
      </View>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    gap: 6,
  },
  inner: {
    position: "absolute",
    top: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  value: {
    fontFamily: "Inter_700Bold",
    fontSize: 21,
    textShadowColor: "rgba(0,0,0,0.4)",
    textShadowRadius: 6,
    textShadowOffset: { width: 0, height: 1 },
  },
  label: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    color: Colors.palette.textSecondary,
    textAlign: "center",
  },
});
