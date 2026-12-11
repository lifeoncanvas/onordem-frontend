
import React, { useEffect, useMemo, useState, useRef } from "react";
import {
  Alert,
  Animated,
  Easing,
  Image,
  KeyboardAvoidingView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  Pressable,
  View,
  useWindowDimensions,
  Platform,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Path } from "react-native-svg";
import { router } from "expo-router";

import {
  alphaColor,
  AppFonts,
  Layout,
  Palette,
  SystemColors,
  TextStyles,
} from "@/constants/theme";

import SectionHeader from "../components/home/SectionHeader";
import MentorCard, { MentorData } from "../components/home/MentorCard";
import type { MemoryData } from "../components/home/MemoryCard";
import MemoryCollage from "../components/home/MemoryCollage";
import PeopleSuggestions from "../components/home/PeopleSuggestions";
import FollowingFeed from "../components/home/FollowingFeed";
import { useT, type StringKey } from "@/i18n";
import VoiceNoteCard, { VoiceNoteData } from "../components/home/VoiceNoteCard";
import GratitudeCard, { GratitudePostData } from "../components/home/GratitudeCard";
import AchievementCard, { AchievementData } from "../components/home/AchievementCard";
import AchievementDetailModal from "../components/home/AchievementDetailModal";
import TimelinePreview, { TimelineNode } from "../components/home/TimelinePreview";
import QuickAction from "../components/home/QuickAction";
import BottomNavigation, { NavTab } from "../components/home/BottomNavigation";
import AddMemoryModal from "../components/home/AddMemoryModal";
import VoiceRecorderModal, {
  RecordedVoiceNote,
} from "../components/home/VoiceRecorderModal";

import { memoryService } from "@/services/memoryService";
import { userProfileService } from "@/services/userProfileService";
import type { UserProfile } from "@/services/userProfileService";
import { getAuthToken } from "@/services/api";
import type { WallItem, WallMemory } from "@/types/memoryWall";
import { useIsBrowser } from "@/hooks/useIsBrowser";
import { useQrModal } from "@/context/QrModalContext";
import { themeService } from "@/services/themeService";

// Mentors & Feed Data
const MENTORS_DATA: MentorData[] = [];
const MEMORIES_DATA: MemoryData[] = [];
const VOICE_NOTES: VoiceNoteData[] = [];

const MEMORY_WALL_FILTERS = [
  { id: "all", label: "All Memories", icon: "sparkles-outline", color: Palette.accentSky },
  { id: "photo", label: "Photos", icon: "camera-outline", color: Palette.accentLavender },
  { id: "gratitude", label: "Gratitude", icon: "chatbubble-ellipses-outline", color: Palette.accentPink },
  { id: "voice", label: "Audio", icon: "mic-outline", color: Palette.accentPeach },
  { id: "achievement", label: "Milestones", icon: "trophy-outline", color: Palette.accentMint },
  { id: "lesson", label: "Lessons", icon: "book-outline", color: Palette.accentAmber },
] as const;

interface MemoryFilterPillProps {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  isActive: boolean;
  onPress: () => void;
}

