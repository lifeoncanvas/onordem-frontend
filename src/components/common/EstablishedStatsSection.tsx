import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AppFonts, Layout, alphaColor } from "@/constants/theme";
import { useT } from "@/i18n";
import { kindnessService } from "@/services/kindnessService";
import { donationService } from "@/services/donationService";
import { memoryService } from "@/services/memoryService";

const LAUNCH_YEAR = 2026;

export default function EstablishedStatsSection() {
  const t = useT();
  const [extraMentors, setExtraMentors] = useState(0);
  const [extraVideos, setExtraVideos] = useState(0);
  const [extraDonors, setExtraDonors] = useState(0);

  useEffect(() => {
    const sync = () => {
      setExtraMentors(memoryService.getAllMentorProfiles().length);
      setExtraVideos(kindnessService.getTotalCount());
      setExtraDonors(donationService.getTotalDonors());
    };
    sync();
    const unsub1 = memoryService.subscribe(sync);
    const unsub2 = kindnessService.subscribe(sync);
    const unsub3 = donationService.subscribe(sync);
    return () => {
      unsub1();
      unsub2();
      unsub3();
    };
  }, []);

  const stats = [
    {
      id: "mentors",
      value: `${24 + extraMentors}`,
      label: t("stats.mentors"),
      icon: "school-outline" as const,
      color: "#FDE68A",
    },
    {
      id: "kindness",
      value: `${Math.max(9, extraVideos)}`,
      label: t("stats.kindness"),
      icon: "heart-outline" as const,
      color: "#8FF0C6",
    },
    {
      id: "care",
      value: `${3 + extraDonors}`,
      label: t("stats.careAid"),
      icon: "medkit-outline" as const,
      color: "#FFB899",
    },
    {
      id: "countries",
      value: "2",
      label: t("stats.countries"),
      icon: "globe-outline" as const,
      color: "#7DD3FC",
    },
  ];

  return (
    <View style={styles.wrapper}>
      <View style={styles.card}>
        <View style={styles.topRow}>
          <View style={styles.estBadge}>
            <Ionicons name="time-outline" size={13} color="#FDE68A" />
            <Text style={styles.estBadgeText}>Just Launched · {LAUNCH_YEAR}</Text>
          </View>

          <View style={styles.signalBars}>
            <View style={[styles.signalBar, { height: 7 }]} />
            <View style={[styles.signalBar, { height: 11 }]} />
            <View style={[styles.signalBar, { height: 15 }]} />
            <View style={[styles.signalBar, styles.signalBarActive, { height: 20 }]} />
          </View>
        </View>

        <Text style={styles.title} accessibilityRole="header">
          Growing Gratitude,{"\n"}Together
        </Text>
        <Text style={styles.subtitle}>
          Every tribute, video, and care gift adds to a living legacy, and it starts with you
        </Text>

        <View style={styles.grid}>
          {stats.map((stat) => (
            <View key={stat.id} style={styles.statBox}>
              <View style={[styles.iconCircle, { backgroundColor: alphaColor(stat.color, 0.14) }]}>
                <Ionicons name={stat.icon} size={18} color={stat.color} />
              </View>
              <Text style={styles.statValue}>{stat.value}</Text>
              <Text style={styles.statLabel} numberOfLines={2}>
                {stat.label}
              </Text>
              <View style={[styles.accentBar, { backgroundColor: stat.color }]} />
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: Layout.margin,
    marginBottom: 26,
  },
  card: {
    backgroundColor: "#0E0F11",
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.07)",
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  estBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(253, 230, 138, 0.28)",
    backgroundColor: "rgba(253, 230, 138, 0.08)",
  },
  estBadgeText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#FDE68A",
  },
  signalBars: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 4,
    height: 22,
  },
  signalBar: {
    width: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255, 255, 255, 0.14)",
  },
  signalBarActive: {
    backgroundColor: "#FDE68A",
  },
  title: {
    fontSize: 25,
    lineHeight: 30,
    fontWeight: "900",
    color: "#FFFFFF",
    fontFamily: AppFonts.displaySans,
    letterSpacing: -0.4,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 13.5,
    lineHeight: 19,
    color: "rgba(235, 235, 245, 0.58)",
    marginBottom: 20,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  statBox: {
    flexBasis: "47%",
    flexGrow: 1,
    backgroundColor: "#141517",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.06)",
    padding: 16,
    gap: 6,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  statValue: {
    fontSize: 24,
    fontWeight: "900",
    color: "#FFFFFF",
    fontVariant: ["tabular-nums"],
    letterSpacing: -0.3,
  },
  statLabel: {
    fontSize: 12.5,
    color: "rgba(235, 235, 245, 0.62)",
    fontWeight: "600",
  },
  accentBar: {
    width: 28,
    height: 3,
    borderRadius: 2,
    marginTop: 6,
  },
});
