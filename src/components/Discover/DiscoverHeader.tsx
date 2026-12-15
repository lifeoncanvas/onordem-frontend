import { SystemColors } from "@/constants/theme";
import { StyleSheet, Text, View } from "react-native";

interface DiscoverHeaderProps {
  storyCount?: number;
}

export default function DiscoverHeader({ storyCount }: DiscoverHeaderProps) {
  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <Text style={styles.badgeText}>BECAUSE OF YOU</Text>
        {storyCount !== undefined && (
          <Text style={styles.countText}>{storyCount} Stories</Text>
        )}
      </View>

      <Text style={styles.heading}>Discover</Text>
      <Text style={styles.subtitle}>
        “Behind who we are, someone made a difference.”
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 14,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: "800",
    color: "#7DD3FC",
    letterSpacing: 1.1,
  },
  countText: {
    fontSize: 11.5,
    fontWeight: "500",
    color: SystemColors.secondaryLabel,
  },
  heading: {
    fontSize: 34,
    fontWeight: "900",
    color: SystemColors.label,
    letterSpacing: -0.7,
  },
  subtitle: {
    fontSize: 14,
    fontStyle: "italic",
    color: SystemColors.secondaryLabel,
    marginTop: 4,
    lineHeight: 19,
  },
});
