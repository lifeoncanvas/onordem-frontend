import React, { useMemo, useState } from "react";
import {
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { usePathname } from "expo-router";
import { AppFonts, Layout, SystemColors, TextStyles } from "@/constants/theme";
import {
  LANGUAGES,
  getLanguageMeta,
  useLanguage,
  useT,
  type Language,
  type LanguageOption,
} from "@/i18n";
import { switchLanguageAndRedirect } from "@/utils/i18nRouting";

interface LanguagePickerModalProps {
  visible: boolean;
  onClose: () => void;
  targetPage?: string;
  title?: string;
}

export function LanguagePickerModal({
  visible,
  onClose,
  targetPage,
  title,
}: LanguagePickerModalProps) {
  const t = useT();
  const activeLang = useLanguage();
  const pathname = usePathname();
  const [query, setQuery] = useState("");

  const trimmedQuery = query.trim().toLowerCase();

  const filteredLanguages = useMemo(() => {
    if (!trimmedQuery) return LANGUAGES;
    return LANGUAGES.filter(
      (item) =>
        item.nativeName.toLowerCase().includes(trimmedQuery) ||
        item.englishName.toLowerCase().includes(trimmedQuery) ||
        item.country.toLowerCase().includes(trimmedQuery) ||
        item.script.toLowerCase().includes(trimmedQuery) ||
        item.id.toLowerCase().includes(trimmedQuery)
    );
  }, [trimmedQuery]);

  const handleClose = () => {
    setQuery("");
    onClose();
  };

  const handleSelect = (lang: Language) => {
    setQuery("");
    onClose();
    void switchLanguageAndRedirect(lang, targetPage || pathname);
  };

  const renderLanguageRow = (item: LanguageOption, isLast: boolean) => {
    const selected = item.id === activeLang;
    const detailText = `${item.englishName} · ${item.country}`;

    return (
      <TouchableOpacity
        key={item.id}
        onPress={() => handleSelect(item.id)}
        style={[
          styles.langRow,
          selected && styles.langRowActive,
          !isLast && !selected && styles.langRowDivider,
        ]}
        activeOpacity={0.78}
        accessibilityRole="radio"
        accessibilityState={{ selected, checked: selected }}
        accessibilityLabel={`${item.nativeName}, ${detailText}`}
      >
        <View style={[styles.glyphBadge, selected && styles.glyphBadgeActive]}>
          <Text style={[styles.glyphBadgeText, selected && styles.glyphBadgeTextActive]}>
            {item.badge}
          </Text>
        </View>

        <View style={styles.langTextCol}>
          <Text style={styles.langRowNative} numberOfLines={1}>
            {item.nativeName}
          </Text>
          <Text style={styles.langRowSub} numberOfLines={1}>
            {detailText}
          </Text>
        </View>

        {selected ? (
          <Ionicons name="checkmark-circle-outline" size={20} color="#0A84FF" />
        ) : null}
      </TouchableOpacity>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleClose}>
      <SafeAreaView style={styles.modalSafeArea} edges={["top", "bottom"]}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <TouchableOpacity
              onPress={handleClose}
              style={styles.backBtn}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel={t("nav.back")}
            >
              <Ionicons name="chevron-back" size={24} color="#0A84FF" />
            </TouchableOpacity>
            <Text style={styles.modalTitle} accessibilityRole="header">
              {title || t("lang.sectionTitle")}
            </Text>
            <View style={styles.headerSpacer} />
          </View>

          {/* Search Bar */}
          <View style={styles.searchWrap}>
            <View style={styles.searchPill}>
              <Ionicons name="search-outline" size={17} color="rgba(235, 235, 245, 0.48)" />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search by name, country or script"
                placeholderTextColor="rgba(235, 235, 245, 0.45)"
                style={styles.searchInput}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                accessibilityRole="search"
                accessibilityLabel="Search languages"
              />
              {query.length > 0 ? (
                <TouchableOpacity
                  onPress={() => setQuery("")}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel="Clear language search"
                >
                  <Ionicons name="close-circle" size={17} color="rgba(235, 235, 245, 0.48)" />
                </TouchableOpacity>
              ) : null}
            </View>
          </View>

          {/* Language Lists */}
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {trimmedQuery ? (
              <>
                <Text style={styles.sectionLabel}>
                  Results ({filteredLanguages.length})
                </Text>
                {filteredLanguages.length > 0 ? (
                  <View style={styles.groupCard}>
                    {filteredLanguages.map((item, idx) =>
                      renderLanguageRow(item, idx === filteredLanguages.length - 1)
                    )}
                  </View>
                ) : (
                  <View style={styles.emptyBox}>
                    <Ionicons name="globe-outline" size={28} color="rgba(235, 235, 245, 0.4)" />
                    <Text style={styles.emptyTitle}>No languages found</Text>
                    <Text style={styles.emptySub}>
                      Try searching by language name, country, or script.
                    </Text>
                  </View>
                )}
              </>
            ) : (
              <>
                <Text style={styles.sectionLabel}>Languages</Text>
                <View style={styles.groupCard}>
                  {filteredLanguages.map((item, idx) =>
                    renderLanguageRow(item, idx === filteredLanguages.length - 1)
                  )}
                </View>
              </>
            )}
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

interface LanguageFooterSectionProps {
  compact?: boolean;
  /** Optional explicit route to redirect to (e.g. "/login" or "/home"). Defaults to current path. */
  targetPage?: string;
}

export default function LanguageFooterSection({
  compact = false,
  targetPage,
}: LanguageFooterSectionProps) {
  const activeLang = useLanguage();
  const activeMeta = getLanguageMeta(activeLang);
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <View style={compact ? styles.compactWrapper : styles.footerWrapper}>
      <TouchableOpacity
        onPress={() => setModalOpen(true)}
        style={styles.triggerPill}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={`Language: ${activeMeta.nativeName}`}
      >
        <Ionicons name="globe-outline" size={15} color={SystemColors.secondaryLabel} />
        <Text style={styles.triggerText}>{activeMeta.nativeName}</Text>
        <Ionicons name="chevron-down" size={13} color={SystemColors.secondaryLabel} />
      </TouchableOpacity>

      <LanguagePickerModal
        visible={modalOpen}
        onClose={() => setModalOpen(false)}
        targetPage={targetPage}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  compactWrapper: {
    width: "100%",
    alignItems: "center",
    marginTop: 18,
  },
  footerWrapper: {
    width: "100%",
    alignItems: "center",
    paddingHorizontal: Layout.margin,
    paddingTop: 8,
    paddingBottom: 28,
  },
  triggerPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: SystemColors.secondarySystemBackground,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: SystemColors.separator,
    ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : {}),
  },
  triggerText: {
    ...TextStyles.footnote,
    fontFamily: AppFonts.body,
    fontWeight: "600",
    color: SystemColors.label,
  },
  modalSafeArea: {
    flex: 1,
    backgroundColor: "#000000",
  },
  modalContainer: {
    flex: 1,
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
  },
  modalHeader: {
    height: 52,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backBtn: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "flex-start",
    paddingLeft: 4,
  },
  headerSpacer: {
    width: 40,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#FFFFFF",
    fontFamily: AppFonts.displaySans,
  },
  searchWrap: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 14,
  },
  searchPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#141416",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    paddingHorizontal: 14,
    minHeight: 44,
  },
  searchInput: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 14,
    paddingVertical: 8,
    ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : {}),
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 36,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "rgba(235, 235, 245, 0.55)",
    marginBottom: 8,
    marginLeft: 4,
  },
  groupCard: {
    backgroundColor: "#121214",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.07)",
    overflow: "hidden",
    marginBottom: 20,
  },
  langRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : {}),
  },
  langRowActive: {
    backgroundColor: "rgba(10, 132, 255, 0.14)",
    borderWidth: 1.2,
    borderColor: "#0A84FF",
    borderRadius: 14,
    margin: 3,
  },
  langRowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(255, 255, 255, 0.07)",
  },
  glyphBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#242426",
    alignItems: "center",
    justifyContent: "center",
  },
  glyphBadgeActive: {
    backgroundColor: "#0A84FF",
  },
  glyphBadgeText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  glyphBadgeTextActive: {
    color: "#FFFFFF",
  },
  langTextCol: {
    flex: 1,
  },
  langRowNative: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
    textAlign: "left",
  },
  langRowSub: {
    fontSize: 12,
    color: "rgba(235, 235, 245, 0.55)",
    marginTop: 1,
    textAlign: "left",
  },
  emptyBox: {
    backgroundColor: "#121214",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.07)",
    paddingVertical: 32,
    paddingHorizontal: 20,
    alignItems: "center",
    gap: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
    marginTop: 4,
  },
  emptySub: {
    fontSize: 12.5,
    color: "rgba(235, 235, 245, 0.55)",
    textAlign: "center",
  },
});
