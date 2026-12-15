/**
 * Multi-language i18n with URL-based routing support (`/{lang}/home`, `/{lang}/login`, etc.).
 *
 *   const t = useT();
 *   t("profile.followers")
 *   t("settings.blocked.sub", { count: 2 })
 *
 * Components using `useT()` re-render automatically when the active language changes.
 * `"hi"` is normalized to `"hn"` so both `/hn/...` and `/hi/...` work seamlessly.
 */
import { useMemo, useSyncExternalStore } from "react";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { en, hn, type StringKey } from "./strings";
import { ar, bn, de, es, fr, ja, mr, pt, ta, zh } from "./translations";

export type CoreLanguage =
  | "en"
  | "hn"
  | "es"
  | "fr"
  | "de"
  | "pt"
  | "ar"
  | "zh"
  | "ja"
  | "bn"
  | "ta"
  | "mr";

export type Language = string;

export interface LanguageOption {
  id: Language;
  nativeName: string;
  englishName: string;
  country: string;
  script: string;
  badge: string;
  flag: string;
  currency: "INR" | "USD" | "EUR" | "GBP";
  popular?: boolean;
  rtl?: boolean;
}

export const LANGUAGES: LanguageOption[] = [
  // Popular / Core Languages
  { id: "en", nativeName: "English", englishName: "English", country: "Global", script: "Latin", badge: "EN", flag: "🌐", currency: "USD", popular: true },
  { id: "hn", nativeName: "हिन्दी", englishName: "Hindi", country: "India", script: "Devanagari", badge: "हि", flag: "🇮🇳", currency: "INR", popular: true },
  { id: "es", nativeName: "Español", englishName: "Spanish", country: "Spain / LatAm", script: "Latin", badge: "Es", flag: "🇪🇸", currency: "EUR", popular: true },
  { id: "fr", nativeName: "Français", englishName: "French", country: "France / Canada", script: "Latin", badge: "Fr", flag: "🇫🇷", currency: "EUR", popular: true },
  { id: "de", nativeName: "Deutsch", englishName: "German", country: "Germany", script: "Latin", badge: "De", flag: "🇩🇪", currency: "EUR", popular: true },
  { id: "pt", nativeName: "Português", englishName: "Portuguese", country: "Brazil / Portugal", script: "Latin", badge: "Pt", flag: "🇧🇷", currency: "USD", popular: true },
  { id: "ar", nativeName: "العربية", englishName: "Arabic", country: "Middle East / North Africa", script: "Arabic", badge: "عر", flag: "🇦🇪", currency: "USD", popular: true, rtl: true },
  { id: "zh", nativeName: "中文", englishName: "Chinese", country: "China / Singapore", script: "Hanzi / CJK", badge: "中", flag: "🇨🇳", currency: "USD", popular: true },
  { id: "ja", nativeName: "日本語", englishName: "Japanese", country: "Japan", script: "Kanji / Kana", badge: "日", flag: "🇯🇵", currency: "USD", popular: true },
  { id: "bn", nativeName: "বাংলা", englishName: "Bengali", country: "India / Bangladesh", script: "Bengali", badge: "বা", flag: "🇧🇩", currency: "INR", popular: true },
  { id: "ta", nativeName: "தமிழ்", englishName: "Tamil", country: "India / Sri Lanka", script: "Tamil", badge: "த", flag: "🇮🇳", currency: "INR", popular: true },
  { id: "mr", nativeName: "मराठी", englishName: "Marathi", country: "India", script: "Devanagari", badge: "म", flag: "🇮🇳", currency: "INR", popular: true },

  // South Asian Languages
  { id: "te", nativeName: "తెలుగు", englishName: "Telugu", country: "India", script: "Telugu", badge: "తె", flag: "🇮🇳", currency: "INR" },
  { id: "kn", nativeName: "ಕನ್ನಡ", englishName: "Kannada", country: "India", script: "Kannada", badge: "ಕ", flag: "🇮🇳", currency: "INR" },
  { id: "ml", nativeName: "മലയാളം", englishName: "Malayalam", country: "India", script: "Malayalam", badge: "മ", flag: "🇮🇳", currency: "INR" },
  { id: "gu", nativeName: "ગુજરાતી", englishName: "Gujarati", country: "India", script: "Gujarati", badge: "ગુ", flag: "🇮🇳", currency: "INR" },
  { id: "pa", nativeName: "ਪੰਜਾਬੀ", englishName: "Punjabi", country: "India / Pakistan", script: "Gurmukhi", badge: "ਪੰ", flag: "🇮🇳", currency: "INR" },
  { id: "or", nativeName: "ଓଡ଼ିଆ", englishName: "Odia", country: "India", script: "Odia", badge: "ଓ", flag: "🇮🇳", currency: "INR" },
  { id: "as", nativeName: "অসমীয়া", englishName: "Assamese", country: "India", script: "Assamese / Bengali", badge: "অ", flag: "🇮🇳", currency: "INR" },
  { id: "ur", nativeName: "اردو", englishName: "Urdu", country: "Pakistan / India", script: "Perso-Arabic", badge: "ار", flag: "🇵🇰", currency: "INR", rtl: true },
  { id: "ne", nativeName: "नेपाली", englishName: "Nepali", country: "Nepal / India", script: "Devanagari", badge: "ने", flag: "🇳🇵", currency: "INR" },
  { id: "si", nativeName: "සිංහල", englishName: "Sinhala", country: "Sri Lanka", script: "Sinhala", badge: "සි", flag: "🇱🇰", currency: "USD" },
  { id: "sd", nativeName: "سنڌي", englishName: "Sindhi", country: "Pakistan / India", script: "Arabic", badge: "سن", flag: "🇵🇰", currency: "USD", rtl: true },
  { id: "ks", nativeName: "कॉशुर / کٲشُر", englishName: "Kashmiri", country: "India", script: "Devanagari / Arabic", badge: "क", flag: "🇮🇳", currency: "INR" },
  { id: "sa", nativeName: "संस्कृतम्", englishName: "Sanskrit", country: "India", script: "Devanagari", badge: "सं", flag: "🇮🇳", currency: "INR" },

  // East & Southeast Asian Languages
  { id: "ko", nativeName: "한국어", englishName: "Korean", country: "South Korea", script: "Hangul", badge: "한", flag: "🇰🇷", currency: "USD" },
  { id: "vi", nativeName: "Tiếng Việt", englishName: "Vietnamese", country: "Vietnam", script: "Latin", badge: "Vi", flag: "🇻🇳", currency: "USD" },
  { id: "th", nativeName: "ไทย", englishName: "Thai", country: "Thailand", script: "Thai", badge: "ท", flag: "🇹🇭", currency: "USD" },
  { id: "id", nativeName: "Bahasa Indonesia", englishName: "Indonesian", country: "Indonesia", script: "Latin", badge: "Id", flag: "🇮🇩", currency: "USD" },
  { id: "ms", nativeName: "Bahasa Melayu", englishName: "Malay", country: "Malaysia / Brunei", script: "Latin", badge: "Ms", flag: "🇲🇾", currency: "USD" },
  { id: "fil", nativeName: "Filipino", englishName: "Filipino / Tagalog", country: "Philippines", script: "Latin", badge: "Fl", flag: "🇵🇭", currency: "USD" },
  { id: "my", nativeName: "မြန်မာ", englishName: "Burmese", country: "Myanmar", script: "Myanmar", badge: "မ", flag: "🇲🇲", currency: "USD" },
  { id: "km", nativeName: "ខ្មែរ", englishName: "Khmer", country: "Cambodia", script: "Khmer", badge: "ខ", flag: "🇰🇭", currency: "USD" },
  { id: "lo", nativeName: "ລາວ", englishName: "Lao", country: "Laos", script: "Lao", badge: "ລ", flag: "🇱🇦", currency: "USD" },
  { id: "mn", nativeName: "Монгол", englishName: "Mongolian", country: "Mongolia", script: "Cyrillic", badge: "Мо", flag: "🇲🇳", currency: "USD" },
  { id: "jv", nativeName: "Basa Jawa", englishName: "Javanese", country: "Indonesia", script: "Latin", badge: "Jv", flag: "🇮🇩", currency: "USD" },
  { id: "su", nativeName: "Basa Sunda", englishName: "Sundanese", country: "Indonesia", script: "Latin", badge: "Su", flag: "🇮🇩", currency: "USD" },
  { id: "ceb", nativeName: "Sinugboanon", englishName: "Cebuano", country: "Philippines", script: "Latin", badge: "Cb", flag: "🇵🇭", currency: "USD" },

  // European Languages
  { id: "it", nativeName: "Italiano", englishName: "Italian", country: "Italy / Switzerland", script: "Latin", badge: "It", flag: "🇮🇹", currency: "EUR" },
  { id: "ru", nativeName: "Русский", englishName: "Russian", country: "Russia / CIS", script: "Cyrillic", badge: "Ру", flag: "🇷🇺", currency: "USD" },
  { id: "nl", nativeName: "Nederlands", englishName: "Dutch", country: "Netherlands / Belgium", script: "Latin", badge: "Nl", flag: "🇳🇱", currency: "EUR" },
  { id: "pl", nativeName: "Polski", englishName: "Polish", country: "Poland", script: "Latin", badge: "Pl", flag: "🇵🇱", currency: "EUR" },
  { id: "uk", nativeName: "Українська", englishName: "Ukrainian", country: "Ukraine", script: "Cyrillic", badge: "Ук", flag: "🇺🇦", currency: "EUR" },
  { id: "tr", nativeName: "Türkçe", englishName: "Turkish", country: "Turkey / Cyprus", script: "Latin", badge: "Tr", flag: "🇹🇷", currency: "USD" },
  { id: "el", nativeName: "Ελληνικά", englishName: "Greek", country: "Greece / Cyprus", script: "Greek", badge: "Ελ", flag: "🇬🇷", currency: "EUR" },
  { id: "sv", nativeName: "Svenska", englishName: "Swedish", country: "Sweden / Finland", script: "Latin", badge: "Sv", flag: "🇸🇪", currency: "EUR" },
  { id: "no", nativeName: "Norsk", englishName: "Norwegian", country: "Norway", script: "Latin", badge: "No", flag: "🇳🇴", currency: "EUR" },
  { id: "da", nativeName: "Dansk", englishName: "Danish", country: "Denmark", script: "Latin", badge: "Da", flag: "🇩🇰", currency: "EUR" },
  { id: "fi", nativeName: "Suomi", englishName: "Finnish", country: "Finland", script: "Latin", badge: "Fi", flag: "🇫🇮", currency: "EUR" },
  { id: "cs", nativeName: "Čeština", englishName: "Czech", country: "Czechia", script: "Latin", badge: "Cs", flag: "🇨🇿", currency: "EUR" },
  { id: "sk", nativeName: "Slovenčina", englishName: "Slovak", country: "Slovakia", script: "Latin", badge: "Sk", flag: "🇸🇰", currency: "EUR" },
  { id: "hu", nativeName: "Magyar", englishName: "Hungarian", country: "Hungary", script: "Latin", badge: "Hu", flag: "🇭🇺", currency: "EUR" },
  { id: "ro", nativeName: "Română", englishName: "Romanian", country: "Romania / Moldova", script: "Latin", badge: "Ro", flag: "🇷🇴", currency: "EUR" },
  { id: "bg", nativeName: "Български", englishName: "Bulgarian", country: "Bulgaria", script: "Cyrillic", badge: "Бг", flag: "🇧🇬", currency: "EUR" },
  { id: "hr", nativeName: "Hrvatski", englishName: "Croatian", country: "Croatia", script: "Latin", badge: "Hr", flag: "🇭🇷", currency: "EUR" },
  { id: "sr", nativeName: "Српски", englishName: "Serbian", country: "Serbia", script: "Cyrillic / Latin", badge: "Ср", flag: "🇷🇸", currency: "EUR" },
  { id: "sl", nativeName: "Slovenščina", englishName: "Slovenian", country: "Slovenia", script: "Latin", badge: "Sl", flag: "🇸🇮", currency: "EUR" },
  { id: "bs", nativeName: "Bosanski", englishName: "Bosnian", country: "Bosnia & Herzegovina", script: "Latin", badge: "Bs", flag: "🇧🇦", currency: "EUR" },
  { id: "sq", nativeName: "Shqip", englishName: "Albanian", country: "Albania / Kosovo", script: "Latin", badge: "Sq", flag: "🇦🇱", currency: "EUR" },
  { id: "mk", nativeName: "Македонски", englishName: "Macedonian", country: "North Macedonia", script: "Cyrillic", badge: "Мк", flag: "🇲🇰", currency: "EUR" },
  { id: "lt", nativeName: "Lietuvių", englishName: "Lithuanian", country: "Lithuania", script: "Latin", badge: "Lt", flag: "🇱🇹", currency: "EUR" },
  { id: "lv", nativeName: "Latviešu", englishName: "Latvian", country: "Latvia", script: "Latin", badge: "Lv", flag: "🇱🇻", currency: "EUR" },
  { id: "et", nativeName: "Eesti", englishName: "Estonian", country: "Estonia", script: "Latin", badge: "Et", flag: "🇪🇪", currency: "EUR" },
  { id: "be", nativeName: "Беларуская", englishName: "Belarusian", country: "Belarus", script: "Cyrillic", badge: "Бе", flag: "🇧🇾", currency: "USD" },
  { id: "is", nativeName: "Íslenska", englishName: "Icelandic", country: "Iceland", script: "Latin", badge: "Is", flag: "🇮🇸", currency: "EUR" },
  { id: "ga", nativeName: "Gaeilge", englishName: "Irish", country: "Ireland", script: "Latin", badge: "Ga", flag: "🇮🇪", currency: "EUR" },
  { id: "cy", nativeName: "Cymraeg", englishName: "Welsh", country: "Wales / UK", script: "Latin", badge: "Cy", flag: "🇬🇧", currency: "GBP" },
  { id: "gd", nativeName: "Gàidhlig", englishName: "Scottish Gaelic", country: "Scotland / UK", script: "Latin", badge: "Gd", flag: "🇬🇧", currency: "GBP" },
  { id: "ca", nativeName: "Català", englishName: "Catalan", country: "Spain / Andorra", script: "Latin", badge: "Ca", flag: "🇪🇸", currency: "EUR" },
  { id: "eu", nativeName: "Euskara", englishName: "Basque", country: "Spain / France", script: "Latin", badge: "Eu", flag: "🇪🇸", currency: "EUR" },
  { id: "gl", nativeName: "Galego", englishName: "Galician", country: "Spain", script: "Latin", badge: "Gl", flag: "🇪🇸", currency: "EUR" },
  { id: "mt", nativeName: "Malti", englishName: "Maltese", country: "Malta", script: "Latin", badge: "Mt", flag: "🇲🇹", currency: "EUR" },
  { id: "lb", nativeName: "Lëtzebuergesch", englishName: "Luxembourgish", country: "Luxembourg", script: "Latin", badge: "Lb", flag: "🇱🇺", currency: "EUR" },

  // Middle Eastern, Central Asian & Caucasian Languages
  { id: "fa", nativeName: "فارسی", englishName: "Persian", country: "Iran / Afghanistan", script: "Persian", badge: "فا", flag: "🇮🇷", currency: "USD", rtl: true },
  { id: "he", nativeName: "עברית", englishName: "Hebrew", country: "Israel", script: "Hebrew", badge: "עב", flag: "🇮🇱", currency: "USD", rtl: true },
  { id: "ku", nativeName: "Kurdî", englishName: "Kurdish", country: "Middle East", script: "Latin / Arabic", badge: "Ku", flag: "🌐", currency: "USD" },
  { id: "ps", nativeName: "پښتو", englishName: "Pashto", country: "Afghanistan / Pakistan", script: "Arabic", badge: "پښ", flag: "🇦🇫", currency: "USD", rtl: true },
  { id: "az", nativeName: "Azərbaycan", englishName: "Azerbaijani", country: "Azerbaijan", script: "Latin", badge: "Az", flag: "🇦🇿", currency: "USD" },
  { id: "ka", nativeName: "ქართული", englishName: "Georgian", country: "Georgia", script: "Georgian", badge: "ქა", flag: "🇬🇪", currency: "USD" },
  { id: "hy", nativeName: "Հայերեն", englishName: "Armenian", country: "Armenia", script: "Armenian", badge: "Հա", flag: "🇦🇲", currency: "USD" },
  { id: "kk", nativeName: "Қазақша", englishName: "Kazakh", country: "Kazakhstan", script: "Cyrillic", badge: "Қа", flag: "🇰🇿", currency: "USD" },
  { id: "uz", nativeName: "Oʻzbekcha", englishName: "Uzbek", country: "Uzbekistan", script: "Latin", badge: "Uz", flag: "🇺🇿", currency: "USD" },
  { id: "ky", nativeName: "Кыргызча", englishName: "Kyrgyz", country: "Kyrgyzstan", script: "Cyrillic", badge: "Кы", flag: "🇰🇬", currency: "USD" },
  { id: "tg", nativeName: "Тоҷикӣ", englishName: "Tajik", country: "Tajikistan", script: "Cyrillic", badge: "То", flag: "🇹🇯", currency: "USD" },
  { id: "tk", nativeName: "Türkmençe", englishName: "Turkmen", country: "Turkmenistan", script: "Latin", badge: "Tk", flag: "🇹🇲", currency: "USD" },

  // African Languages
  { id: "sw", nativeName: "Kiswahili", englishName: "Swahili", country: "East Africa", script: "Latin", badge: "Sw", flag: "🇰🇪", currency: "USD" },
  { id: "am", nativeName: "አማርኛ", englishName: "Amharic", country: "Ethiopia", script: "Ge'ez", badge: "አማ", flag: "🇪🇹", currency: "USD" },
  { id: "yo", nativeName: "Yorùbá", englishName: "Yoruba", country: "Nigeria / Benin", script: "Latin", badge: "Yo", flag: "🇳🇬", currency: "USD" },
  { id: "ig", nativeName: "Igbo", englishName: "Igbo", country: "Nigeria", script: "Latin", badge: "Ig", flag: "🇳🇬", currency: "USD" },
  { id: "ha", nativeName: "Hausa", englishName: "Hausa", country: "West Africa", script: "Latin", badge: "Ha", flag: "🇳🇬", currency: "USD" },
  { id: "zu", nativeName: "isiZulu", englishName: "Zulu", country: "South Africa", script: "Latin", badge: "Zu", flag: "🇿🇦", currency: "USD" },
  { id: "xh", nativeName: "isiXhosa", englishName: "Xhosa", country: "South Africa", script: "Latin", badge: "Xh", flag: "🇿🇦", currency: "USD" },
  { id: "af", nativeName: "Afrikaans", englishName: "Afrikaans", country: "South Africa / Namibia", script: "Latin", badge: "Af", flag: "🇿🇦", currency: "USD" },
  { id: "so", nativeName: "Soomaali", englishName: "Somali", country: "Somalia / Horn of Africa", script: "Latin", badge: "So", flag: "🇸🇴", currency: "USD" },
  { id: "om", nativeName: "Afaan Oromoo", englishName: "Oromo", country: "Ethiopia / Kenya", script: "Latin", badge: "Om", flag: "🇪🇹", currency: "USD" },
  { id: "ti", nativeName: "ትግርኛ", englishName: "Tigrinya", country: "Eritrea / Ethiopia", script: "Ge'ez", badge: "ትግ", flag: "🇪🇷", currency: "USD" },
  { id: "rw", nativeName: "Ikinyarwanda", englishName: "Kinyarwanda", country: "Rwanda", script: "Latin", badge: "Rw", flag: "🇷🇼", currency: "USD" },
  { id: "sn", nativeName: "chiShona", englishName: "Shona", country: "Zimbabwe", script: "Latin", badge: "Sn", flag: "🇿🇼", currency: "USD" },
  { id: "mg", nativeName: "Malagasy", englishName: "Malagasy", country: "Madagascar", script: "Latin", badge: "Mg", flag: "🇲🇬", currency: "USD" },

  // Americas, Pacific & Auxiliary
  { id: "ht", nativeName: "Kreyòl Ayisyen", englishName: "Haitian Creole", country: "Haiti", script: "Latin", badge: "Ht", flag: "🇭🇹", currency: "USD" },
  { id: "qu", nativeName: "Runasimi", englishName: "Quechua", country: "Andes / Peru", script: "Latin", badge: "Qu", flag: "🇵🇪", currency: "USD" },
  { id: "gn", nativeName: "Avañe'ẽ", englishName: "Guarani", country: "Paraguay", script: "Latin", badge: "Gn", flag: "🇵🇾", currency: "USD" },
  { id: "mi", nativeName: "Te Reo Māori", englishName: "Māori", country: "New Zealand", script: "Latin", badge: "Mi", flag: "🇳🇿", currency: "USD" },
  { id: "sm", nativeName: "Gagana Samoa", englishName: "Samoan", country: "Samoa", script: "Latin", badge: "Sm", flag: "🇼🇸", currency: "USD" },
  { id: "haw", nativeName: "ʻŌlelo Hawaiʻi", englishName: "Hawaiian", country: "Hawaii / USA", script: "Latin", badge: "Hw", flag: "🇺🇸", currency: "USD" },
  { id: "yi", nativeName: "ייִדיש", englishName: "Yiddish", country: "Global", script: "Hebrew", badge: "יי", flag: "🌐", currency: "USD", rtl: true },
  { id: "la", nativeName: "Latina", englishName: "Latin", country: "Classical / Global", script: "Latin", badge: "La", flag: "🌐", currency: "USD" },
  { id: "eo", nativeName: "Esperanto", englishName: "Esperanto", country: "International", script: "Latin", badge: "Eo", flag: "🌐", currency: "USD" },
];