function MemoryFilterPill({
  label,
  icon,
  color,
  isActive,
  onPress,
}: MemoryFilterPillProps) {
  const scale = React.useMemo(() => new Animated.Value(1), []);

  useEffect(() => {
    Animated.spring(scale, {
      toValue: isActive ? 1.04 : 1,
      speed: 24,
      bounciness: 5,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [isActive, scale]);

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.75}
        style={[styles.filterPill, isActive && styles.filterPillActive]}
        accessibilityRole="button"
        accessibilityLabel={`${label} filter`}
        accessibilityState={{ selected: isActive }}
      >
        <Ionicons
          name={icon}
          size={14}
          color={isActive ? SystemColors.inverseLabel : color}
        />
        <Text
          style={[
            styles.filterText,
            { color: isActive ? SystemColors.inverseLabel : color },
            isActive && styles.filterTextActive,
          ]}
        >
          {label}
        </Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

function getGreetingKey(date = new Date()): StringKey {
  const hour = date.getHours();
  if (hour < 12) return "home.greeting.morning";
  if (hour < 18) return "home.greeting.afternoon";
  return "home.greeting.evening";
}

function formatAudioDuration(seconds: number) {
  const totalSeconds = Math.max(0, Math.floor(seconds));
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, "0")}`;
}

const GRATITUDE_POSTS: GratitudePostData[] = [];
const ACHIEVEMENTS_DATA: AchievementData[] = [];
const TIMELINE_NODES: TimelineNode[] = [];

function toWallItem(memory: MemoryData): WallItem {
  const mentor = memoryService
    .getAllMentorProfiles()
    .find((profile) => profile.name.toLowerCase() === memory.mentorName.toLowerCase());

  const parsedDate = Date.parse(memory.date);

  const createdAt = Number.isNaN(parsedDate)
    ? new Date().toISOString()
    : new Date(parsedDate).toISOString();

  const base = {
    id: `home-${memory.id}`,
    mentorName: memory.mentorName,
    mentorId: mentor?.id,
    relationship: mentor?.relationship || "Mentor",
    createdAt,
    isPinned: false,
  };

  if (memory.type === "achievement") {
    return {
      ...base,
      kind: "milestone",
      title: memory.title,
      description: memory.content,
      year: memory.date.match(/\d{4}/)?.[0] || new Date().getFullYear().toString(),
      type: "breakthrough",
      accentColor: Palette.oceanTeal,
    };
  }

  if (memory.type === "lesson") {
    return {
      ...base,
      kind: "lesson",
      lessonTitle: memory.title,
      quote: memory.content,
      story: memory.content,
      category: "Reflection",
    };
  }

  if (memory.type === "tribute") {
    return {
      ...base,
      kind: "tribute",
      title: memory.title,
      photoUri: memory.image || "",
      quote: memory.content,
      story: memory.content,
      templateId: "editorial",
    };
  }

  return {
    ...base,
    kind: "memory",
    title: memory.title,
    excerpt: memory.content,
    story: memory.content,
    imageUri: memory.image,
    year: memory.date.match(/\d{4}/)?.[0] || new Date().getFullYear().toString(),
    emotion: memory.type === "gratitude" ? "Gratitude" : "Remembered",
    emotionColor: Palette.turquoise,
    quote: memory.type === "gratitude" ? memory.content : undefined,
  };
}

export default function HomeScreen() {
  const t = useT();

  const [activeTab, setActiveTab] = useState<NavTab>("home");
  const [selectedTag, setSelectedTag] = useState<string>("all");
  const [mentorsList, setMentorsList] = useState<MentorData[]>(MENTORS_DATA);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isVoiceRecorderOpen, setIsVoiceRecorderOpen] = useState(false);

  const [selectedAchievementModal, setSelectedAchievementModal] =
    useState<AchievementData | null>(null);

  const [isAchievementModalOpen, setIsAchievementModalOpen] = useState(false);

  const [wallItems, setWallItems] = useState<WallItem[]>(() =>
    memoryService.getAllMemories()
  );

  const [profile, setProfile] = useState<UserProfile>(() =>
    userProfileService.getProfile()
  );

  const [homeSearch, setHomeSearch] = useState("");
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const isBrowser = useIsBrowser();
  const { openQrModal } = useQrModal();

  const [reflectionInput, setReflectionInput] = useState("");
  const [hasSubmittedReflection, setHasSubmittedReflection] = useState(false);
  const [scheme, setScheme] = useState(() => themeService.getScheme());

  // ==========================================================
  // NOTIFICATION BELL ANIMATION
  // ==========================================================

  const notificationScale = useRef(new Animated.Value(1)).current;
  const notificationGlow = useRef(new Animated.Value(0)).current;

  const [isNotificationHovered, setIsNotificationHovered] = useState(false);

  const notificationBackground = notificationGlow.interpolate({
    inputRange: [0, 1],
    outputRange: [
      "rgba(8, 127, 140, 0.08)",
      "rgba(8, 127, 140, 0.22)",
    ],
  });

  const notificationGlowOpacity = notificationGlow.interpolate({
    inputRange: [0, 1],
    outputRange: [0.08, 0.32],
  });

  // Gentle breathing glow
  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(notificationGlow, {
          toValue: 1,
          duration: 1400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
        Animated.timing(notificationGlow, {
          toValue: 0,
          duration: 1400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
      ])
    );

    animation.start();

    return () => animation.stop();
  }, [notificationGlow]);

  const handleNotificationPressIn = () => {
    Animated.spring(notificationScale, {
      toValue: 0.90,
      speed: 25,
      bounciness: 8,
      useNativeDriver: true,
    }).start();
  };

  const handleNotificationPressOut = () => {
    Animated.spring(notificationScale, {
      toValue: 1,
      speed: 18,
      bounciness: 10,
      useNativeDriver: true,
    }).start();
  };

  // ==========================================================
  // THEME
  // ==========================================================

  useEffect(() => {
    return themeService.subscribe(() => {
      setScheme(themeService.getScheme());
    });
  }, []);

  const isLight = scheme === "light";

  // ==========================================================
  // AUTH GUARD
  // ==========================================================

  React.useEffect(() => {
    getAuthToken()
      .then((token) => {
        if (!token) {
          router.replace("/login");
        }
      })
      .catch(() => {
        router.replace("/login");
      });
  }, []);

  React.useEffect(
    () => userProfileService.subscribe((nextProfile) => setProfile(nextProfile)),
    []
  );

  React.useEffect(
    () =>
      memoryService.subscribe(() => {
        setWallItems(memoryService.getAllMemories());

        const realMentors = memoryService.getAllMentorProfiles().map((m) => ({
          id: m.id,
          name: m.name,
          role: m.relationship || "Mentor",
          avatar:
            m.avatarUri ||
            "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=600&auto=format&fit=crop&q=80",
          quote: m.meaningfulQuote || m.description || "",
          memoriesCount: m.itemCount || 0,
          yearsKnown: m.duration || "Honoured",
          isBookmarked: false,
          trait: m.trait || "Guide",
          traitIcon: (m.traitIcon || "heart-outline") as any,
          lessonCarried: m.meaningfulQuote || "",
          coverColor: m.coverColor || Palette.accentSky,
        }));

        setMentorsList(realMentors);
      }),
    []
  );

  // ==========================================================
  // VOICE NOTES
  // ==========================================================

  const recordedVoiceNotes = useMemo<VoiceNoteData[]>(
    () =>
      wallItems
        .filter(
          (item): item is WallMemory & { audioUri: string } =>
            item.kind === "memory" && typeof item.audioUri === "string"
        )
        .map((item) => ({
          id: item.id,
          title: item.title,
          mentorName: item.mentorName,
          duration: formatAudioDuration(item.audioDuration ?? 0),
          date: new Date(item.createdAt).toLocaleDateString("en-US", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          }),
          category: "Voice Memory",
          audioUri: item.audioUri,
          durationSeconds: item.audioDuration,
        })),
    [wallItems]
  );

  const voiceNotes = useMemo(
    () => [...recordedVoiceNotes, ...VOICE_NOTES],
    [recordedVoiceNotes]
  );

  // ==========================================================
  // TIMELINE
  // ==========================================================

  const userTimelineNodes = useMemo<TimelineNode[]>(() => {
    return wallItems
      .filter((m) => !!m.createdAt || ("year" in m && !!m.year))
      .slice(0, 5)
      .map((m) => {
        const itemYear =
          "year" in m && m.year
            ? String(m.year)
            : String(new Date(m.createdAt).getFullYear());

        const itemTitle =
          "title" in m && m.title
            ? m.title
            : "lessonTitle" in m && m.lessonTitle
              ? m.lessonTitle
              : "Milestone";

        const itemSnippet =
          "story" in m && m.story
            ? m.story.slice(0, 70)
            : "quote" in m && m.quote
              ? m.quote.slice(0, 70)
              : "";

        return {
          year: itemYear,
          title: itemTitle,
          subtitle: itemSnippet,
          mentorName: m.mentorName,
          isMilestone: m.kind === "milestone",
        };
      });
  }, [wallItems]);

  // ==========================================================
  // ACHIEVEMENTS
  // ==========================================================

  const userAchievements = useMemo<AchievementData[]>(() => {
    return wallItems
      .filter((item) => item.kind === "milestone")
      .map((m) => {
        const mItem = m as any;
        const itemImg = mItem.photoUri || mItem.imageUri || undefined;
        const itemYear = mItem.year || new Date(m.createdAt).toLocaleDateString();
        const itemTitle = mItem.title || "Milestone";
        const itemStory = mItem.description || mItem.story || "";

        return {
          id: m.id,
          badgeType: "award" as const,
          title: itemTitle,
          mentorName: m.mentorName,
          mentorAvatar:
            itemImg ||
            "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&auto=format&fit=crop&q=80",
          mentorRole: m.relationship || "Mentor",
          date: itemYear,
          location: "Honour Your Mentor",
          category: "Milestone",
          highlightStat: "Preserved",
          image: itemImg,
          story: itemStory,
          variant: "cinematic" as const,
        };
      });
  }, [wallItems]);

  // ==========================================================
  // GRATITUDE POSTS
  // ==========================================================

  const communityGratitude = useMemo<GratitudePostData[]>(() => {
    return wallItems
      .filter((i) => i.kind === "tribute" || i.kind === "memory")
      .slice(0, 6)
      .map((i) => {
        const anyItem = i as any;

        const author =
          typeof anyItem.signature === "string" && anyItem.signature.trim()
            ? anyItem.signature.trim()
            : "Member";

        const avatarImg =
          anyItem.photoUri ||
          anyItem.imageUri ||
          "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80";

        const textMsg = anyItem.quote || anyItem.excerpt || anyItem.title || "";
        const postImg = anyItem.photoUri || anyItem.imageUri || undefined;

        return {
          id: i.id,
          authorName: String(author),
          authorAvatar: String(avatarImg),
          mentorName: i.mentorName,
          location: i.relationship || "Mentorship",
          message: String(textMsg),
          image: postImg,
          likes: 1,
          timeAgo: i.createdAt ? new Date(i.createdAt).toLocaleDateString() : "Recent",
        };
      });
  }, [wallItems]);

  // ==========================================================
  // DELETE GRATITUDE
  // ==========================================================

  const handleDeleteGratitude = (post: GratitudePostData) => {
    const title = "Delete keepsake?";
    const message = `Remove this tribute honouring ${post.mentorName}?`;

    if (Platform.OS === "web") {
      const confirmed =
        typeof window !== "undefined" &&
          typeof window.confirm === "function"
          ? window.confirm(`${title}\n\n${message}`)
          : true;

      if (confirmed) {
        memoryService.deleteMemory(post.id);
      }

      return;
    }

    Alert.alert(title, message, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          memoryService.deleteMemory(post.id);
        },
      },
    ]);
  };

  // ==========================================================
  // ENTRANCE ANIMATION
  // ==========================================================

  const fadeAnim = useMemo(() => new Animated.Value(0), []);

  React.useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 650,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [fadeAnim]);

  // ==========================================================
  // MENTOR HANDLERS
  // ==========================================================

  const handleBookmarkToggle = (id: string) => {
    setMentorsList((prev) =>
      prev.map((mentor) =>
        mentor.id === id
          ? { ...mentor, isBookmarked: !mentor.isBookmarked }
          : mentor
      )
    );
  };

  const handleOpenMentor = (mentor: MentorData) => {
    const profile =
      memoryService
        .getAllMentorProfiles()
        .find((item) => item.name.toLowerCase() === mentor.name.toLowerCase()) ??
      memoryService.addMentor({
        name: mentor.name,
        relationship: mentor.role,
      });

    router.push({
      pathname: "/mentor-profile/[id]",
      params: { id: profile.id },
    });
  };

  const handleOpenHomeMemory = (memory: MemoryData) => {
    const fallbackItem = toWallItem(memory);

    const itemId = memoryService.getMemoryById(fallbackItem.id)
      ? fallbackItem.id
      : memoryService.addMemory(fallbackItem);

    router.push({
      pathname: "/memory-detail/[id]",
      params: { id: itemId },
    });
  };

  // ==========================================================
  // CREATE MEMORY
  // ==========================================================

  const handleCreateFromModal = (option: string) => {
    if (option === "tribute") {
      router.push("/create-tribute");
      return;
    }

    if (option === "media") {
      router.push("/upload-memory");
      return;
    }

    if (option === "memory" || option === "letter" || option === "lesson") {
      router.push({ pathname: "/create", params: { type: option } });
    }
  };

  // ==========================================================
  // VOICE RECORDING
  // ==========================================================

  const handleSaveVoiceRecording = (recording: RecordedVoiceNote) => {
    const now = new Date();

    const itemId = memoryService.addMemory({
      kind: "memory",
      id: `voice-${Date.now()}`,
      mentorName: recording.mentorName,
      relationship: "Mentor",
      title: recording.title,
      excerpt: `Voice memory recorded on ${now.toLocaleDateString()}.`,
      story: `A voice memory recorded on ${now.toLocaleDateString()}.`,
      audioUri: recording.uri,
      audioDuration: recording.durationSeconds,
      year: String(now.getFullYear()),
      emotion: "Gratitude",
      emotionColor: Palette.oceanTeal,
      createdAt: now.toISOString(),
      isPinned: false,
    });

    setIsVoiceRecorderOpen(false);

    router.push({
      pathname: "/memory-detail/[id]",
      params: { id: itemId },
    });
  };

  // ==========================================================
  // DAILY REFLECTION
  // ==========================================================

  const handleSaveReflection = () => {
    const text = reflectionInput.trim();

    if (!text) {
      Alert.alert(
        "Reflection required",
        "Write a few words before saving your reflection."
      );
      return;
    }

    memoryService.addMemory({
      kind: "lesson",
      id: `reflection-${Date.now()}`,
      mentorName: "My Mentor",
      relationship: "Mentor",
      lessonTitle: "Today's Reflection",
      quote: text,
      story: text,
      category: "Daily Reflection",
      createdAt: new Date().toISOString(),
      isPinned: false,
    });

    setHasSubmittedReflection(true);
  };

  // ==========================================================
  // FILTERS
  // ==========================================================

  const filteredMemories = useMemo(() => {
    if (selectedTag === "all") return MEMORIES_DATA;

    return MEMORIES_DATA.filter((m) => m.type === selectedTag);
  }, [selectedTag]);

  const filteredMentors = useMemo(() => {
    const query = homeSearch.trim().toLowerCase();

    if (!query) return mentorsList;

    return mentorsList.filter((mentor) =>
      [mentor.name, mentor.role, mentor.quote]
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [homeSearch, mentorsList]);

  const featuredMentor = mentorsList[0];

  // ==========================================================
  // HOME SCREEN UI
  // ==========================================================

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar
        barStyle="light-content"
        translucent
        backgroundColor="transparent"
      />

      <View style={styles.paperCanvas} />

      <KeyboardAvoidingView style={styles.mainContainer} behavior="padding">
        <Animated.View style={[styles.mainContainer, { opacity: fadeAnim }]}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {/* WELCOME HEADER */}

            <View style={styles.welcomeRow}>
              <View style={styles.welcomeCopy}>
                <Text style={styles.welcomeTitle} accessibilityRole="header">
                  {t(getGreetingKey())}{"\n"}
                  {profile.name.split(" ")[0]}
                </Text>

                <Text style={styles.welcomeSubtitle}>
                  {t("home.tagline")}
                </Text>
              </View>

              <View style={styles.headerActions}>

                {/* NOTIFICATION BELL */}

                <Pressable
                  style={styles.notificationPressable}
                  onPress={() =>
                    Alert.alert(
                      "Notifications",
                      "You’re all caught up on your memories."
                    )
                  }
                  onPressIn={handleNotificationPressIn}
                  onPressOut={handleNotificationPressOut}
                  onHoverIn={() => setIsNotificationHovered(true)}
                  onHoverOut={() => setIsNotificationHovered(false)}
                  accessibilityRole="button"
                  accessibilityLabel="Notifications"
                >
                  <Animated.View
                    style={[
                      styles.notificationButton,
                      {
                        transform: [{ scale: notificationScale }],
                        backgroundColor: notificationBackground,
                        borderColor: isNotificationHovered
                          ? "rgba(8, 127, 140, 0.65)"
                          : "rgba(8, 127, 140, 0.25)",
                        shadowOpacity: isNotificationHovered ? 0.28 : 0.12,
                      },
                    ]}
                  >
                    <Animated.View
                      pointerEvents="none"
                      style={[
                        styles.notificationGlow,
                        {
                          opacity: notificationGlowOpacity,
                        },
                      ]}
                    />

                    <Ionicons
                      name="notifications-outline"
                      size={23}
                      color={SystemColors.blue}
                    />

                    <View style={styles.notificationDot} />
                  </Animated.View>
                </Pressable>

                {/* PROFILE AVATAR */}

                <TouchableOpacity
                  style={styles.profileAvatarBtn}
                  activeOpacity={0.8}
                  onPress={() => router.push("/profile")}
                  accessibilityRole="button"
                  accessibilityLabel="Open your profile"
                >
                  <Image
                    source={{ uri: profile.avatarUri }}
                    style={styles.profileAvatar}
                  />
                </TouchableOpacity>

              </View>
            </View>

            {/* SEARCH BAR */}

            <View
              style={[
                styles.homeSearch,
                isSearchFocused && [
                  styles.homeSearchFocused,
                  {
                    borderColor: alphaColor(SystemColors.blue, 0.72),
                    boxShadow: `0px 0px 14px ${alphaColor(SystemColors.blue, 0.24)}`,
                  },
                ],
              ]}
            >
              <Ionicons
                name="search-outline"
                size={17}
                color={
                  isSearchFocused
                    ? SystemColors.blue
                    : SystemColors.secondaryLabel
                }
              />

              <TextInput
                value={homeSearch}
                onChangeText={setHomeSearch}
                onFocus={() => setIsSearchFocused(true)}
                onBlur={() => setIsSearchFocused(false)}
                placeholder={t("home.search")}
                placeholderTextColor={SystemColors.secondaryLabel}
                selectionColor={SystemColors.blue}
                style={styles.homeSearchInput}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                accessibilityRole="search"
                accessibilityLabel={t("home.search")}
              />

              {homeSearch.length > 0 && (
                <TouchableOpacity
                  onPress={() => setHomeSearch("")}
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons
                    name="close-circle"
                    size={18}
                    color={Palette.textSecondary}
                  />
                </TouchableOpacity>
              )}
            </View>

            {/* QUICK ACTIONS */}

            <View style={styles.quickActionsContainer}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.quickActionsScroll}
              >
                <QuickAction
                  icon="person"
                  label={t("home.action.addMentor")}
                  color={Palette.accentSky}
                  onPress={() => router.push("/create-mentor")}
                />

                <QuickAction
                  icon="add"
                  label={t("home.action.addMemory")}
                  color={Palette.accentMint}
                  badge="+"
                  isSelected={isAddModalOpen}
                  onPress={() => setIsAddModalOpen(true)}
                />

                <QuickAction
                  icon="heart"
                  label={t("home.action.appreciation")}
                  color={Palette.accentCoral}
                  onPress={() => router.push("/create-tribute")}
                />

                <QuickAction
                  icon="mic"
                  label={t("home.action.voiceNote")}
                  color={Palette.accentAmber}
                  isSelected={isVoiceRecorderOpen}
                  onPress={() => setIsVoiceRecorderOpen(true)}
                />

                <QuickAction
                  icon="time"
                  label={t("home.action.timeline")}
                  color={Palette.accentSky}
                  onPress={() => router.push("/memory-wall")}
                />
              </ScrollView>
            </View>

            {/* WEB APP QR PROMPT */}

            {isBrowser && (
              <View
                style={[
                  styles.webQrPrompt,
                  windowWidth < 480 && styles.webQrPromptNarrow,
                ]}
              >
                <View
                  style={[
                    styles.webQrPromptIcon,
                    windowWidth < 480 && styles.webQrPromptIconNarrow,
                  ]}
                >
                  <Ionicons
                    name="phone-portrait-outline"
                    size={26}
                    color={SystemColors.label}
                  />
                </View>

                <View style={styles.webQrPromptCopy}>
                  <Text style={styles.webQrPromptTitle}>
                    Take your memories with you
                  </Text>

                  <Text style={styles.webQrPromptSubtitle}>
                    Birthday reminders and tributes, wherever you are.
                  </Text>
                </View>

                <TouchableOpacity
                  style={[
                    styles.webQrPromptButton,
                    windowWidth < 480 && styles.webQrPromptButtonNarrow,
                  ]}
                  onPress={() => openQrModal("https://honodem.com", "show")}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel="Get the app"
                >
                  <Text style={styles.webQrPromptButtonText}>
                    Get the App
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* FEATURED MENTOR */}

            {featuredMentor ? (
              <View style={styles.featuredStory}>
                <Image
                  source={{ uri: featuredMentor.avatar }}
                  style={styles.featuredStoryImage}
                  resizeMode="cover"
                  accessibilityLabel={`Portrait of ${featuredMentor.name}`}
                />

                <LinearGradient
                  colors={[
                    "transparent",
                    "rgba(0,0,0,0.28)",
                    "rgba(0,0,0,0.96)",
                  ]}
                  locations={[0, 0.38, 1]}
                  style={styles.featuredStoryOverlay}
                />

                <View style={styles.featuredStoryContent}>
                  <View style={styles.featuredStoryBadge}>
                    <Text style={styles.featuredStoryBadgeText}>
                      Featured Mentor
                    </Text>
                  </View>

                  <Text style={styles.featuredStoryQuote} numberOfLines={3}>
                    &ldquo;{featuredMentor.quote}&rdquo;
                  </Text>

                  <Text
                    style={styles.featuredStoryMentor}
                    numberOfLines={1}
                  >
                    {featuredMentor.name} · {featuredMentor.role}
                  </Text>

                  <TouchableOpacity
                    style={styles.watchStoryButton}
                    activeOpacity={0.85}
                    onPress={() => handleOpenMentor(featuredMentor)}
                    accessibilityRole="button"
                    accessibilityLabel={`View ${featuredMentor.name}'s profile`}
                  >
                    <Text style={styles.watchStoryText}>
                      View Profile
                    </Text>

                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color="#FFFFFF"
                    />
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View
                style={[
                  styles.emptyMentorCard,
                  {
                    borderColor: isLight
                      ? "rgba(180, 130, 10, 0.28)"
                      : "rgba(255, 214, 10, 0.22)",
                    boxShadow: isLight
                      ? "0px 10px 28px rgba(0, 0, 0, 0.08)"
                      : "0px 16px 38px rgba(0, 0, 0, 0.7), 0px 0px 28px rgba(255, 200, 30, 0.07)",
                  },
                ]}
              >
                <LinearGradient
                  colors={
                    isLight
                      ? ["#FFFDF5", "#FAF4E1", "#F4EFE0"]
                      : ["#242014", "#17171B", "#111114"]
                  }
                  start={{ x: 0.9, y: 0 }}
                  end={{ x: 0.1, y: 1 }}
                  style={styles.emptyMentorGradient}
                >
                  <View
                    pointerEvents="none"
                    style={[
                      styles.emptyMentorInnerFrame,
                      {
                        borderColor: isLight
                          ? "rgba(180, 130, 10, 0.14)"
                          : "rgba(255, 214, 10, 0.11)",
                      },
                    ]}
                  />

                  <View
                    pointerEvents="none"
                    style={styles.emptyMentorQuoteWatermark}
                  >
                    <Svg
                      width={96}
                      height={68}
                      viewBox="0 0 96 68"
                      fill="none"
                    >
                      <Path
                        d="M36 6C21 13 13 24 13 39C13 51 20 60 31 60C39 60 45 54 45 46C45 38 39 33 32 33C29 33 27 34 25 35C26 25 32 17 41 12L36 6ZM78 6C63 13 55 24 55 39C55 51 62 60 73 60C81 60 87 54 87 46C87 38 81 33 74 33C71 33 69 34 67 35C68 25 74 17 83 12L78 6Z"
                        fill={
                          isLight
                            ? "rgba(180, 130, 10, 0.08)"
                            : "rgba(255, 214, 10, 0.07)"
                        }
                      />
                    </Svg>
                  </View>

                  <View
                    style={[
                      styles.emptyMentorBadge,
                      {
                        backgroundColor: isLight
                          ? "rgba(217, 155, 38, 0.14)"
                          : "rgba(180, 128, 30, 0.18)",
                        borderColor: isLight
                          ? "rgba(217, 155, 38, 0.35)"
                          : "rgba(255, 204, 51, 0.28)",
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.emptyMentorBadgeDot,
                        {
                          backgroundColor: isLight ? "#C98A00" : "#FFD233",
                        },
                      ]}
                    />

                    <Text
                      style={[
                        styles.featuredStoryBadgeText,
                        styles.emptyMentorBadgeText,
                        { color: isLight ? "#9A6700" : "#F5B935" },
                      ]}
                    >
                      Honour Your Mentor
                    </Text>
                  </View>

                  <Text
                    style={[
                      styles.featuredStoryQuote,
                      styles.emptyMentorQuote,
                      { color: isLight ? "#1C1C1E" : "#FFFFFF" },
                    ]}
                  >
                    A mentor empowers you to see a possible future, and believe it can be obtained.
                  </Text>

                  <View
                    style={[
                      styles.emptyMentorDivider,
                      {
                        backgroundColor: isLight ? "#D49B00" : "#FFC815",
                      },
                    ]}
                  />

                  <Text
                    style={[
                      styles.featuredStoryMentor,
                      styles.emptyMentorSubtitle,
                      {
                        color: isLight
                          ? "rgba(60, 60, 67, 0.78)"
                          : "rgba(235, 235, 245, 0.65)",
                      },
                    ]}
                  >
                    Start honouring the teachers, coaches, and leaders who shaped you.
                  </Text>

                  <TouchableOpacity
                    style={styles.emptyMentorCtaWrap}
                    activeOpacity={0.86}
                    onPress={() => router.push("/create-mentor")}
                    accessibilityRole="button"
                    accessibilityLabel="Add your first mentor"
                  >
                    <LinearGradient
                      colors={["#FFE033", "#F4C200"]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.emptyMentorCtaGradient}
                    >
                      <Text
                        style={[
                          styles.watchStoryText,
                          styles.emptyMentorCtaText,
                        ]}
                      >
                        Add Your First Mentor
                      </Text>

                      <Ionicons
                        name="arrow-forward"
                        size={17}
                        color="#111113"
                      />
                    </LinearGradient>
                  </TouchableOpacity>
                </LinearGradient>
              </View>
            )}

            {/* FOLLOWING FEED */}

            <FollowingFeed />

            {/* PEOPLE WHO SHAPED YOU */}

            <View style={styles.mentorsDarkSection}>
              <View style={styles.mentorSectionHeader}>
                <Text
                  style={styles.mentorSectionTitle}
                  accessibilityRole="header"
                >
                  People Who Made a Difference
                </Text>

                <TouchableOpacity
                  onPress={() => router.push("/memory-wall")}
                  activeOpacity={0.6}
                  style={styles.mentorSectionActionTouch}
                  accessibilityRole="button"
                  accessibilityLabel="See all mentors"
                >
                  <Text style={styles.mentorSectionAction}>
                    See All
                  </Text>
                </TouchableOpacity>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.mentorsScroll}
                decelerationRate="fast"
                snapToInterval={244}
                snapToAlignment="start"
              >
                {filteredMentors.map((mentor, idx) => (
                  <MentorCard
                    key={mentor.id}
                    mentor={mentor}
                    index={idx}
                    cardWidth={230}
                    onBookmarkToggle={handleBookmarkToggle}
                    onPress={() => handleOpenMentor(mentor)}
                  />
                ))}

                {filteredMentors.length === 0 && (
                  <Text style={styles.noMentorsText}>
                    No mentors match “{homeSearch.trim()}”.
                  </Text>
                )}
              </ScrollView>
            </View>

            {/* A LESSON I CARRY */}

            <View style={styles.lessonSection}>
              <View style={styles.lessonCard}>
                <View style={styles.lessonWaxSeal}>
                  <Ionicons
                    name="bookmark"
                    size={16}
                    color={SystemColors.yellow}
                  />
                </View>

                <Text style={styles.lessonHeaderLabel}>
                  A Lesson I Carry
                </Text>

                <Text style={styles.lessonQuoteText}>
                  &ldquo;Your mentor may leave the room, but their lessons never have to.&rdquo;
                </Text>

                <View style={styles.lessonAuthorRow}>
                  <View style={styles.tealDividerLine} />

                  <Text style={styles.lessonAuthor}>
                    — From Mr. Daniel, Professor of Philosophy
                  </Text>
                </View>
              </View>
            </View>

            {/* MEMORY WALL */}

            <SectionHeader
              title="Your Memory Wall"
              subtitle="Little moments. Lifelong impact."
              isDark
            />

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {MEMORY_WALL_FILTERS.map((filter) => (
                <MemoryFilterPill
                  key={filter.id}
                  label={filter.label}
                  icon={filter.icon}
                  color={filter.color}
                  isActive={selectedTag === filter.id}
                  onPress={() => setSelectedTag(filter.id)}
                />
              ))}
            </ScrollView>

            <MemoryCollage
              memories={filteredMemories}
              onOpen={handleOpenHomeMemory}
            />

            {/* PEOPLE TO FOLLOW */}

            <PeopleSuggestions />

            {/* ADD MEMORY CALLOUT */}

            <View style={styles.addCalloutWrapper}>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setIsAddModalOpen(true)}
                style={styles.addCalloutBtn}
                accessibilityRole="button"
                accessibilityLabel="Add to your memory wall"
              >
                <LinearGradient
                  colors={["transparent", "transparent"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.addCalloutGradient}
                >
                  <View style={styles.addCalloutIconWrap}>
                    <Ionicons
                      name="sparkles"
                      size={20}
                      color={Palette.accentAmber}
                    />
                  </View>

                  <View style={styles.addCalloutTextWrap}>
                    <Text style={styles.addCalloutTitle}>
                      Add to Your Memory Wall
                    </Text>

                    <Text style={styles.addCalloutSub}>
                      Record a voice note, photo, or handwritten lesson
                    </Text>
                  </View>

                  <Ionicons
                    name="add-circle"
                    size={30}
                    color={SystemColors.blue}
                  />
                </LinearGradient>
              </TouchableOpacity>
            </View>

            {/* MENTOR TIMELINE */}

            {userTimelineNodes.length > 0 && (
              <TimelinePreview
                nodes={userTimelineNodes}
                onViewFullPress={() => router.push("/memory-wall")}
              />
            )}

            {/* DAILY GRATITUDE PROMPT */}

            <View style={styles.promptSection}>
              <View style={styles.promptCard}>
                <View style={styles.promptHeader}>
                  <Ionicons
                    name="bulb-outline"
                    size={18}
                    color={Palette.accentAmber}
                  />

                  <Text style={styles.promptTag}>
                    Today&apos;s Reflection
                  </Text>
                </View>

                <Text style={styles.promptQuestion}>
                  &ldquo;What is one lesson from your mentor that you still use today?&rdquo;
                </Text>

                {hasSubmittedReflection ? (
                  <View style={styles.promptSuccessBox}>
                    <Ionicons
                      name="checkmark-circle"
                      size={18}
                      color={Palette.accentMint}
                    />

                    <Text style={styles.promptSuccessText}>
                      Reflection saved to your memory album!
                    </Text>
                  </View>
                ) : (
                  <View style={styles.promptInputRow}>
                    <TextInput
                      value={reflectionInput}
                      onChangeText={setReflectionInput}
                      placeholder="Write your answer…"
                      placeholderTextColor={Palette.textMuted}
                      style={styles.promptInput}
                      selectionColor={SystemColors.blue}
                      returnKeyType="done"
                      onSubmitEditing={handleSaveReflection}
                      accessibilityLabel="Your reflection"
                    />

                    <TouchableOpacity
                      onPress={handleSaveReflection}
                      activeOpacity={0.6}
                      style={styles.promptSubmitBtn}
                      accessibilityRole="button"
                      accessibilityLabel="Save reflection"
                    >
                      <Ionicons
                        name="arrow-up-circle"
                        size={30}
                        color={
                          reflectionInput.trim()
                            ? SystemColors.blue
                            : SystemColors.tertiaryLabel
                        }
                      />
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </View>

            {/* VOICE OF GRATITUDE */}

            <SectionHeader
              title="Words They Should Hear"
              subtitle="Spoken gratitude and audio keepsakes"
              isDark
            />

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.voiceScroll}
            >
              {voiceNotes.map((vn) => (
                <VoiceNoteCard key={vn.id} voiceNote={vn} />
              ))}
            </ScrollView>

            {/* ACHIEVEMENTS */}

            {userAchievements.length > 0 && (
              <>
                <SectionHeader
                  title="Achievements Inspired By Them"
                  subtitle="Milestones made possible by their faith in you"
                  isDark
                />

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.achievementsScroll}
                >
                  {userAchievements.map((ach, idx) => (
                    <AchievementCard
                      key={ach.id}
                      achievement={ach}
                      index={idx}
                      onPress={() => {
                        setSelectedAchievementModal(ach);
                        setIsAchievementModalOpen(true);
                      }}
                    />
                  ))}
                </ScrollView>
              </>
            )}

            {/* GRATITUDE AND KEEPSAKES */}

            {communityGratitude.length > 0 && (
              <>
                <SectionHeader
                  title="Gratitude & Keepsakes"
                  subtitle="Heartfelt dedications from your archive"
                  isDark
                />

                {communityGratitude.map((post) => (
                  <GratitudeCard
                    key={post.id}
                    post={post}
                    onPress={() =>
                      Alert.alert(
                        `Honouring ${post.mentorName}`,
                        `${post.authorName} · ${post.location}\n\n${post.message}`
                      )
                    }
                    onDelete={() => handleDeleteGratitude(post)}
                  />
                ))}
              </>
            )}

            {/* BOTTOM SPACING */}

            <View style={{ height: Math.max(insets.bottom + 72, 110) }} />

          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>

      {/* FLOATING BOTTOM NAVIGATION */}

      <BottomNavigation
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab);
        }}
        onCreatePress={() => setIsAddModalOpen(true)}
      />

      {/* ADD MEMORY MODAL */}

      <AddMemoryModal
        visible={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSelectOption={(optionKey) => {
          handleCreateFromModal(optionKey);
        }}
      />

      {/* VOICE RECORDER MODAL */}

      <VoiceRecorderModal
        visible={isVoiceRecorderOpen}
        onClose={() => setIsVoiceRecorderOpen(false)}
        onSave={handleSaveVoiceRecording}
      />

      {/* ACHIEVEMENT DETAIL MODAL */}

      <AchievementDetailModal
        visible={isAchievementModalOpen}
        achievement={selectedAchievementModal}
        onClose={() => setIsAchievementModalOpen(false)}
        onViewMentor={(mentorName) => {
          setIsAchievementModalOpen(false);

          const found = mentorsList.find(
            (m) => m.name.toLowerCase() === mentorName.toLowerCase()
          );

          if (found) {
            handleOpenMentor(found);
          } else {
            router.push("/memory-wall");
          }
        }}
      />

    </SafeAreaView>
  );
}

