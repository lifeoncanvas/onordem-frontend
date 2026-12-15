import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as ImagePicker from "expo-image-picker";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppFonts, Layout, Palette, SystemColors, TextStyles, alphaColor } from "@/constants/theme";
import MemoryVideo from "@/components/MemoryVideo";
import { useT } from "@/i18n";
import {
  kindnessService,
  type KindnessSectionId,
  type KindnessVideo,
} from "@/services/kindnessService";
import { userProfileService } from "@/services/userProfileService";

interface KindnessVideoSectionsProps {
  /** Show compact horizontal carousels (Home) or full list/grid (Kindness Hub). */
  variant?: "home" | "hub";
  /** Optional filter when on Kindness Hub. */
  activeSectionFilter?: "all" | KindnessSectionId;
  onSeeAllPress?: () => void;
}

export default function KindnessVideoSections({
  variant = "home",
  activeSectionFilter = "all",
  onSeeAllPress,
}: KindnessVideoSectionsProps) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isWide = width >= 768;

  const [videos, setVideos] = useState<KindnessVideo[]>(() => kindnessService.getVideos());
  const [selectedVideo, setSelectedVideo] = useState<KindnessVideo | null>(null);
  const [uploadSection, setUploadSection] = useState<KindnessSectionId | null>(null);

  // Upload form state
  const [pickedVideoUri, setPickedVideoUri] = useState<string | null>(null);
  const [pickedDuration, setPickedDuration] = useState<string>("0:45");
  const [videoTitle, setVideoTitle] = useState("");
  const [mentorName, setMentorName] = useState("");
  const [locationText, setLocationText] = useState("");
  const [storyText, setStoryText] = useState("");
  const [picking, setPicking] = useState(false);
  const [webRecordingStream, setWebRecordingStream] = useState<MediaStream | null>(null);
  const [webRecordingActive, setWebRecordingActive] = useState(false);
  const webRecorderRef = useRef<MediaRecorder | null>(null);
  const webRecordingChunksRef = useRef<Blob[]>([]);
  const webRecordingStartedAtRef = useRef(0);

  useEffect(() => {
    kindnessService.initialize();
    const sync = () => {
      const all = kindnessService.getVideos();
      setVideos(all);
      setSelectedVideo((prev) => (prev ? all.find((v) => v.id === prev.id) ?? prev : null));
    };
    sync();
    return kindnessService.subscribe(sync);
  }, []);

  const inspireVideos = videos.filter((v) => v.section === "inspire");
  const outOfKindnessVideos = videos.filter((v) => v.section === "out_of_kindness");

  const cardWidth = variant === "home" ? Math.min(290, Math.max(248, width * 0.72)) : isWide ? 340 : width - Layout.margin * 2;

  const openVideo = (video: KindnessVideo) => {
    kindnessService.incrementView(video.id);
    setSelectedVideo(video);
  };

  const openUploadForSection = (section: KindnessSectionId) => {
    setPickedVideoUri(null);
    setPickedDuration("0:45");
    setVideoTitle("");
    setMentorName("");
    setLocationText("");
    setStoryText("");
    setUploadSection(section);
  };

  const handlePickVideo = async (fromCamera: boolean) => {
    try {
      setPicking(true);
      if (fromCamera && Platform.OS !== "web") {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert("Camera Access", "Please allow camera access to record a kindness video.");
          return;
        }
      }
      const res = fromCamera
        ? await ImagePicker.launchCameraAsync({
          mediaTypes: ["videos"],
          quality: 0.85,
          videoMaxDuration: 180,
        })
        : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["videos"],
          quality: 0.85,
        });
      if (!res.canceled && res.assets?.[0]) {
        const asset = res.assets[0];
        setPickedVideoUri(asset.uri);
        if (asset.duration) {
          const secs = Math.max(1, Math.round(asset.duration / 1000));
          setPickedDuration(`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`);
        }
      }
    } catch {
      Alert.alert("Video Error", "Unable to load video. Please try another clip.");
    } finally {
      setPicking(false);
    }
  };

  const handleRecordWebVideo = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      Alert.alert("Recording Unavailable", "This browser does not support camera recording.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      const mimeType = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find(
        (type) => MediaRecorder.isTypeSupported(type)
      );
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      webRecordingChunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) webRecordingChunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(webRecordingChunksRef.current, {
          type: recorder.mimeType || "video/webm",
        });
        const recordingUrl = URL.createObjectURL(blob);
        setPickedVideoUri(recordingUrl);
        const elapsedSeconds = Math.max(
          1,
          Math.round((Date.now() - webRecordingStartedAtRef.current) / 1000)
        );
        setPickedDuration(
          `${Math.floor(elapsedSeconds / 60)}:${String(elapsedSeconds % 60).padStart(2, "0")}`
        );
        stream.getTracks().forEach((track) => track.stop());
        setWebRecordingStream(null);
        setWebRecordingActive(false);
        webRecorderRef.current = null;
      };
      webRecordingStartedAtRef.current = Date.now();
      webRecorderRef.current = recorder;
      setWebRecordingStream(stream);
      recorder.start();
      setWebRecordingActive(true);
    } catch (error) {
      Alert.alert(
        "Camera Access",
        error instanceof Error ? error.message : "Allow camera access to record a video."
      );
    }
  };

  const stopWebRecording = () => {
    if (webRecorderRef.current?.state === "recording") {
      webRecorderRef.current.stop();
    }
  };

  const closeUpload = () => {
    stopWebRecording();
    setUploadSection(null);
  };

  const handlePublishVideo = () => {
    if (!uploadSection) return;
    if (!videoTitle.trim()) {
      Alert.alert("Title Required", "Please add a short title for this act of kindness.");
      return;
    }
    const profile = userProfileService.getProfile();
    const fallbackSample =
      uploadSection === "inspire"
        ? "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoy.mp4"
        : "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4";

    const created = kindnessService.addVideo({
      section: uploadSection,
      title: videoTitle.trim(),
      creatorName: profile.name || "Kind Member",
      mentorName: mentorName.trim() || undefined,
      location: locationText.trim() || "Local Community",
      duration: pickedDuration,
      videoUri: pickedVideoUri || fallbackSample,
      story: storyText.trim() || "Shared to inspire others with an act of kindness.",
    });
    setUploadSection(null);
    setSelectedVideo(created);
  };

  const renderSection = (
    sectionId: KindnessSectionId,
    title: string,
    subtitle: string,
    badgeLabel: string,
    accentColor: string,
    items: KindnessVideo[]
  ) => (
    <View style={styles.sectionBlock}>
      <View style={styles.sectionHeaderWrap}>
        {/* Top Bar: Badge + New on left, See All > on right */}
        <View style={styles.sectionTopBar}>
          <View style={styles.sectionTopLeft}>
            <View style={[styles.sectionPill, { backgroundColor: alphaColor(accentColor, 0.14), borderColor: alphaColor(accentColor, 0.25) }]}>
              <Ionicons
                name="heart-outline"
                size={12}
                color={accentColor}
              />
              <Text style={[styles.sectionPillText, { color: accentColor }]}>{badgeLabel}</Text>
            </View>
            <TouchableOpacity
              onPress={() => openUploadForSection(sectionId)}
              style={[styles.shareMiniBtn, { borderColor: alphaColor(accentColor, 0.32) }]}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={t("kindness.shareVideo")}
            >
              <Ionicons name="videocam-outline" size={13} color={accentColor} />
              <Text style={[styles.shareMiniText, { color: accentColor }]}>{t("common.new")}</Text>
            </TouchableOpacity>
          </View>

          {variant === "home" && onSeeAllPress && (
            <TouchableOpacity onPress={onSeeAllPress} style={styles.seeAllBtn} activeOpacity={0.7}>
              <Text style={styles.seeAllText}>{t("common.seeAll")}</Text>
              <Ionicons name="chevron-forward" size={14} color="#7DD3FC" />
            </TouchableOpacity>
          )}
        </View>

        <Text style={styles.sectionTitle} accessibilityRole="header">
          {title}
        </Text>
        <Text style={styles.sectionSub}>{subtitle}</Text>
      </View>

      <ScrollView
        horizontal={variant === "home" || isWide}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[
          styles.cardsScroll,
          variant === "hub" && !isWide && styles.cardsStack,
        ]}
      >
        {items.map((video) => (
          <TouchableOpacity
            key={video.id}
            activeOpacity={0.88}
            onPress={() => openVideo(video)}
            style={[styles.videoCard, { width: cardWidth }]}
            accessibilityRole="button"
            accessibilityLabel={`${video.title}. ${video.duration}`}
          >
            <View style={styles.thumbContainer}>
              <Image source={{ uri: video.thumbnailUri }} style={styles.thumbImg} resizeMode="cover" />
              <LinearGradient
                colors={["rgba(0,0,0,0.12)", "rgba(0,0,0,0.78)"]}
                style={StyleSheet.absoluteFill}
              />

              <View style={styles.thumbTopRow}>
                <View style={styles.locationBadge}>
                  <Ionicons name="location-outline" size={11} color="#FFFFFF" />
                  <Text style={styles.locationText} numberOfLines={1}>
                    {video.location}
                  </Text>
                </View>
                <View style={styles.durationBadge}>
                  <Text style={styles.durationText}>{video.duration}</Text>
                </View>
              </View>

              <View style={styles.playOverlay}>
                <View style={[styles.playHalo, { backgroundColor: alphaColor(accentColor, 0.25) }]}>
                  <View style={[styles.playCircle, { backgroundColor: accentColor }]}>
                    <Ionicons name="play" size={20} color="#111111" style={{ marginLeft: 2 }} />
                  </View>
                </View>
              </View>
            </View>

            <View style={styles.cardBody}>
              <Text style={styles.cardTitle} numberOfLines={2}>
                {video.title}
              </Text>
              <Text style={styles.cardMeta} numberOfLines={1}>
                <Text style={styles.cardCreatorBold}>{video.creatorName}</Text>
                {video.mentorName ? ` · For ${video.mentorName}` : ""}
              </Text>
              <Text style={styles.cardStory} numberOfLines={2}>
                {video.story}
              </Text>

              <View style={styles.cardFooter}>
                <View style={styles.footerStats}>
                  <TouchableOpacity
                    onPress={() => kindnessService.toggleLike(video.id)}
                    style={styles.likeBtn}
                    activeOpacity={0.75}
                  >
                    <Ionicons
                      name={video.isLiked ? "heart" : "heart-outline"}
                      size={20}
                      color={SystemColors.pink}
                    />
                    <Text style={styles.likeCountText}>{video.likes}</Text>
                  </TouchableOpacity>
                  <View style={styles.viewMeta}>
                    <Ionicons name="eye-outline" size={15} color="rgba(235, 235, 245, 0.58)" />
                    <Text style={styles.footerCount}>{video.views.toLocaleString()}</Text>
                  </View>
                </View>

                <View style={styles.watchPillBtn}>
                  <Text style={styles.watchPillText}>{t("kindness.watchNow")}</Text>
                  <Ionicons name="arrow-forward" size={13} color="#111111" />
                </View>
              </View>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );

  return (
    <View style={styles.container}>
      {(activeSectionFilter === "all" || activeSectionFilter === "inspire") &&
        renderSection(
          "inspire",
          t("kindness.inspire.title"),
          t("kindness.inspire.subtitle"),
          "Inspire Today",
          Palette.accentAmber,
          inspireVideos
        )}

      {(activeSectionFilter === "all" || activeSectionFilter === "out_of_kindness") &&
        renderSection(
          "out_of_kindness",
          t("kindness.outOf.title"),
          t("kindness.outOf.subtitle"),
          "Out of Kindness",
          Palette.accentMint,
          outOfKindnessVideos
        )}

      {/* Video Player Modal */}
      <Modal
        visible={selectedVideo !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedVideo(null)}
      >
        <View style={styles.modalOverlay}>
          <Pressable style={styles.modalBackdrop} onPress={() => setSelectedVideo(null)} />
          {selectedVideo && (
            <View style={[styles.playerCard, { paddingBottom: Math.max(insets.bottom + 14, 20) }]}>
              <View style={styles.playerHeader}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={styles.playerTag}>
                    {selectedVideo.section === "inspire"
                      ? t("kindness.inspire.title")
                      : t("kindness.outOf.title")}
                  </Text>
                  <Text style={styles.playerTitle}>{selectedVideo.title}</Text>
                </View>
                <TouchableOpacity
                  onPress={() => setSelectedVideo(null)}
                  style={styles.modalCloseBtn}
                  accessibilityRole="button"
                  accessibilityLabel={t("common.close")}
                >
                  <Ionicons name="close" size={20} color={SystemColors.label} />
                </TouchableOpacity>
              </View>

              <MemoryVideo uri={selectedVideo.videoUri} style={styles.playerVideo} />

              <ScrollView style={styles.playerDetails} showsVerticalScrollIndicator={false}>
                <View style={styles.playerMetaRow}>
                  <Text style={styles.playerCreator}>
                    {selectedVideo.creatorName} · {selectedVideo.location}
                  </Text>
                  <TouchableOpacity
                    onPress={() => kindnessService.toggleLike(selectedVideo.id)}
                    style={styles.likeBtn}
                  >
                    <Ionicons
                      name={selectedVideo.isLiked ? "heart" : "heart-outline"}
                      size={20}
                      color={SystemColors.pink}
                    />
                    <Text style={styles.likeCountText}>{selectedVideo.likes}</Text>
                  </TouchableOpacity>
                </View>
                {selectedVideo.mentorName ? (
                  <Text style={styles.playerMentor}>Honouring: {selectedVideo.mentorName}</Text>
                ) : null}
                <Text style={styles.playerStory}>{selectedVideo.story}</Text>
              </ScrollView>
            </View>
          )}
        </View>
      </Modal>

      {/* Share Act of Kindness Video Modal */}
      <Modal
        visible={uploadSection !== null}
        transparent
        animationType="slide"
        onRequestClose={() => {
          stopWebRecording();
          setUploadSection(null);
        }}
      >
        <KeyboardAvoidingView behavior="padding" style={styles.uploadOverlay}>
          <Pressable style={styles.modalBackdrop} onPress={closeUpload} />
          <View style={[styles.uploadSheet, { paddingBottom: Math.max(insets.bottom + 16, 24) }]}>
            <View style={styles.sheetHandle} />
            <View style={styles.uploadHeader}>
              <Text style={styles.uploadTitle}>{t("kindness.shareVideo")}</Text>
              <TouchableOpacity onPress={closeUpload} style={styles.modalCloseBtn}>
                <Ionicons name="close" size={20} color={SystemColors.label} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <View style={styles.sectionSwitchRow}>
                <TouchableOpacity
                  onPress={() => setUploadSection("inspire")}
                  style={[
                    styles.sectionSwitchBtn,
                    uploadSection === "inspire" && styles.sectionSwitchActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.sectionSwitchText,
                      uploadSection === "inspire" && styles.sectionSwitchTextActive,
                    ]}
                  >
                    Inspire Someone Today
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setUploadSection("out_of_kindness")}
                  style={[
                    styles.sectionSwitchBtn,
                    uploadSection === "out_of_kindness" && styles.sectionSwitchActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.sectionSwitchText,
                      uploadSection === "out_of_kindness" && styles.sectionSwitchTextActive,
                    ]}
                  >
                    Out of Kindness
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.pickerRow}>
                <TouchableOpacity
                  style={styles.pickerBtn}
                  onPress={() => handlePickVideo(false)}
                  disabled={picking}
                >
                  <Ionicons name="film-outline" size={18} color={SystemColors.blue} />
                  <Text style={styles.pickerBtnText}>
                    {pickedVideoUri ? "Video Attached ✓" : "Choose Video"}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.pickerBtn}
                  onPress={() => Platform.OS === "web" ? handleRecordWebVideo() : handlePickVideo(true)}
                  disabled={picking || webRecordingActive}
                >
                  <Ionicons name="videocam-outline" size={18} color={Palette.accentMint} />
                  <Text style={styles.pickerBtnText}>Record Video</Text>
                </TouchableOpacity>
              </View>

              {Platform.OS === "web" && webRecordingActive && webRecordingStream && (
                <View style={styles.webRecordingBox}>
                  {React.createElement("video", {
                    autoPlay: true,
                    muted: true,
                    playsInline: true,
                    ref: (element: HTMLVideoElement | null) => {
                      if (element && element.srcObject !== webRecordingStream) {
                        element.srcObject = webRecordingStream;
                      }
                    },
                    style: {
                      width: "100%",
                      height: 190,
                      objectFit: "cover",
                      backgroundColor: "#000000",
                      borderRadius: 12,
                    },
                  })}
                  <TouchableOpacity
                    style={styles.stopRecordingBtn}
                    onPress={stopWebRecording}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="stop-circle-outline" size={18} color="#FFFFFF" />
                    <Text style={styles.stopRecordingText}>Stop Recording</Text>
                  </TouchableOpacity>
                </View>
              )}

              <Text style={styles.inputLabel}>Title</Text>
              <TextInput
                value={videoTitle}
                onChangeText={setVideoTitle}
                placeholder="e.g. Surprising my math teacher with lunch & flowers"
                placeholderTextColor={Palette.textMuted}
                style={styles.input}
              />

              <Text style={styles.inputLabel}>Teacher / Mentor Name (Optional)</Text>
              <TextInput
                value={mentorName}
                onChangeText={setMentorName}
                placeholder="e.g. Mrs. Anita Sharma"
                placeholderTextColor={Palette.textMuted}
                style={styles.input}
              />

              <Text style={styles.inputLabel}>City & Country</Text>
              <TextInput
                value={locationText}
                onChangeText={setLocationText}
                placeholder="e.g. Mumbai, India"
                placeholderTextColor={Palette.textMuted}
                style={styles.input}
              />

              <Text style={styles.inputLabel}>Story Behind This Kindness</Text>
              <TextInput
                value={storyText}
                onChangeText={setStoryText}
                placeholder="Share what happened and who it inspired..."
                placeholderTextColor={Palette.textMuted}
                style={[styles.input, styles.textArea]}
                multiline
              />

              <TouchableOpacity
                onPress={handlePublishVideo}
                style={styles.publishBtn}
                activeOpacity={0.85}
                disabled={webRecordingActive}
              >

                <Text style={styles.publishBtnText}>Post To Kindness Feed</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 24,
    marginBottom: 24,
  },
  sectionBlock: {
    gap: 12,
  },
  sectionHeaderWrap: {
    paddingHorizontal: Layout.margin,
    gap: 6,
  },
  sectionTopBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  sectionTopLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sectionPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  sectionPillText: {
    fontSize: 11.5,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  sectionTitle: {
    fontSize: 22,
    lineHeight: 27,
    fontWeight: "900",
    color: "#FFFFFF",
    letterSpacing: -0.3,
    fontFamily: AppFonts.displaySans,
  },
  sectionSub: {
    fontSize: 13,
    lineHeight: 18,
    color: "rgba(235, 235, 245, 0.58)",
  },
  shareMiniBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    backgroundColor: "#141517",
  },
  shareMiniText: {
    fontSize: 11.5,
    fontWeight: "700",
  },
  seeAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingVertical: 4,
    paddingLeft: 6,
  },
  seeAllText: {
    fontSize: 13,
    color: "#7DD3FC",
    fontWeight: "700",
  },
  cardsScroll: {
    paddingHorizontal: Layout.margin,
    gap: 14,
  },
  cardsStack: {
    flexDirection: "column",
  },
  videoCard: {
    backgroundColor: SystemColors.secondarySystemBackground,
    borderRadius: 20,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: SystemColors.separator,
  },
  thumbContainer: {
    width: "100%",
    height: 164,
    position: "relative",
    backgroundColor: "#111113",
  },
  thumbImg: {
    width: "100%",
    height: "100%",
  },
  thumbTopRow: {
    position: "absolute",
    top: 10,
    left: 10,
    right: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  locationBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(0,0,0,0.62)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    maxWidth: "70%",
  },
  locationText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  durationBadge: {
    backgroundColor: "rgba(0,0,0,0.72)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  durationText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#FFFFFF",
    fontVariant: ["tabular-nums"],
  },
  playOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
  playHalo: {
    width: 66,
    height: 66,
    borderRadius: 33,
    alignItems: "center",
    justifyContent: "center",
  },
  playCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0px 6px 14px rgba(0, 0, 0, 0.4)",
  },
  cardBody: {
    padding: 15,
    gap: 5,
  },
  cardTitle: {
    ...TextStyles.headline,
    fontSize: 15.5,
    fontWeight: "800",
    color: "#FFFFFF",
    lineHeight: 21,
  },
  cardMeta: {
    fontSize: 12,
    color: "rgba(235, 235, 245, 0.58)",
    fontWeight: "500",
  },
  cardCreatorBold: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  cardStory: {
    fontSize: 12.5,
    color: "rgba(235, 235, 245, 0.62)",
    lineHeight: 18,
    marginTop: 2,
  },
  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(255, 255, 255, 0.08)",
  },
  footerStats: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  likeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    minHeight: 40,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: SystemColors.secondarySystemFill,
  },
  likeCountText: {
    fontSize: 14,
    fontWeight: "700",
    color: SystemColors.label,
    fontVariant: ["tabular-nums"],
  },
  viewMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  footerCount: {
    fontSize: 12,
    fontWeight: "600",
    color: "rgba(235, 235, 245, 0.72)",
    fontVariant: ["tabular-nums"],
  },
  watchPillBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  watchPillText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#111111",
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0, 0, 0, 0.78)",
  },
  playerCard: {
    width: "100%",
    maxWidth: 640,
    maxHeight: "90%",
    backgroundColor: SystemColors.secondarySystemBackground,
    borderRadius: 24,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: SystemColors.separator,
  },
  playerHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    padding: 16,
  },
  playerTag: {
    fontSize: 11,
    fontWeight: "700",
    color: Palette.accentAmber,
    textTransform: "uppercase",
    marginBottom: 4,
  },
  playerTitle: {
    ...TextStyles.headline,
    color: SystemColors.label,
  },
  modalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: SystemColors.tertiarySystemFill,
    alignItems: "center",
    justifyContent: "center",
  },
  playerVideo: {
    borderRadius: 0,
  },
  playerDetails: {
    padding: 16,
    maxHeight: 200,
  },
  playerMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  playerCreator: {
    ...TextStyles.subheadline,
    fontWeight: "700",
    color: SystemColors.label,
    flex: 1,
  },
  playerMentor: {
    ...TextStyles.footnote,
    color: Palette.accentMint,
    fontWeight: "600",
    marginBottom: 6,
  },
  playerStory: {
    ...TextStyles.body,
    fontSize: 14,
    lineHeight: 21,
    color: SystemColors.secondaryLabel,
  },
  uploadOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    alignItems: "center",
  },
  uploadSheet: {
    width: "100%",
    maxWidth: 580,
    maxHeight: "88%",
    backgroundColor: SystemColors.secondarySystemBackground,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: SystemColors.tertiaryLabel,
    alignSelf: "center",
    marginBottom: 12,
  },
  uploadHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  uploadTitle: {
    ...TextStyles.title3,
    color: SystemColors.label,
  },
  sectionSwitchRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 14,
  },
  sectionSwitchBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: SystemColors.tertiarySystemFill,
    alignItems: "center",
  },
  sectionSwitchActive: {
    backgroundColor: SystemColors.label,
  },
  sectionSwitchText: {
    fontSize: 12,
    fontWeight: "700",
    color: SystemColors.secondaryLabel,
  },
  sectionSwitchTextActive: {
    color: SystemColors.inverseLabel,
  },
  pickerRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 14,
  },
  pickerBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: SystemColors.tertiarySystemFill,
  },
  pickerBtnText: {
    ...TextStyles.subheadline,
    fontWeight: "700",
    color: SystemColors.label,
  },
  webRecordingBox: {
    gap: 10,
    marginBottom: 14,
  },
  stopRecordingBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: "#C62828",
  },
  stopRecordingText: {
    ...TextStyles.subheadline,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  inputLabel: {
    ...TextStyles.caption1,
    fontWeight: "700",
    color: SystemColors.secondaryLabel,
    textTransform: "uppercase",
    marginBottom: 6,
    marginTop: 8,
  },
  input: {
    backgroundColor: SystemColors.tertiarySystemFill,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    ...TextStyles.body,
    color: SystemColors.label,
  },
  textArea: {
    minHeight: 84,
    textAlignVertical: "top",
  },
  publishBtn: {
    marginTop: 18,
    marginBottom: 8,
    backgroundColor: Palette.accentMint,
    borderRadius: 999,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  publishBtnText: {
    fontSize: 15,
    fontWeight: "800",
    color: "#111111",
  },
});