export const LANGUAGE_STORAGE_KEY = "@honour-your-mentor/language";

const DICTIONARIES: Partial<Record<string, Record<StringKey, string>>> = {
  en,
  hn,
  es,
  fr,
  de,
  pt,
  ar,
  zh,
  ja,
  bn,
  ta,
  mr,
};

const VALID_LANGUAGES = new Set<string>(LANGUAGES.map((l) => l.id));

/** Normalizes language codes (`"hi"` -> `"hn"`, case-insensitive). Returns null if unknown. */
export function normalizeLanguage(code?: string | null): Language | null {
  if (!code) return null;
  const lower = code.trim().toLowerCase();
  if (lower === "hi") return "hn";
  if (VALID_LANGUAGES.has(lower)) return lower as Language;
  return null;
}

export function getLanguageMeta(lang: Language): LanguageOption {
  return LANGUAGES.find((l) => l.id === lang) ?? LANGUAGES[0];
}

function readLanguageFromWindowPath(): Language | null {
  if (Platform.OS !== "web" || typeof window === "undefined" || !window.location) return null;
  const firstSegment = window.location.pathname.split("/").filter(Boolean)[0];
  return normalizeLanguage(firstSegment);
}

function readInitialLanguage(): Language {
  if (Platform.OS === "web") {
    const fromPath = readLanguageFromWindowPath();
    if (fromPath) return fromPath;
    if (typeof localStorage !== "undefined") {
      try {
        const stored = normalizeLanguage(localStorage.getItem(LANGUAGE_STORAGE_KEY));
        if (stored) return stored;
      } catch {
        // ignore storage errors
      }
    }
  }
  return "en";
}

