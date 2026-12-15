import { Platform } from "react-native";
import { router } from "expo-router";
import { languageService, normalizeLanguage, type Language } from "@/i18n";

/** Extracts a valid language prefix from a pathname like `/hn/login` or `/en/home`. */
export function extractLanguageFromPath(pathname?: string | null): Language | null {
  if (!pathname) return null;
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length === 0) return null;
  return normalizeLanguage(segments[0]);
}

/** Strips an optional leading `/{lang}` prefix, returning a normalized path starting with `/`. */
export function stripLanguagePrefix(pathname?: string | null): string {
  if (!pathname) return "/";
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length === 0) return "/";
  if (normalizeLanguage(segments[0])) {
    const rest = segments.slice(1).join("/");
    return rest ? `/${rest}` : "/";
  }
  return `/${segments.join("/")}`;
}

/** Builds a language-prefixed route like `/en/home` or `/hn/login`. */
export function buildLanguagePath(lang: Language, pathname?: string | null): string {
  const clean = stripLanguagePrefix(pathname);
  if (clean === "/") {
    return `/${lang}`;
  }
  return `/${lang}${clean}`;
}

/**
 * Sets the active language and redirects to the dedicated `/{lang}/...` route
 * (e.g. `/en/home`, `/hn/login`).
 */
export async function switchLanguageAndRedirect(
  nextLang: Language,
  currentPathname?: string | null
): Promise<void> {
  await languageService.set(nextLang);
  const resolvedPath =
    currentPathname ||
    (Platform.OS === "web" && typeof window !== "undefined" ? window.location.pathname : "/home");
  const target = buildLanguagePath(nextLang, resolvedPath);
  router.replace(target as never);
}

/** Returns the active origin when running locally on web, or a helpful LAN fallback. */
export function getLocalOriginUrl(): string {
  if (Platform.OS === "web" && typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }
  return "http://localhost:8081";
}

export const GLOBAL_HONODEM_ORIGIN = "https://honodem.com";
