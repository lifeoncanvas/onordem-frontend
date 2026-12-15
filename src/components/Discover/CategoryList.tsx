import React, { useEffect, useMemo } from "react";
import {
  Animated,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { CategoryItem, RelationshipType } from "@/types/story";

interface CategoryListProps {
  categories: CategoryItem[];
  selectedCategory: RelationshipType;
  onSelectCategory: (category: RelationshipType) => void;
}

interface CategoryChipProps {
  category: CategoryItem;
  isSelected: boolean;
  onSelect: (category: RelationshipType) => void;
}

function CategoryChip({ category, isSelected, onSelect }: CategoryChipProps) {
  const scale = useMemo(() => new Animated.Value(1), []);

  useEffect(() => {
    Animated.spring(scale, {
      toValue: isSelected ? 1.03 : 1,
      speed: 24,
      bounciness: 6,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [isSelected, scale]);

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <TouchableOpacity
        onPress={() => onSelect(category.key)}
        activeOpacity={0.8}
        style={[
          styles.chip,
          isSelected ? styles.chipSelected : styles.chipUnselected,
        ]}
        accessibilityRole="button"
        accessibilityLabel={`Filter by ${category.label}`}
        accessibilityState={{ selected: isSelected }}
      >
        <Text
          style={[
            styles.chipLabel,
            isSelected ? styles.chipLabelSelected : styles.chipLabelUnselected,
          ]}
        >
          {category.label}
        </Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

export default function CategoryList({
  categories,
  selectedCategory,
  onSelectCategory,
}: CategoryListProps) {
  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {categories.map((category) => (
          <CategoryChip
            key={category.key}
            category={category}
            isSelected={selectedCategory === category.key}
            onSelect={onSelectCategory}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 18,
  },
  scrollContent: {
    paddingHorizontal: 20,
    gap: 8,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipUnselected: {
    backgroundColor: "#161618",
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  chipSelected: {
    backgroundColor: "#FFFFFF",
    borderColor: "#FFFFFF",
  },
  chipLabel: {
    fontSize: 13.5,
  },
  chipLabelUnselected: {
    fontWeight: "600",
    color: "#FFFFFF",
  },
  chipLabelSelected: {
    fontWeight: "700",
    color: "#111111",
  },
});
