import React, { useEffect } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { languageService, normalizeLanguage } from "@/i18n";
import { getAuthToken } from "@/services/api";
import OnboardingScreen from "../onboarding";

export default function LanguageIndexScreen() {
  const { lang } = useLocalSearchParams<{ lang: string }>();
  const normalized = normalizeLanguage(lang);

  useEffect(() => {
    if (!normalized) {
      router.replace("/onboarding");
      return;
    }
    void languageService.set(normalized);
    if (lang && lang.toLowerCase() !== normalized) {
      router.replace(`/${normalized}` as never);
      return;
    }
    getAuthToken()
      .then((token) => {
        if (token) {
          router.replace(`/${normalized}/home` as never);
        }
      })
      .catch(() => {});
  }, [lang, normalized]);

  return <OnboardingScreen />;
}