// ==========================================================
// STYLES
// ==========================================================

const styles = StyleSheet.create({

  safeArea: {
    flex: 1,
    backgroundColor: SystemColors.systemBackground,
  },

  paperCanvas: {
    ...StyleSheet.absoluteFill,
    backgroundColor: SystemColors.systemBackground,
  },

  mainContainer: {
    flex: 1,
  },

  scrollContent: {
    paddingTop: 8,
  },

  // WELCOME HEADER

  welcomeRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    paddingHorizontal: Layout.margin,
    marginBottom: 16,
  },

  welcomeCopy: {
    flex: 1,
    paddingRight: 10,
  },

  welcomeTitle: {
    ...TextStyles.largeTitle,
    color: SystemColors.label,
  },

  welcomeSubtitle: {
    ...TextStyles.subheadline,
    color: SystemColors.secondaryLabel,
    marginTop: 4,
  },

  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },

  // ========================================================
  // NOTIFICATION BELL STYLES
  // ========================================================

  notificationPressable: {
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
  },

  notificationButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    overflow: "visible",

    shadowColor: "#087F8C",

    shadowOffset: {
      width: 0,
      height: 3,
    },

    shadowRadius: 12,
    elevation: 5,
  },

  notificationGlow: {
    position: "absolute",
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#087F8C",
  },

  notificationDot: {
    position: "absolute",
    top: 5,
    right: 5,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: "#FF5A70",
    borderWidth: 1.5,
    borderColor: SystemColors.systemBackground,
  },

  // PROFILE AVATAR

  profileAvatarBtn: {
    width: 36,
    height: 36,
    margin: 4,
    borderRadius: 18,
    overflow: "hidden",
    backgroundColor: SystemColors.tertiarySystemBackground,
  },

  profileAvatar: {
    width: "100%",
    height: "100%",
  },

  // SEARCH BAR

  homeSearch: {
    height: 36,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginHorizontal: Layout.margin,
    paddingHorizontal: 8,
    backgroundColor: SystemColors.tertiarySystemFill,
    borderRadius: Layout.radiusSmall,
    borderWidth: 1.2,
    borderColor: "transparent",
    marginBottom: 20,
  },

  homeSearchFocused: {
    backgroundColor: SystemColors.secondarySystemFill,
  },

  homeSearchInput: {
    flex: 1,
    paddingVertical: 0,
    ...TextStyles.body,
    color: SystemColors.label,
  },

  // FEATURED STORY

  featuredStory: {
    height: 360,
    marginHorizontal: Layout.margin,
    marginBottom: 8,
    borderRadius: Layout.radiusXL,
    overflow: "hidden",
    backgroundColor: SystemColors.secondarySystemBackground,
  },

  featuredStoryImage: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },

  featuredStoryOverlay: {
    ...StyleSheet.absoluteFill,
  },

  featuredStoryContent: {
    position: "absolute",
    left: 20,
    right: 20,
    bottom: 20,
    alignItems: "flex-start",
  },

  featuredStoryBadge: {
    backgroundColor: "rgba(255, 255, 255, 0.18)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 10,
  },

  featuredStoryBadgeText: {
    ...TextStyles.caption1,
    fontWeight: "600",
    color: "#FFFFFF",
  },

  featuredStoryQuote: {
    ...TextStyles.title2,
    color: "#FFFFFF",
    fontFamily: AppFonts.displaySans,
    marginBottom: 6,
  },

  featuredStoryMentor: {
    ...TextStyles.subheadline,
    color: "rgba(235, 235, 245, 0.8)",
  },

  watchStoryButton: {
    minHeight: Layout.minTouch,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: 18,
    marginTop: 14,
    borderRadius: Layout.minTouch / 2,
    backgroundColor: "rgba(255, 255, 255, 0.22)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.35)",
  },

  watchStoryText: {
    ...TextStyles.subheadline,
    fontWeight: "600",
    color: "#FFFFFF",
  },

  // EMPTY MENTOR CARD

  emptyMentorCard: {
    minHeight: 376,
    marginHorizontal: Layout.margin,
    marginBottom: 12,
    borderRadius: 24,
    borderWidth: 1,
    overflow: "hidden",
  },

  emptyMentorGradient: {
    minHeight: 376,
    paddingHorizontal: 24,
    paddingVertical: 30,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },

  emptyMentorInnerFrame: {
    position: "absolute",
    top: 7,
    left: 7,
    right: 7,
    bottom: 7,
    borderRadius: 18,
    borderWidth: 1,
  },

  emptyMentorQuoteWatermark: {
    position: "absolute",
    top: 8,
    alignSelf: "center",
  },

  emptyMentorBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    marginBottom: 22,
  },

  emptyMentorBadgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    boxShadow: "0px 0px 8px rgba(255, 210, 51, 0.75)",
  },

  emptyMentorBadgeText: {
    fontSize: 12.5,
    fontWeight: "600",
    letterSpacing: 0.2,
  },

  emptyMentorQuote: {
    fontSize: 22,
    lineHeight: 31,
    fontWeight: "600",
    textAlign: "center",
    marginBottom: 0,
    maxWidth: 310,
  },

  emptyMentorDivider: {
    width: 36,
    height: 3,
    borderRadius: 1.5,
    marginVertical: 18,
    boxShadow: "0px 0px 10px rgba(255, 200, 21, 0.45)",
  },

  emptyMentorSubtitle: {
    textAlign: "center",
    lineHeight: 21,
    maxWidth: 280,
  },

  emptyMentorCtaWrap: {
    width: "100%",
    maxWidth: 310,
    marginTop: 24,
    borderRadius: 999,
    overflow: "hidden",
    boxShadow: "0px 8px 24px rgba(255, 212, 26, 0.28)",
  },

  emptyMentorCtaGradient: {
    minHeight: 50,
    paddingHorizontal: 26,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 999,
  },

  emptyMentorCtaText: {
    color: "#111113",
    fontSize: 15.5,
    fontWeight: "700",
  },

  // MENTOR SECTION

  mentorSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Layout.margin,
    marginTop: 24,
    marginBottom: 8,
  },

  mentorSectionTitle: {
    ...TextStyles.title2,
    color: SystemColors.label,
    flexShrink: 1,
  },

  mentorSectionActionTouch: {
    minHeight: Layout.minTouch,
    justifyContent: "center",
    paddingLeft: 8,
  },

  mentorSectionAction: {
    ...TextStyles.body,
    color: SystemColors.blue,
  },

  noMentorsText: {
    ...TextStyles.subheadline,
    color: SystemColors.secondaryLabel,
    paddingHorizontal: Layout.margin,
  },

  // QUICK ACTIONS

  quickActionsContainer: {
    marginBottom: 10,
  },

  quickActionsScroll: {
    paddingHorizontal: Layout.margin,
    paddingTop: 6,
    paddingBottom: 10,
  },

  mentorsDarkSection: {
    marginBottom: 8,
  },

  mentorsScroll: {
    paddingLeft: Layout.margin,
    paddingRight: 4,
    marginBottom: 4,
  },

  // LESSON SECTION

  lessonSection: {
    marginHorizontal: Layout.margin,
    marginTop: 24,
    marginBottom: 8,
  },

  lessonCard: {
    borderRadius: Layout.radiusLarge,
    padding: 20,
    backgroundColor: SystemColors.secondarySystemBackground,
    position: "relative",
  },

  lessonWaxSeal: {
    position: "absolute",
    top: 16,
    right: 16,
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: "rgba(255, 214, 10, 0.18)",
    justifyContent: "center",
    alignItems: "center",
  },

  lessonHeaderLabel: {
    ...TextStyles.footnote,
    fontWeight: "600",
    color: SystemColors.secondaryLabel,
    marginBottom: 10,
  },

  lessonQuoteText: {
    ...TextStyles.title3,
    fontWeight: "400",
    lineHeight: 27,
    color: SystemColors.label,
    fontFamily: AppFonts.body,
  },

  lessonAuthorRow: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  tealDividerLine: {
    width: 16,
    height: StyleSheet.hairlineWidth * 2,
    backgroundColor: SystemColors.secondaryLabel,
  },

  lessonAuthor: {
    ...TextStyles.subheadline,
    color: SystemColors.secondaryLabel,
    flexShrink: 1,
  },

  // FILTER ROW

  filterRow: {
    paddingHorizontal: Layout.margin,
    gap: 8,
    marginBottom: 16,
  },

  filterPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    minHeight: 36,
    borderRadius: 999,
    backgroundColor: SystemColors.tertiarySystemFill,
  },

  filterPillActive: {
    backgroundColor: SystemColors.label,
  },

  filterText: {
    ...TextStyles.subheadline,
    fontWeight: "500",
    color: SystemColors.label,
  },

  filterTextActive: {
    color: SystemColors.inverseLabel,
    fontWeight: "600",
  },

  // MEMORY WALL

  memoryWallContainer: {
    paddingHorizontal: Layout.margin,
  },

  // ADD MEMORY CALLOUT

  addCalloutWrapper: {
    marginHorizontal: Layout.margin,
    marginTop: 12,
    marginBottom: 24,
  },

  addCalloutBtn: {
    borderRadius: Layout.radiusLarge,
    overflow: "hidden",
  },

  addCalloutGradient: {
    backgroundColor: SystemColors.secondarySystemBackground,
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    minHeight: 72,
    gap: 12,
  },

  addCalloutIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: "rgba(255, 214, 10, 0.18)",
    justifyContent: "center",
    alignItems: "center",
  },

  addCalloutTextWrap: {
    flex: 1,
  },

  addCalloutTitle: {
    ...TextStyles.headline,
    color: SystemColors.label,
  },

  addCalloutSub: {
    ...TextStyles.footnote,
    color: SystemColors.secondaryLabel,
    marginTop: 2,
  },

  // DAILY PROMPT

  promptSection: {
    marginHorizontal: Layout.margin,
    marginBottom: 24,
  },

  promptCard: {
    padding: 20,
    borderRadius: Layout.radiusLarge,
    backgroundColor: SystemColors.secondarySystemBackground,
  },

  promptHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 8,
  },

  promptTag: {
    ...TextStyles.footnote,
    fontWeight: "600",
    color: SystemColors.secondaryLabel,
  },

  promptQuestion: {
    ...TextStyles.body,
    color: SystemColors.label,
    marginBottom: 14,
  },

  promptInputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: SystemColors.tertiarySystemFill,
    borderRadius: Layout.radiusMedium,
    paddingLeft: 14,
    minHeight: Layout.controlHeight,
  },

  promptInput: {
    flex: 1,
    ...TextStyles.body,
    color: SystemColors.label,
    paddingVertical: 10,
  },

  promptSubmitBtn: {
    width: Layout.minTouch,
    height: Layout.minTouch,
    justifyContent: "center",
    alignItems: "center",
  },

  promptSuccessBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(48, 209, 88, 0.15)",
    padding: 12,
    borderRadius: Layout.radiusSmall,
  },

  promptSuccessText: {
    ...TextStyles.subheadline,
    color: SystemColors.label,
    flexShrink: 1,
  },

  // VOICE & ACHIEVEMENTS

  voiceScroll: {
    paddingLeft: Layout.margin,
    paddingRight: 4,
  },

  achievementsScroll: {
    paddingLeft: Layout.margin,
    paddingRight: 4,
  },

  // WEB QR PROMPT

  webQrPrompt: {
    marginHorizontal: Layout.margin,
    marginBottom: 20,
    backgroundColor: SystemColors.secondarySystemBackground,
    borderRadius: Layout.radiusLarge,
    paddingHorizontal: 16,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },

  webQrPromptIcon: {
    width: 56,
    height: 56,
    borderRadius: 13,
    backgroundColor: SystemColors.tertiarySystemBackground,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },

  webQrPromptNarrow: {
    flexWrap: "wrap",
    padding: 14,
    gap: 10,
  },

  webQrPromptIconNarrow: {
    width: 52,
    height: 52,
    borderRadius: 16,
  },

  webQrPromptCopy: {
    flex: 1,
    minWidth: 140,
    gap: 4,
  },

  webQrPromptTitle: {
    ...TextStyles.headline,
    color: SystemColors.label,
  },

  webQrPromptSubtitle: {
    ...TextStyles.footnote,
    color: SystemColors.secondaryLabel,
  },

  webQrPromptButton: {
    marginLeft: "auto",
    minHeight: Layout.minTouch,
    paddingHorizontal: 18,
    borderRadius: Layout.minTouch / 2,
    backgroundColor: SystemColors.blue,
    alignItems: "center",
    justifyContent: "center",
  },

  webQrPromptButtonNarrow: {
    minHeight: Layout.minTouch,
  },

  webQrPromptButtonText: {
    ...TextStyles.subheadline,
    fontWeight: "600",
    color: SystemColors.label,
  },
});
