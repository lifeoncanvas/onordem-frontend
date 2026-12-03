/**
 * Another person's public profile: who they are, their counts, a Follow button,
 * and the tributes they've shared publicly.
 */
import React, { useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AppFonts, Layout, Palette, SystemColors, TextStyles } from "@/constants/theme";
import { followService } from "@/services/followService";
import { api } from "@/services/api";
import FollowButton, { useIsFollowing } from "@/components/FollowButton";
import MemoryCollage from "@/components/home/MemoryCollage";

const CONTENT_MAX_WIDTH = 760;

function formatCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 10_000) return `${Math.round(n / 1000)}K`;
  if (n >= 1_000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  return String(n);
}

export default function PersonProfileScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const personId = Array.isArray(id) ? id[0] : id ?? "";

  // Follow state as an explicit input, so the follower count recomputes
  // (the React Compiler would otherwise cache a plain service call).
  const isFollowing = useIsFollowing(personId);

  const [isAppreciating, setIsAppreciating] = useState(false);
  const [hasAppreciated, setHasAppreciated] = useState(false);
  const [appreciationNotice, setAppreciationNotice] = useState<string | null>(null);

  const person = followService.getPerson(personId);
  const tributes = person ? followService.getPersonTributes(person.id) : [];

  const handleAppreciate = async () => {
    if (!person || isAppreciating) return;
    setIsAppreciating(true);
    setAppreciationNotice(null);

    try {
      const res = await api.users.appreciate(person.id);
      setHasAppreciated(true);
      setAppreciationNotice(
        res?.message || `You appreciated ${person.name}! An official email notification was sent to them.`
      );
    } catch (err: any) {
      const msg = err?.message || "";
      if (msg.toLowerCase().includes("already appreciated")) {
        setHasAppreciated(true);
        setAppreciationNotice(msg);
      } else {
        Alert.alert("Appreciation", msg || "Failed to send appreciation. Please try again.");
      }
    } finally {
      setIsAppreciating(false);
    }
  };

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/home"));

  const topBar = (
    <View style={styles.topBar}>
      <Pressable
        onPress={goBack}
        style={styles.iconButton}
        accessibilityRole="button"
        accessibilityLabel="Back"
      >
        <Ionicons name="chevron-back" size={26} color={SystemColors.label} />
      </Pressable>
      <Text style={styles.topBarTitle} numberOfLines={1}>
        {person ? `@${person.username}` : ""}
      </Text>
      <View style={styles.iconButton} />
    </View>
  );

  if (!person) {
    return (
      <SafeAreaView style={styles.safeArea}>
        {topBar}
        <View style={styles.missing}>
          <Ionicons name="person-outline" size={36} color={Palette.textMuted} />
          <Text style={styles.missingTitle}>This profile isn&apos;t available</Text>
          <Text style={styles.missingBody}>The account may have been removed or made private.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const stats = [
    { label: tributes.length === 1 ? "Tribute" : "Tributes", value: tributes.length },
    { label: "Followers", value: person.followerCount + (isFollowing ? 1 : 0) },
    { label: "Following", value: person.followingCount },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      {topBar}
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: Math.max(insets.bottom + 24, 48) },
        ]}
      >
        <View style={styles.content}>
          {/* Identity */}
          <View style={styles.header}>
            <Image
              source={{ uri: person.avatar }}
              style={styles.avatar}
              contentFit="cover"
              accessibilityLabel={`${person.name}'s profile photo`}
            />
            <View style={styles.stats}>
              {stats.map((stat) => (
                <View
                  key={stat.label}
                  style={styles.stat}
                  accessible
                  accessibilityLabel={`${stat.value} ${stat.label}`}
                >
                  <Text style={styles.statValue}>{formatCount(stat.value)}</Text>
                  <Text style={styles.statLabel}>{stat.label}</Text>
                </View>
              ))}
            </View>
          </View>

          <Text style={styles.name} accessibilityRole="header">
            {person.name}
          </Text>
          <Text style={styles.role}>{person.role}</Text>
          {person.bio ? <Text style={styles.bio}>{person.bio}</Text> : null}

          {/* Action Buttons: Follow, Appreciate & DM */}
          <View style={styles.actionsRow}>
            <View style={styles.followButtonWrap}>
              <FollowButton person={person} block style={styles.followButton} />
            </View>
            <Pressable
              onPress={handleAppreciate}
              disabled={isAppreciating}
              style={({ pressed }) => [
                styles.appreciateButton,
                hasAppreciated && styles.appreciateButtonActive,
                pressed && { opacity: 0.8 },
                isAppreciating && { opacity: 0.6 },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Appreciate ${person.name}`}
            >
              {isAppreciating ? (
                <ActivityIndicator size="small" color={SystemColors.label} />
              ) : (
                <>
                  <Ionicons
                    name={hasAppreciated ? "heart" : "heart-outline"}
                    size={18}
                    color={hasAppreciated ? "#FF3B30" : SystemColors.label}
                  />
                  <Text
                    style={[
                      styles.appreciateButtonText,
                      hasAppreciated && styles.appreciateButtonTextActive,
                    ]}
                  >
                    {hasAppreciated ? "Appreciated" : "Appreciate"}
                  </Text>
                </>
              )}
            </Pressable>
            <Pressable
              onPress={() =>
                router.push({
                  pathname: "/open-letter",
                  params: { mentorName: person.name },
                })
              }
              style={({ pressed }) => [
                styles.dmButton,
                pressed && { opacity: 0.8 },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Send direct message to ${person.name}`}
            >
              <Ionicons name="mail-outline" size={17} color={Palette.accentSky} />
              <Text style={styles.dmButtonText}>DM</Text>
            </Pressable>
          </View>

          {/* Feedback banner for appreciation email */}
          {appreciationNotice && (
            <View style={styles.appreciationBanner}>
              <Ionicons name="sparkles" size={16} color="#EC8F3E" />
              <Text style={styles.appreciationNoticeText}>{appreciationNotice}</Text>
            </View>
          )}

          {/* Tributes */}
          <Text style={styles.sectionTitle} accessibilityRole="header">
            Tributes
          </Text>
        </View>

        {tributes.length > 0 ? (
          <View style={styles.collageWrap}>
            <MemoryCollage memories={tributes} />
          </View>
        ) : (
          <View style={[styles.content, styles.emptyWrap]}>
            <View style={styles.empty}>
              <Ionicons name="images-outline" size={28} color={Palette.textMuted} />
              <Text style={styles.emptyText}>
                {person.name.split(" ")[0]} hasn&apos;t shared any public tributes yet.
              </Text>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: SystemColors.systemBackground },

  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: 52,
    paddingHorizontal: Layout.margin / 2,
    width: "100%",
    maxWidth: CONTENT_MAX_WIDTH + Layout.margin * 2,
    alignSelf: "center",
  },
  iconButton: {
    width: Layout.minTouch,
    height: Layout.minTouch,
    alignItems: "center",
    justifyContent: "center",
  },
  topBarTitle: { ...TextStyles.headline, fontFamily: AppFonts.body, color: SystemColors.label, flex: 1, textAlign: "center" },

  scroll: { paddingBottom: 48 },
  content: {
    width: "100%",
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: "center",
    paddingHorizontal: Layout.margin,
  },
  collageWrap: { width: "100%", maxWidth: CONTENT_MAX_WIDTH + Layout.margin * 2, alignSelf: "center" },

  header: { flexDirection: "row", alignItems: "center", gap: 20, marginTop: 8 },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: SystemColors.tertiarySystemBackground,
  },
  stats: { flex: 1, flexDirection: "row", justifyContent: "space-around" },
  stat: { alignItems: "center", minWidth: 64 },
  statValue: { ...TextStyles.title3, fontFamily: AppFonts.displaySans, color: SystemColors.label, fontVariant: ["tabular-nums"] },
  statLabel: { ...TextStyles.footnote, fontFamily: AppFonts.body, color: Palette.textMuted, marginTop: 2 },

  name: { ...TextStyles.title2, fontFamily: AppFonts.displaySans, color: SystemColors.label, marginTop: 16 },
  role: { ...TextStyles.subheadline, fontFamily: AppFonts.body, color: Palette.textMuted, marginTop: 2 },
  bio: { ...TextStyles.body, fontFamily: AppFonts.body, color: SystemColors.label, marginTop: 10 },
  actionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 10,
    marginTop: 16,
  },
  followButtonWrap: { flex: 1, minWidth: 100 },
  followButton: { minHeight: 44 },
  appreciateButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: Layout.radiusMedium,
    backgroundColor: SystemColors.secondarySystemBackground,
    borderWidth: 1,
    borderColor: SystemColors.separator,
  },
  appreciateButtonActive: {
    borderColor: "rgba(255, 59, 48, 0.4)",
    backgroundColor: "rgba(255, 59, 48, 0.12)",
  },
  appreciateButtonText: {
    ...TextStyles.subheadline,
    fontFamily: AppFonts.body,
    fontWeight: "600",
    color: SystemColors.label,
  },
  appreciateButtonTextActive: {
    color: "#FF3B30",
  },
  dmButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: Layout.radiusMedium,
    backgroundColor: "rgba(56, 189, 248, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(56, 189, 248, 0.35)",
  },
  dmButtonText: {
    ...TextStyles.subheadline,
    fontFamily: AppFonts.body,
    fontWeight: "600",
    color: Palette.accentSky,
  },
  appreciationBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(236, 143, 62, 0.15)",
    borderWidth: 1,
    borderColor: "rgba(236, 143, 62, 0.3)",
    borderRadius: Layout.radiusSmall,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 12,
  },
  appreciationNoticeText: {
    ...TextStyles.footnote,
    fontFamily: AppFonts.body,
    color: SystemColors.label,
    flex: 1,
    lineHeight: 18,
  },

  sectionTitle: {
    ...TextStyles.title3,
    fontFamily: AppFonts.displaySans,
    color: SystemColors.label,
    marginTop: 32,
    marginBottom: 12,
  },

  emptyWrap: { paddingHorizontal: Layout.margin },
  empty: {
    alignItems: "center",
    gap: 8,
    paddingVertical: 32,
    paddingHorizontal: 24,
    borderRadius: 22,
    backgroundColor: SystemColors.secondarySystemBackground,
  },
  emptyText: { ...TextStyles.subheadline, fontFamily: AppFonts.body, color: Palette.textMuted, textAlign: "center" },

  missing: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8, padding: 32 },
  missingTitle: { ...TextStyles.headline, fontFamily: AppFonts.body, color: SystemColors.label },
  missingBody: { ...TextStyles.subheadline, fontFamily: AppFonts.body, color: Palette.textMuted, textAlign: "center" },
});
