import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { alphaColor, Palette } from "@/constants/theme";
import { themeService } from "@/services/themeService";

interface QuickActionProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  badge?: string;
  color?: string;
  isSelected?: boolean;
  onPress: () => void;
}

export default function QuickAction({
  icon,
  label,
  badge,
  color = Palette.accentSky,
  isSelected = false,
  onPress,
}: QuickActionProps) {
  const [scheme, setScheme] = useState(() => themeService.getScheme());
  const [isHovered, setIsHovered] = useState(false);
  const [isPressed, setIsPressed] = useState(false);
  const [isFlashing, setIsFlashing] = useState(false);
  const scaleAnim = useMemo(() => new Animated.Value(1), []);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return themeService.subscribe(() => {
      setScheme(themeService.getScheme());
    });
  }, []);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) {
        clearTimeout(flashTimerRef.current);
      }
    };
  }, []);

  const animateScale = (hovered: boolean, pressed: boolean) => {
    Animated.spring(scaleAnim, {
      toValue: pressed ? 0.93 : hovered ? 1.04 : 1,
      speed: pressed ? 34 : 22,
      bounciness: pressed ? 2 : 6,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  };

  const handlePressIn = () => {
    setIsPressed(true);
    animateScale(isHovered, true);
  };

  const handlePressOut = () => {
    setIsPressed(false);
    animateScale(isHovered, false);
  };

  const handleHoverIn = () => {
    setIsHovered(true);
    animateScale(true, isPressed);
  };

  const handleHoverOut = () => {
    setIsHovered(false);
    animateScale(false, isPressed);
  };

  const handlePress = () => {
    setIsFlashing(true);
    if (flashTimerRef.current) {
      clearTimeout(flashTimerRef.current);
    }
    flashTimerRef.current = setTimeout(() => {
      setIsFlashing(false);
    }, 260);
    onPress();
  };

  const isLight = scheme === "light";
  const isHighlighted = isPressed || isFlashing || isSelected;
  const orbGradient: readonly [string, string, string] = isLight
    ? ["#FFFFFF", "#F4F4F8", "#EAEAEF"]
    : ["#2E2E33", "#222226", "#18181C"];

  const borderGlow = isHighlighted
    ? alphaColor(color, 0.95)
    : isHovered
      ? alphaColor(color, isLight ? 0.55 : 0.62)
      : alphaColor(color, isLight ? 0.28 : 0.36);

  const ambientGlow = isHighlighted
    ? `0px 0px 22px ${alphaColor(color, isLight ? 0.38 : 0.55)}, 0px 6px 18px ${alphaColor(color, isLight ? 0.28 : 0.4)}`
    : isHovered
      ? `0px 6px 20px ${alphaColor(color, isLight ? 0.24 : 0.34)}, 0px 0px 14px ${alphaColor(color, 0.22)}`
      : isLight
        ? `0px 6px 14px ${alphaColor(color, 0.16)}, 0px 2px 6px rgba(0, 0, 0, 0.06)`
        : `0px 6px 18px ${alphaColor(color, 0.22)}, 0px 0px 10px ${alphaColor(color, 0.14)}`;

  return (
    <Pressable
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onHoverIn={handleHoverIn}
      onHoverOut={handleHoverOut}
      style={styles.container}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: isSelected }}
    >
      <Animated.View
        style={[
          styles.iconWrap,
          {
            transform: [{ scale: scaleAnim }],
            borderColor: borderGlow,
            borderWidth: isHighlighted ? 1.6 : 1.15,
            boxShadow: ambientGlow,
          },
        ]}
      >
        <LinearGradient
          colors={orbGradient}
          start={{ x: 0.25, y: 0 }}
          end={{ x: 0.75, y: 1 }}
          style={styles.orbGradient}
        >
          {(isHighlighted || isHovered) && (
            <View
              pointerEvents="none"
              style={[
                styles.highlightTint,
                {
                  backgroundColor: alphaColor(
                    color,
                    isHighlighted ? (isLight ? 0.14 : 0.22) : isLight ? 0.07 : 0.1
                  ),
                },
              ]}
            />
          )}
          <View
            style={[
              styles.innerRim,
              {
                borderColor: isHighlighted
                  ? alphaColor(color, 0.45)
                  : isLight
                    ? "rgba(255, 255, 255, 0.85)"
                    : "rgba(255, 255, 255, 0.07)",
              },
            ]}
          />
          <Ionicons
            name={icon}
            size={icon === "add" ? 28 : 23}
            color={color}
          />
        </LinearGradient>

        {badge ? (
          <View style={styles.badge}>
            {badge === "+" ? (
              <Ionicons name="add" size={13} color="#09090B" />
            ) : (
              <Text style={styles.badgeText}>{badge}</Text>
            )}
          </View>
        ) : null}
      </Animated.View>
      <Text
        style={[
          styles.label,
          isHovered && { color: Palette.textPrimary },
          isHighlighted && { color },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    width: 78,
    marginRight: 10,
  },
  iconWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1.15,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
    position: "relative",
  },
  orbGradient: {
    width: "100%",
    height: "100%",
    borderRadius: 30,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  highlightTint: {
    ...StyleSheet.absoluteFill,
    borderRadius: 30,
  },
  innerRim: {
    ...StyleSheet.absoluteFill,
    borderRadius: 30,
    borderWidth: 1,
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: Palette.textSecondary,
    textAlign: "center",
    letterSpacing: -0.1,
  },
  badge: {
    position: "absolute",
    top: -2,
    right: -2,
    backgroundColor: Palette.accentMint,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 3,
    borderWidth: 2,
    borderColor: Palette.iceWhite,
    boxShadow: "0px 2px 6px rgba(0, 0, 0, 0.35)",
  },
  badgeText: {
    color: "#09090B",
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 12,
  },
});
