import React from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import AnimatedPressable from "@/components/AnimatedPressable";
import Colors from "@/constants/colors";

interface CommunityFilterChipsProps {
  filters: readonly string[];
  selected: string;
  onSelect: (value: string) => void;
}

export default function CommunityFilterChips({
  filters,
  selected,
  onSelect,
}: CommunityFilterChipsProps) {
  return (
    <FlatList
      data={filters}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.list}
      keyExtractor={(item) => item}
      renderItem={({ item, index }) => {
        const active = item === selected;
        return (
          <AnimatedPressable
            onPress={() => onSelect(item)}
            style={[
              styles.chip,
              active && styles.chipActive,
              index === 0 ? styles.firstChip : null,
            ]}
            scaleDown={0.96}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{item}</Text>
          </AnimatedPressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  list: {
    paddingHorizontal: 1,
    paddingBottom: 8,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurface,
  },
  chipActive: {
    backgroundColor: Colors.palette.sandstone + "18",
    borderColor: Colors.palette.sandstone + "66",
    shadowColor: Colors.palette.sandstone,
    shadowOpacity: 0.35,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 16,
    elevation: 4,
  },
  firstChip: {
    marginLeft: 4,
  },
  chipText: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.palette.textSecondary,
  },
  chipTextActive: {
    color: Colors.palette.sandstone,
  },
});
