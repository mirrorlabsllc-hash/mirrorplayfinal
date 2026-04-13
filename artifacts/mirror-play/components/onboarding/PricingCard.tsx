import React from "react";
import { Text, View } from "react-native";

import { funnelStyles as styles } from "@/components/onboarding/styles";

export function PricingCard({
  title,
  price,
  note,
  badge,
  selected,
}: {
  title: string;
  price: string;
  note: string;
  badge?: string;
  selected?: boolean;
}) {
  return (
    <View style={[styles.pricingCard, selected && styles.pricingCardSelected]}>
      <View style={styles.pricingHeaderRow}>
        <Text style={styles.pricingTitle}>{title}</Text>
        {badge ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badge}</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.pricingPrice}>{price}</Text>
      <Text style={styles.pricingNote}>{note}</Text>
    </View>
  );
}
