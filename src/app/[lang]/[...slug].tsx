import React, { useEffect, useMemo } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { languageService, normalizeLanguage } from "@/i18n";

import HomeScreen from "../home";
import LoginScreen from "../login";
import RegisterScreen from "../register";
import OnboardingScreen from "../onboarding";
import DiscoverScreen from "../discover";
import KindnessScreen from "../kindness";
import DonateScreen from "../donate";
import CreateScreen from "../create";
import ProfileScreen from "../profile";
import ProfileEditScreen from "../profile-edit";
import ProfileSetupScreen from "../profile-setup";
import SettingsScreen from "../settings";
import MemoryWallScreen from "../memory-wall";
import SavedItemsScreen from "../saved-items";
import MemoriesScreen from "../memories";
import TributesScreen from "../tributes";
import CreateMentorScreen from "../create-mentor";
import CreateTributeScreen from "../create-tribute";
import ForgotPasswordScreen from "../forgot-password";
import UploadMemoryScreen from "../upload-memory";
import JourneyTimelineScreen from "../journey-timeline";
import MemoScreen from "../memo";
import NoteScreen from "../note";
import OpenLetterScreen from "../open-letter";
import TributeDesignScreen from "../tribute-design";
import TributePreviewScreen from "../tribute-preview";
import CreationStudioScreen from "../creation-studio";

const SCREEN_MAP: Record<string, React.ComponentType> = {
  home: HomeScreen,
  login: LoginScreen,
  register: RegisterScreen,
  onboarding: OnboardingScreen,
  discover: DiscoverScreen,
  kindness: KindnessScreen,
  donate: DonateScreen,
  create: CreateScreen,
  profile: ProfileScreen,
  "profile-edit": ProfileEditScreen,
  "profile-setup": ProfileSetupScreen,
  settings: SettingsScreen,
  "memory-wall": MemoryWallScreen,
  "saved-items": SavedItemsScreen,
  memories: MemoriesScreen,
  tributes: TributesScreen,
  "create-mentor": CreateMentorScreen,
  "create-tribute": CreateTributeScreen,
  "forgot-password": ForgotPasswordScreen,
  "upload-memory": UploadMemoryScreen,
  "journey-timeline": JourneyTimelineScreen,
  memo: MemoScreen,
  note: NoteScreen,
  "open-letter": OpenLetterScreen,
  "tribute-design": TributeDesignScreen,
  "tribute-preview": TributePreviewScreen,
  "creation-studio": CreationStudioScreen,
};

const DETAIL_ROUTES = new Set(["mentor-profile", "memory-detail", "stories", "people"]);

export default function LocalizedRouteDispatcher() {
  const { lang, slug } = useLocalSearchParams<{ lang: string; slug: string[] | string }>();
  const normalizedLang = normalizeLanguage(lang);
  const parts = useMemo(() => (Array.isArray(slug) ? slug : slug ? [slug] : []), [slug]);
  const head = (parts[0] || "home").toLowerCase();
  const tail = parts.slice(1).join("/");

  useEffect(() => {
    if (!normalizedLang) {
      router.replace("/en/home" as never);
      return;
    }

    void languageService.set(normalizedLang);

    if (lang && lang.toLowerCase() !== normalizedLang) {
      const rest = parts.length > 0 ? `/${parts.join("/")}` : "/home";
      router.replace(`/${normalizedLang}${rest}` as never);
      return;
    }

    if (DETAIL_ROUTES.has(head) && tail) {
      router.replace(`/${head}/${tail}` as never);
      return;
    }

    if (!SCREEN_MAP[head]) {
      router.replace(`/${normalizedLang}/home` as never);
    }
  }, [head, lang, normalizedLang, parts, tail]);

  if (!normalizedLang) {
    return null;
  }

  const TargetComponent = SCREEN_MAP[head] || HomeScreen;
  return <TargetComponent />;
}