let language: Language = readInitialLanguage();
let initialized = false;
const listeners = new Set<() => void>();

function applyToDocument() {
  if (Platform.OS === "web" && typeof document !== "undefined") {
    const meta = getLanguageMeta(language);
    document.documentElement.setAttribute("lang", language === "hn" ? "hi" : language);
    document.documentElement.setAttribute("data-lang", language);
    document.documentElement.setAttribute("dir", meta.rtl ? "rtl" : "ltr");
  }
}

export const languageService = {
  async initialize(): Promise<void> {
    if (initialized) return;
    initialized = true;
    const fromPath = readLanguageFromWindowPath();
    if (fromPath) {
      language = fromPath;
    } else {
      try {
        const stored = normalizeLanguage(await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY));
        if (stored) language = stored;
      } catch {
        // keep default
      }
    }
    applyToDocument();
    listeners.forEach((l) => l());
  },
  get(): Language {
    return language;
  },
  async set(next: Language): Promise<void> {
    const normalized = normalizeLanguage(next) ?? "en";
    if (language === normalized) {
      applyToDocument();
      return;
    }
    language = normalized;
    applyToDocument();
    listeners.forEach((l) => l());
    try {
      await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, normalized);
    } catch {
      // non-fatal
    }
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

export type TFunction = (key: StringKey, vars?: Record<string, string | number>) => string;

export function makeT(lang: Language): TFunction {
  const dict = DICTIONARIES[lang] ?? en;
  return (key, vars) => {
    let text = dict[key] ?? en[key] ?? key;
    if (vars) {
      for (const [name, value] of Object.entries(vars)) {
        text = text.replace(`{${name}}`, String(value));
      }
    }
    return text;
  };
}

export function useLanguage(): Language {
  return useSyncExternalStore(languageService.subscribe, languageService.get, languageService.get);
}

/** Translation function for the current language; re-renders on change. */
export function useT(): TFunction {
  const lang = useLanguage();
  return useMemo(() => makeT(lang), [lang]);
}

export type { StringKey };
