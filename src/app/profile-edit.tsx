import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { persistImageUri } from "@/utils/persistMedia";

import { UserProfile, userProfileService } from "@/services/userProfileService";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_REGEX = /^[a-zA-Z0-9._]{3,24}$/;

export default function ProfileEditScreen() {
  const insets = useSafeAreaInsets();
  const [profile, setProfile] = useState<UserProfile>(() =>
    userProfileService.getProfile()
  );
  const [name, setName] = useState(profile.name);
  const [username, setUsername] = useState(profile.username);
  const [email, setEmail] = useState(profile.email);
  const [bio, setBio] = useState(profile.bio);
  const [avatarUri, setAvatarUri] = useState(profile.avatarUri);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(
    () =>
      userProfileService.subscribe((nextProfile) => {
        setProfile(nextProfile);
      }),
    []
  );

  useEffect(() => {
    let mounted = true;
    userProfileService
      .initialize()
      .then((nextProfile) => {
        if (!mounted) return;
        setProfile(nextProfile);
        setName(nextProfile.name);
        setUsername(nextProfile.username);
        setEmail(nextProfile.email);
        setBio(nextProfile.bio);
        setAvatarUri(nextProfile.avatarUri);
      })
      .catch((error: unknown) => {
        console.error("Unable to load profile for editing:", error);
        if (mounted) setErrorMessage("Your saved profile could not be loaded.");
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const choosePhoto = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Photo access required",
          "Allow photo library access to choose a profile picture."
        );
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });
      if (!result.canceled && result.assets[0]) {
        setAvatarUri(await persistImageUri(result.assets[0].uri));
      }
    } catch (error) {
      console.error("Unable to choose profile photo:", error);
      Alert.alert("Photo unavailable", "Could not open your photo library.");
    }
  };

  const saveProfile = async () => {
    const cleanUsername = username.trim().replace(/^@/, "");
    if (!name.trim()) {
      setErrorMessage("Enter your name before saving.");
      return;
    }
    if (!USERNAME_REGEX.test(cleanUsername)) {
      setErrorMessage("Use 3–24 letters, numbers, periods or underscores for your username.");
      return;
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      setErrorMessage("Enter a valid email address.");
      return;
    }

    setErrorMessage("");
    setIsSaving(true);
    try {
      await userProfileService.updateProfile({
        name,
        username: cleanUsername,
        email,
        bio,
        avatarUri,
      });

      // Also persist to backend if signed in
      try {
        await userProfileService.pushToBackend();
      } catch (error) {
        // Saved on this device; show why the server refused (e.g. username taken).
        const message = error instanceof Error ? error.message : "";
        if (message && !/network|fetch/i.test(message)) {
          setErrorMessage(message);
          return;
        }
      }

      router.back();
    } catch (error) {
      console.error("Unable to save profile:", error);
      setErrorMessage("Your changes could not be saved. Check your device storage and try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const cancel = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/profile");
  };

  const bioProgress = Math.min(100, Math.round((bio.length / 160) * 100));

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <StatusBar barStyle="light-content" backgroundColor="#000000" />
      <View style={styles.header}>
        <TouchableOpacity
          onPress={cancel}
          style={styles.headerButton}
          accessibilityRole="button"
          accessibilityLabel="Cancel profile editing"
        >
          <Ionicons name="close" size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Edit your profile</Text>
        <View style={styles.headerSpacer} />
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior="padding"
      >
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom + 24, 36) },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <TouchableOpacity
            style={styles.photoPicker}
            onPress={choosePhoto}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Choose a profile photograph"
          >
            <View style={styles.avatar}>
              <Text style={styles.avatarFallback}>{getInitials(name || profile.name)}</Text>
              {avatarUri ? (
                <Image source={{ uri: avatarUri }} style={styles.avatarImage} />
              ) : null}
            </View>
            <View style={styles.photoButton}>
              <Ionicons name="camera-outline" size={16} color="#FFFFFF" />
              <Text style={styles.photoButtonText}>Change photograph</Text>
            </View>
          </TouchableOpacity>

          <Text style={styles.intro}>
            The details that make this archive yours.
          </Text>

          {isLoading ? (
            <ActivityIndicator color="#7DD3FC" style={styles.loader} />
          ) : (
            <>
              {/* Identity Fields Card */}
              <View style={styles.groupCard}>
                {/* Full Name */}
                <View style={styles.fieldRow}>
                  <View style={[styles.iconBadge, styles.iconBadgeMint]}>
                    <Ionicons name="person-outline" size={18} color="#111111" />
                  </View>
                  <View style={styles.fieldBody}>
                    <Text style={styles.fieldLabel}>FULL NAME</Text>
                    <TextInput
                      value={name}
                      onChangeText={setName}
                      style={styles.inlineInput}
                      placeholder="Your full name"
                      placeholderTextColor="rgba(235, 235, 245, 0.35)"
                      autoCapitalize="words"
                      maxLength={80}
                    />
                  </View>
                </View>

                <View style={styles.rowDivider} />

                {/* Username */}
                <View style={styles.fieldRow}>
                  <View style={[styles.iconBadge, styles.iconBadgePink]}>
                    <Ionicons name="at" size={18} color="#111111" />
                  </View>
                  <View style={styles.fieldBody}>
                    <Text style={styles.fieldLabel}>USERNAME</Text>
                    <View style={styles.usernameInlineRow}>
                      <Text style={styles.usernamePrefix}>@</Text>
                      <TextInput
                        value={username}
                        onChangeText={(value) => setUsername(value.replace(/^@/, ""))}
                        style={[styles.inlineInput, styles.usernameTextInput]}
                        placeholder="yourname"
                        placeholderTextColor="rgba(235, 235, 245, 0.35)"
                        autoCapitalize="none"
                        autoCorrect={false}
                        maxLength={24}
                      />
                    </View>
                    <Text style={styles.helperText}>
                      Usernames are stored on this device; availability cannot be checked without an account service.
                    </Text>
                  </View>
                </View>

                <View style={styles.rowDivider} />

                {/* Email */}
                <View style={styles.fieldRow}>
                  <View style={[styles.iconBadge, styles.iconBadgePeach]}>
                    <Ionicons name="mail-outline" size={18} color="#111111" />
                  </View>
                  <View style={styles.fieldBody}>
                    <Text style={styles.fieldLabel}>EMAIL</Text>
                    <TextInput
                      value={email}
                      onChangeText={setEmail}
                      style={styles.inlineInput}
                      placeholder="you@example.com"
                      placeholderTextColor="rgba(235, 235, 245, 0.35)"
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                  </View>
                </View>
              </View>

              {/* Bio Card */}
              <View style={styles.bioCard}>
                <View style={styles.bioHeaderRow}>
                  <View style={styles.bioHeaderLeft}>
                    <View style={[styles.iconBadgeSmall, styles.iconBadgeLavender]}>
                      <Ionicons name="reorder-three-outline" size={18} color="#111111" />
                    </View>
                    <Text style={styles.bioLabel}>BIO</Text>
                  </View>
                  <Text style={styles.characterCount}>{bio.length}/160</Text>
                </View>

                <TextInput
                  value={bio}
                  onChangeText={setBio}
                  style={styles.bioInput}
                  placeholder="A few words about your gratitude"
                  placeholderTextColor="rgba(235, 235, 245, 0.35)"
                  multiline
                  maxLength={160}
                  textAlignVertical="top"
                />

                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${bioProgress}%` }]} />
                </View>
              </View>
            </>
          )}

          {errorMessage ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle-outline" size={17} color="#FF9F9A" />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={cancel}
              activeOpacity={0.8}
              accessibilityRole="button"
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.saveButton, (isSaving || isLoading) && styles.disabledButton]}
              onPress={saveProfile}
              disabled={isSaving || isLoading}
              activeOpacity={0.85}
              accessibilityRole="button"
            >
              {isSaving ? (
                <ActivityIndicator color="#111111" />
              ) : (
                <Text style={styles.saveText}>Save changes</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#000000" },
  flex: { flex: 1 },
  header: {
    height: 54,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#1C1C1E",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerSpacer: { width: 38, height: 38 },
  headerTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  content: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 36,
  },
  photoPicker: { alignItems: "center", marginTop: 6 },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 1.5,
    borderColor: "#7DD3FC",
    backgroundColor: "#1D1D20",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  avatarFallback: {
    color: "#FFFFFF",
    fontSize: 32,
    fontWeight: "900",
  },
  avatarImage: { position: "absolute", width: "100%", height: "100%" },
  photoButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 14,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: "#1C1C1E",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  photoButtonText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  intro: {
    marginTop: 14,
    marginBottom: 18,
    color: "rgba(235, 235, 245, 0.55)",
    fontSize: 12.5,
    textAlign: "center",
  },
  loader: { marginVertical: 24 },
  groupCard: {
    backgroundColor: "#121214",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.07)",
    paddingHorizontal: 16,
    paddingVertical: 6,
    marginBottom: 14,
  },
  fieldRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    paddingVertical: 12,
  },
  rowDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: "rgba(255, 255, 255, 0.07)",
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  iconBadgeSmall: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  iconBadgeMint: { backgroundColor: "#8FF0C6" },
  iconBadgePink: { backgroundColor: "#FF9ECF" },
  iconBadgePeach: { backgroundColor: "#FFB899" },
  iconBadgeLavender: { backgroundColor: "#C4B5FD" },
  fieldBody: {
    flex: 1,
  },
  fieldLabel: {
    marginBottom: 3,
    color: "rgba(235, 235, 245, 0.52)",
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 1,
  },
  inlineInput: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "600",
    paddingVertical: 2,
    paddingHorizontal: 0,
    ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : {}),
  },
  usernameInlineRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  usernamePrefix: {
    color: "rgba(235, 235, 245, 0.55)",
    fontSize: 15,
    fontWeight: "600",
    marginRight: 4,
  },
  usernameTextInput: {
    flex: 1,
  },
  helperText: {
    marginTop: 5,
    color: "rgba(235, 235, 245, 0.45)",
    fontSize: 11,
    lineHeight: 15,
  },
  bioCard: {
    backgroundColor: "#121214",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.07)",
    padding: 16,
    marginBottom: 18,
  },
  bioHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  bioHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  bioLabel: {
    color: "rgba(235, 235, 245, 0.52)",
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 1,
  },
  characterCount: {
    color: "rgba(235, 235, 245, 0.55)",
    fontSize: 11.5,
    fontWeight: "600",
  },
  bioInput: {
    color: "#FFFFFF",
    fontSize: 14.5,
    lineHeight: 20,
    minHeight: 58,
    paddingVertical: 2,
    paddingHorizontal: 0,
    ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : {}),
  },
  progressTrack: {
    height: 3,
    borderRadius: 2,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    marginTop: 12,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 2,
    backgroundColor: "#FCE883",
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    marginBottom: 14,
    borderRadius: 14,
    backgroundColor: "rgba(255, 69, 58, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(255, 69, 58, 0.3)",
  },
  errorText: { flex: 1, color: "#FF9F9A", fontSize: 12, lineHeight: 17 },
  actions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 4,
  },
  cancelButton: {
    flex: 1,
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    backgroundColor: "#1A1A1D",
  },
  cancelText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  saveButton: {
    flex: 1.15,
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
  },
  disabledButton: { opacity: 0.6 },
  saveText: { color: "#111111", fontSize: 14, fontWeight: "800" },
});
