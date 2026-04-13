import React, { useCallback, useState } from "react";
import { FlatList, Platform, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import AnimatedPressable from "@/components/AnimatedPressable";
import Colors from "@/constants/colors";
import { COMMUNITY_ROOMS } from "@/lib/community-data";
import {
  buildCommunityCapabilities,
  resolveCommunityCapabilitiesFromProfile,
  type CommunityCapabilities,
} from "@/lib/community-access";
import { trackCommunityEvent } from "@/lib/community-analytics";
import PremiumActionModal from "@/components/community/PremiumActionModal";
import TopicRoomCard from "@/components/community/TopicRoomCard";

interface RoomGateState {
  visible: boolean;
  source?: string;
}

export default function TopicRoomsScreen() {
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const [capabilities, setCapabilities] = useState<CommunityCapabilities>(() =>
    buildCommunityCapabilities(false),
  );
  const [gateOpen, setGateOpen] = useState<RoomGateState>({ visible: false });

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      async function resolveAccess() {
        const resolved = await resolveCommunityCapabilitiesFromProfile();
        if (isActive) {
          setCapabilities(resolved);
        }
      }
      void resolveAccess();
      return () => {
        isActive = false;
      };
    }, []),
  );

  function openPremiumPaywall(source: string) {
    trackCommunityEvent("community_upgrade_cta_clicked", { source });
    Haptics.selectionAsync();
    router.push({
      pathname: "/paywall",
      params: {
        source: "community-room",
        context: source,
      },
    });
  }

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
            haptic
          >
            <Feather name="arrow-left" size={20} color={Colors.palette.textSecondary} />
          </AnimatedPressable>
          <Text style={styles.headerTitle}>Topic Rooms</Text>
          <View style={{ width: 40 }} />
        </View>

        <Text style={styles.heroCopy}>
          Join focused rooms to train for specific conversation zones.
        </Text>

        <FlatList
          data={COMMUNITY_ROOMS}
          keyExtractor={(room) => room.id}
          contentContainerStyle={[styles.listContent, { paddingBottom: bottomPad + 22 }]}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <TopicRoomCard
              room={item}
              onEnter={() => {
                if (capabilities.canAccessRooms) {
                  router.push({
                    pathname: "/community/thread/[id]",
                    params: { id: item.featuredThreadId },
                  });
                  return;
                }

                trackCommunityEvent("community_room_gate_opened", {
                  source: "topic-room",
                  roomId: item.id,
                });
                setGateOpen({
                  visible: true,
                  source: item.id,
                });
              }}
            />
          )}
          ItemSeparatorComponent={() => <View style={styles.sep} />}
        />
      </View>

      <PremiumActionModal
        visible={gateOpen.visible}
        variant="thread"
        title="This room is Premium"
        body="Topic rooms are available with Premium. Upgrade to enter and review focused discussion threads."
        primaryLabel="Unlock Premium"
        secondaryLabel="Maybe Later"
        onPrimary={() => {
          openPremiumPaywall(`room-${gateOpen.source}`);
          setGateOpen({ visible: false });
        }}
        onSecondary={() => {
          Haptics.selectionAsync();
          setGateOpen({ visible: false });
        }}
      />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradientBg: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.palette.glassSurface,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontFamily: "Inter_700Bold",
    color: Colors.palette.textPrimary,
    fontSize: 18,
  },
  heroCopy: {
    marginHorizontal: 20,
    marginBottom: 12,
    color: Colors.palette.textSecondary,
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    lineHeight: 18,
  },
  listContent: {
    paddingHorizontal: 20,
    gap: 10,
  },
  sep: {
    height: 8,
  },
});
