  import React, { useEffect, useState } from "react";
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppFonts, Layout, Palette, SystemColors, TextStyles, alphaColor } from "@/constants/theme";
import { useT } from "@/i18n";
import {
  CURRENCY_SYMBOL,
  donationService,
  formatCareAmount,
  type CareCampaign,
  type CareCategory,
  type CareCurrency,
} from "@/services/donationService";
import {
  createDonationCheckout,
  getDonationPaymentStatus,
  openDonationCheckout,
  type DonationPaymentStatus,
} from "@/services/razorpayService";
import { userProfileService } from "@/services/userProfileService";

interface MentorCareSectionProps {
  variant?: "home" | "hub";
  onSeeAllPress?: () => void;
  /** Optional mentor name prefill when opening "Start Care Fund". */
  prefillMentorName?: string;
}

const PRESET_AMOUNTS: Record<CareCurrency, number[]> = {
  INR: [500, 1000, 2500, 5000],
  USD: [10, 25, 50, 100],
  EUR: [10, 25, 50, 100],
  GBP: [10, 25, 50, 100],
};

export default function MentorCareSection({
  variant = "home",
  onSeeAllPress,
  prefillMentorName,
}: MentorCareSectionProps) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isWide = width >= 768;

  const [campaigns, setCampaigns] = useState<CareCampaign[]>(() => donationService.getCampaigns());
  const [activeCampaign, setActiveCampaign] = useState<CareCampaign | null>(null);
  const [amountInput, setAmountInput] = useState("");
  const [donorName, setDonorName] = useState(() => userProfileService.getProfile().name || "");
  const [careMessage, setCareMessage] = useState("");
  const [receiptCampaign, setReceiptCampaign] = useState<{
    mentorName: string;
    amountText: string;
  } | null>(null);
  const [paymentInProgress, setPaymentInProgress] = useState(false);
  const [pendingPayment, setPendingPayment] = useState<{
    id: string;
    campaignId: string;
    donorName: string;
    amount: number;
    message: string;
  } | null>(null);

  // Create new care fund modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newMentorName, setNewMentorName] = useState(prefillMentorName || "");
  const [newRole, setNewRole] = useState("");
  const [newLocation, setNewLocation] = useState("");
  const [newCondition, setNewCondition] = useState("");
  const [newCategory, setNewCategory] = useState<CareCategory>("Medication");
  const [newCurrency, setNewCurrency] = useState<CareCurrency>("INR");
  const [newGoal, setNewGoal] = useState("50000");
  const [newStory, setNewStory] = useState("");

  useEffect(() => {
    donationService.initialize();
    const sync = () => {
      const next = donationService.getCampaigns();
      setCampaigns(next);
      setActiveCampaign((prev) => (prev ? next.find((c) => c.id === prev.id) ?? prev : null));
    };
    sync();
    return donationService.subscribe(sync);
  }, []);

  const cardWidth =
    variant === "home"
      ? Math.min(312, Math.max(264, width * 0.78))
      : isWide
      ? 356
      : width - Layout.margin * 2;

  const openDonateModal = (campaign: CareCampaign) => {
    const presets = PRESET_AMOUNTS[campaign.currency] || PRESET_AMOUNTS.USD;
    setAmountInput(String(presets[1]));
    setCareMessage("");
    setReceiptCampaign(null);
    setPendingPayment(null);
    setActiveCampaign(campaign);
  };

  const recordVerifiedDonation = (payment: NonNullable<typeof pendingPayment>) => {
    const updated = donationService.contribute({
      campaignId: payment.campaignId,
      donorName: payment.donorName,
      amount: payment.amount,
      message: payment.message,
    });
    if (!updated) {
      throw new Error("Payment was verified, but the campaign could not be updated locally.");
    }
    setReceiptCampaign({
      mentorName: updated.mentorName,
      amountText: formatCareAmount(payment.amount, updated.currency),
    });
    setPendingPayment(null);
  };

  const handleCheckPaymentStatus = async () => {
    if (!pendingPayment) return;
    setPaymentInProgress(true);
    try {
      const status = await getDonationPaymentStatus(pendingPayment.id);
      if (status === "paid") {
        recordVerifiedDonation(pendingPayment);
      } else {
        const statusMessage: Record<Exclude<DonationPaymentStatus, "paid">, string> = {
          pending: "Payment is still processing. Please check again in a moment.",
          failed: "The payment was not completed. You can try again.",
          cancelled: "The checkout was cancelled. No donation has been recorded.",
        };
        Alert.alert("Payment Not Confirmed", statusMessage[status]);
        if (status !== "pending") setPendingPayment(null);
      }
    } catch (error) {
      Alert.alert(
        "Unable to Check Payment",
        error instanceof Error ? error.message : "Please try again."
      );
    } finally {
      setPaymentInProgress(false);
    }
  };

  const handleConfirmDonation = async () => {
    if (!activeCampaign) return;
    const numeric = Number(amountInput.replace(/[^0-9.]/g, ""));
    if (!Number.isFinite(numeric) || numeric <= 0) {
      Alert.alert("Amount Required", "Please enter a valid donation amount.");
      return;
    }
    setPaymentInProgress(true);
    try {
      const payment = {
        id: "",
        campaignId: activeCampaign.id,
        donorName: donorName.trim() || "Kind Supporter",
        amount: numeric,
        message: careMessage.trim(),
      };
      const checkout = await createDonationCheckout({
        campaignId: payment.campaignId,
        amount: payment.amount,
        currency: activeCampaign.currency,
        donorName: payment.donorName,
        message: payment.message,
      });
      payment.id = checkout.paymentId;
      setPendingPayment(payment);
      await openDonationCheckout(checkout.checkoutUrl);
      const status = await getDonationPaymentStatus(checkout.paymentId);
      if (status === "paid") {
        recordVerifiedDonation(payment);
      } else if (status === "pending") {
        Alert.alert(
          "Payment Processing",
          "Your payment is not confirmed yet. Use “Check Payment Status” before trying again."
        );
      } else {
        setPendingPayment(null);
        Alert.alert("Payment Not Completed", "No donation has been recorded.");
      }
    } catch (error) {
      Alert.alert(
        "Payment Unavailable",
        error instanceof Error ? error.message : "Please try again later."
      );
    } finally {
      setPaymentInProgress(false);
    }
  };

  const handleCreateCampaign = () => {
    if (!newMentorName.trim() || !newStory.trim()) {
      Alert.alert("Details Needed", "Please enter the teacher/mentor's name and care story.");
      return;
    }
    const goalNum = Number(newGoal.replace(/[^0-9]/g, "")) || 25000;
    const created = donationService.createCampaign({
      mentorName: newMentorName.trim(),
      role: newRole.trim() || "Teacher & Mentor",
      location: newLocation.trim() || "Local Community",
      conditionTitle: newCondition.trim() || "Medication & Recovery Support",
      category: newCategory,
      story: newStory.trim(),
      currency: newCurrency,
      goalAmount: goalNum,
    });
    setCreateOpen(false);
    setNewMentorName("");
    setNewRole("");
    setNewLocation("");
    setNewCondition("");
    setNewStory("");
    openDonateModal(created);
  };

  return (
    <View style={styles.sectionContainer}>
      <View style={styles.headerWrap}>
        {/* Top Bar: Badge + Start Care Fund on left, See All > on right */}
        <View style={styles.topBarRow}>
          <View style={styles.topBarLeft}>
            <View style={styles.badge}>
              <Ionicons name="medkit" size={12} color={Palette.accentCoral} />
              <Text style={styles.badgeText}>{t("donate.medicationBadge")}</Text>
            </View>
            <TouchableOpacity
              onPress={() => setCreateOpen(true)}
              style={styles.startBtn}
              activeOpacity={0.85}
            >
              <Ionicons name="add-circle-outline" size={13} color={Palette.accentCoral} />
              <Text style={styles.startBtnText}>{t("donate.startFund")}</Text>
            </TouchableOpacity>
          </View>

          {variant === "home" && onSeeAllPress && (
            <TouchableOpacity onPress={onSeeAllPress} style={styles.seeAllBtn} activeOpacity={0.7}>
              <Text style={styles.seeAllText}>{t("common.seeAll")}</Text>
              <Ionicons name="chevron-forward" size={14} color="#7DD3FC" />
            </TouchableOpacity>
          )}
        </View>

        <Text style={styles.title} accessibilityRole="header">
          {t("donate.sectionTitle")}
        </Text>
        <Text style={styles.subtitle}>{t("donate.sectionSubtitle")}</Text>
      </View>

      <ScrollView
        horizontal={variant === "home" || isWide}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[
          styles.cardsScroll,
          variant === "hub" && !isWide && styles.cardsStack,
        ]}
      >
        {campaigns.map((campaign) => {
          const pct = Math.min(100, Math.round((campaign.raisedAmount / campaign.goalAmount) * 100));
          return (
            <View key={campaign.id} style={[styles.card, { width: cardWidth }]}>
              <View style={styles.cardTop}>
                <Image source={{ uri: campaign.avatarUri }} style={styles.avatar} />
                <View style={{ flex: 1 }}>
                  <View style={styles.categoryChip}>
                    <Text style={styles.categoryChipText}>{campaign.category}</Text>
                  </View>
                  <Text style={styles.mentorName} numberOfLines={1}>
                    {campaign.mentorName}
                  </Text>
                  <Text style={styles.mentorRole} numberOfLines={1}>
                    {campaign.role} · {campaign.location}
                  </Text>
                </View>
              </View>

              <Text style={styles.conditionTitle} numberOfLines={2}>
                {campaign.conditionTitle}
              </Text>
              <Text style={styles.story} numberOfLines={3}>
                {campaign.story}
              </Text>

              <View style={styles.progressWrap}>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${pct}%` }]} />
                </View>
                <View style={styles.progressStatsRow}>
                  <Text style={styles.raisedText}>
                    {formatCareAmount(campaign.raisedAmount, campaign.currency)}{" "}
                    <Text style={styles.goalText}>
                      {t("donate.raised")} {formatCareAmount(campaign.goalAmount, campaign.currency)}
                    </Text>
                  </Text>
                  <Text style={styles.pctText}>{pct}%</Text>
                </View>
                <Text style={styles.verifiedText}>
                  ✓ {campaign.verifiedBy} · {campaign.donorsCount} {t("donate.supporters")}
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => openDonateModal(campaign)}
                style={styles.donateBtn}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel={`${t("donate.cta")} for ${campaign.mentorName}`}
              >
                <Ionicons name="heart" size={15} color="#111111" />
                <Text style={styles.donateBtnText}>{t("donate.cta")}</Text>
              </TouchableOpacity>
            </View>
          );
        })}
      </ScrollView>

      {/* Interactive Donation Modal */}
      <Modal
        visible={activeCampaign !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setActiveCampaign(null)}
      >
        <KeyboardAvoidingView behavior="padding" style={styles.modalOverlay}>
          <Pressable style={styles.modalBackdrop} onPress={() => setActiveCampaign(null)} />
          {activeCampaign && (
            <View style={[styles.modalSheet, { paddingBottom: Math.max(insets.bottom + 16, 24) }]}>
              <View style={styles.sheetHandle} />
              <View style={styles.modalHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalEyebrow}>{activeCampaign.category}</Text>
                  <Text style={styles.modalTitle}>Support {activeCampaign.mentorName}</Text>
                  <Text style={styles.modalSub}>{activeCampaign.conditionTitle}</Text>
                </View>
                <TouchableOpacity onPress={() => setActiveCampaign(null)} style={styles.closeBtn}>
                  <Ionicons name="close" size={20} color={SystemColors.label} />
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                {receiptCampaign ? (
                  <View style={styles.receiptBox}>
                    <View style={styles.receiptIcon}>
                      <Ionicons name="checkmark-circle" size={44} color={SystemColors.green} />
                    </View>
                    <Text style={styles.receiptTitle}>Thank You for Your Kindness!</Text>
                    <Text style={styles.receiptBody}>
                      Your gift of {receiptCampaign.amountText} towards {receiptCampaign.mentorName}
                      &apos;s medication and recovery has been recorded.
                    </Text>
                    <TouchableOpacity
                      onPress={() => setActiveCampaign(null)}
                      style={styles.doneBtn}
                    >
                      <Text style={styles.doneBtnText}>{t("common.done")}</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <>
                    <Text style={styles.fieldLabel}>
                      Choose Amount ({CURRENCY_SYMBOL[activeCampaign.currency]}{" "}
                      {activeCampaign.currency})
                    </Text>
                    <View style={styles.presetsRow}>
                      {(PRESET_AMOUNTS[activeCampaign.currency] || PRESET_AMOUNTS.USD).map((amt) => {
                        const selected = amountInput === String(amt);
                        return (
                          <TouchableOpacity
                            key={amt}
                            onPress={() => setAmountInput(String(amt))}
                            style={[styles.presetPill, selected && styles.presetPillActive]}
                          >
                            <Text style={[styles.presetText, selected && styles.presetTextActive]}>
                              {formatCareAmount(amt, activeCampaign.currency)}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    <TextInput
                      value={amountInput}
                      onChangeText={setAmountInput}
                      keyboardType="numeric"
                      placeholder="Custom amount"
                      placeholderTextColor={Palette.textMuted}
                      style={styles.input}
                    />

                    <Text style={styles.fieldLabel}>Your Name</Text>
                    <TextInput
                      value={donorName}
                      onChangeText={setDonorName}
                      placeholder="Your name or Anonymous"
                      placeholderTextColor={Palette.textMuted}
                      style={styles.input}
                    />

                    <Text style={styles.fieldLabel}>Get-Well / Kindness Note</Text>
                    <TextInput
                      value={careMessage}
                      onChangeText={setCareMessage}
                      placeholder="Write a warm recovery message for your teacher or mentor..."
                      placeholderTextColor={Palette.textMuted}
                      style={[styles.input, styles.textArea]}
                      multiline
                    />

                    {activeCampaign.recentSupporters.length > 0 && (
                      <View style={styles.supportersBox}>
                        <Text style={styles.supportersHeading}>Recent Kind Supporters</Text>
                        {activeCampaign.recentSupporters.slice(0, 3).map((sup) => (
                          <View key={sup.id} style={styles.supporterItem}>
                            <Text style={styles.supporterTop}>
                              {sup.donorName} ·{" "}
                              <Text style={{ color: Palette.accentMint }}>
                                {formatCareAmount(sup.amount, sup.currency)}
                              </Text>
                            </Text>
                            <Text style={styles.supporterMsg}>&ldquo;{sup.message}&rdquo;</Text>
                          </View>
                        ))}
                      </View>
                    )}

                    <View style={styles.paymentNotice}>
                      <Ionicons name="lock-closed-outline" size={15} color={Palette.accentMint} />
                      <Text style={styles.paymentNoticeText}>Secure checkout with Razorpay</Text>
                    </View>

                    {pendingPayment && (
                      <TouchableOpacity
                        onPress={handleCheckPaymentStatus}
                        style={styles.statusBtn}
                        activeOpacity={0.85}
                        disabled={paymentInProgress}
                      >
                        <Text style={styles.statusBtnText}>
                          {paymentInProgress ? "Checking..." : "Check Payment Status"}
                        </Text>
                      </TouchableOpacity>
                    )}

                    <TouchableOpacity
                      onPress={handleConfirmDonation}
                      style={styles.confirmBtn}
                      activeOpacity={0.85}
                      disabled={paymentInProgress || !!pendingPayment}
                    >
                      <Ionicons name="heart" size={17} color="#111111" />
                      <Text style={styles.confirmBtnText}>
                        {paymentInProgress ? "Opening secure checkout..." : "Continue to Razorpay "}
                        {amountInput
                          ? `${CURRENCY_SYMBOL[activeCampaign.currency]}${amountInput}`
                          : ""}
                      </Text>
                    </TouchableOpacity>
                  </>
                )}
              </ScrollView>
            </View>
          )}
        </KeyboardAvoidingView>
      </Modal>

      {/* Start New Care Fund Modal */}
      <Modal
        visible={createOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setCreateOpen(false)}
      >
        <KeyboardAvoidingView behavior="padding" style={styles.modalOverlay}>
          <Pressable style={styles.modalBackdrop} onPress={() => setCreateOpen(false)} />
          <View style={[styles.modalSheet, { paddingBottom: Math.max(insets.bottom + 16, 24) }]}>
            <View style={styles.sheetHandle} />
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalEyebrow}>Teacher & Mentor Support</Text>
                <Text style={styles.modalTitle}>{t("donate.startFund")}</Text>
              </View>
              <TouchableOpacity onPress={() => setCreateOpen(false)} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color={SystemColors.label} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={styles.fieldLabel}>Teacher / Mentor Name *</Text>
              <TextInput
                value={newMentorName}
                onChangeText={setNewMentorName}
                placeholder="e.g. Mr. Rajesh Gupta"
                placeholderTextColor={Palette.textMuted}
                style={styles.input}
              />

              <Text style={styles.fieldLabel}>Role & Subject</Text>
              <TextInput
                value={newRole}
                onChangeText={setNewRole}
                placeholder="e.g. Retired Mathematics Teacher"
                placeholderTextColor={Palette.textMuted}
                style={styles.input}
              />

              <Text style={styles.fieldLabel}>City & Country</Text>
              <TextInput
                value={newLocation}
                onChangeText={setNewLocation}
                placeholder="e.g. Lucknow, India"
                placeholderTextColor={Palette.textMuted}
                style={styles.input}
              />

              <Text style={styles.fieldLabel}>Health / Medication Need</Text>
              <TextInput
                value={newCondition}
                onChangeText={setNewCondition}
                placeholder="e.g. Prescription medicine & recovery checkups"
                placeholderTextColor={Palette.textMuted}
                style={styles.input}
              />

              <Text style={styles.fieldLabel}>Care Category</Text>
              <View style={styles.presetsRow}>
                {(["Medication", "Hospital & Recovery", "Mobility & Care", "Monthly Wellness"] as CareCategory[]).map(
                  (cat) => (
                    <TouchableOpacity
                      key={cat}
                      onPress={() => setNewCategory(cat)}
                      style={[styles.presetPill, newCategory === cat && styles.presetPillActive]}
                    >
                      <Text
                        style={[styles.presetText, newCategory === cat && styles.presetTextActive]}
                      >
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  )
                )}
              </View>

              <Text style={styles.fieldLabel}>Currency & Goal Amount</Text>
              <View style={styles.presetsRow}>
                {(["INR", "USD", "EUR", "GBP"] as CareCurrency[]).map((cur) => (
                  <TouchableOpacity
                    key={cur}
                    onPress={() => setNewCurrency(cur)}
                    style={[styles.presetPill, newCurrency === cur && styles.presetPillActive]}
                  >
                    <Text
                      style={[styles.presetText, newCurrency === cur && styles.presetTextActive]}
                    >
                      {CURRENCY_SYMBOL[cur]} {cur}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                value={newGoal}
                onChangeText={setNewGoal}
                keyboardType="numeric"
                placeholder="Goal amount"
                placeholderTextColor={Palette.textMuted}
                style={styles.input}
              />

              <Text style={styles.fieldLabel}>Their Story *</Text>
              <TextInput
                value={newStory}
                onChangeText={setNewStory}
                placeholder="Explain how this teacher/mentor helped others and what medication or care support they need..."
                placeholderTextColor={Palette.textMuted}
                style={[styles.input, styles.textArea]}
                multiline
              />

              <TouchableOpacity
                onPress={handleCreateCampaign}
                style={styles.confirmBtn}
                activeOpacity={0.85}
              >
                <Ionicons name="medkit" size={16} color="#111111" />
                <Text style={styles.confirmBtnText}>Launch Care Fund</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionContainer: {
    gap: 12,
    marginBottom: 26,
  },
  headerWrap: {
    paddingHorizontal: Layout.margin,
    gap: 6,
  },
  topBarRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 4,
    flexWrap: "wrap",
  },
  topBarLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
    flexShrink: 1,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: alphaColor(Palette.accentCoral, 0.25),
    backgroundColor: alphaColor(Palette.accentCoral, 0.14),
  },
  badgeText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: Palette.accentCoral,
  },
  title: {
    fontSize: 22,
    lineHeight: 27,
    fontWeight: "900",
    color: "#FFFFFF",
    letterSpacing: -0.3,
    fontFamily: AppFonts.displaySans,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
    color: "rgba(235, 235, 245, 0.58)",
  },
  startBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: alphaColor(Palette.accentCoral, 0.35),
    backgroundColor: "#141517",
  },
  startBtnText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: Palette.accentCoral,
  },
  seeAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingVertical: 4,
    paddingLeft: 4,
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
  card: {
    backgroundColor: SystemColors.secondarySystemBackground,
    borderRadius: 20,
    padding: 16,
    gap: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: SystemColors.separator,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: SystemColors.tertiarySystemBackground,
  },
  categoryChip: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: alphaColor(Palette.accentCoral, 0.14),
    marginBottom: 3,
  },
  categoryChipText: {
    fontSize: 10.5,
    fontWeight: "700",
    color: Palette.accentCoral,
  },
  mentorName: {
    ...TextStyles.headline,
    color: SystemColors.label,
  },
  mentorRole: {
    ...TextStyles.caption1,
    color: SystemColors.secondaryLabel,
  },
  conditionTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: SystemColors.label,
    lineHeight: 19,
  },
  story: {
    ...TextStyles.footnote,
    color: SystemColors.secondaryLabel,
    lineHeight: 18,
  },
  progressWrap: {
    gap: 6,
    marginTop: 2,
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: SystemColors.tertiarySystemFill,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 4,
    backgroundColor: Palette.accentMint,
  },
  progressStatsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  raisedText: {
    fontSize: 13,
    fontWeight: "700",
    color: SystemColors.label,
    fontVariant: ["tabular-nums"],
  },
  goalText: {
    fontWeight: "400",
    color: SystemColors.secondaryLabel,
  },
  pctText: {
    fontSize: 12,
    fontWeight: "700",
    color: Palette.accentMint,
    fontVariant: ["tabular-nums"],
  },
  verifiedText: {
    fontSize: 11.5,
    color: SystemColors.secondaryLabel,
  },
  donateBtn: {
    marginTop: 4,
    backgroundColor: Palette.accentCoral,
    borderRadius: 999,
    paddingVertical: 11,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  donateBtnText: {
    fontSize: 14,
    fontWeight: "800",
    color: "#111111",
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    alignItems: "center",
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0,0,0,0.72)",
  },
  modalSheet: {
    width: "100%",
    maxWidth: 580,
    maxHeight: "90%",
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
  modalHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 14,
  },
  modalEyebrow: {
    fontSize: 11,
    fontWeight: "700",
    color: Palette.accentCoral,
    textTransform: "uppercase",
    marginBottom: 2,
  },
  modalTitle: {
    ...TextStyles.title3,
    color: SystemColors.label,
  },
  modalSub: {
    ...TextStyles.footnote,
    color: SystemColors.secondaryLabel,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: SystemColors.tertiarySystemFill,
    alignItems: "center",
    justifyContent: "center",
  },
  fieldLabel: {
    ...TextStyles.caption1,
    fontWeight: "700",
    color: SystemColors.secondaryLabel,
    textTransform: "uppercase",
    marginTop: 12,
    marginBottom: 6,
  },
  presetsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 10,
  },
  presetPill: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: SystemColors.tertiarySystemFill,
  },
  presetPillActive: {
    backgroundColor: SystemColors.label,
  },
  presetText: {
    fontSize: 13,
    fontWeight: "700",
    color: SystemColors.label,
  },
  presetTextActive: {
    color: SystemColors.inverseLabel,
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
  supportersBox: {
    marginTop: 14,
    padding: 12,
    borderRadius: 14,
    backgroundColor: SystemColors.tertiarySystemFill,
    gap: 8,
  },
  supportersHeading: {
    fontSize: 12,
    fontWeight: "700",
    color: SystemColors.label,
  },
  supporterItem: {
    gap: 2,
  },
  supporterTop: {
    fontSize: 12.5,
    fontWeight: "700",
    color: SystemColors.label,
  },
  supporterMsg: {
    fontSize: 12,
    color: SystemColors.secondaryLabel,
    fontStyle: "italic",
  },
  confirmBtn: {
    marginTop: 18,
    marginBottom: 8,
    backgroundColor: Palette.accentCoral,
    borderRadius: 999,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  confirmBtnText: {
    fontSize: 15,
    fontWeight: "800",
    color: "#111111",
  },
  paymentNotice: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    marginTop: 8,
  },
  paymentNoticeText: {
    ...TextStyles.footnote,
    color: SystemColors.secondaryLabel,
  },
  statusBtn: {
    alignItems: "center",
    paddingVertical: 12,
    marginTop: 12,
  },
  statusBtnText: {
    ...TextStyles.subheadline,
    color: Palette.accentMint,
    fontWeight: "700",
  },
  receiptBox: {
    alignItems: "center",
    paddingVertical: 24,
    gap: 10,
  },
  receiptIcon: {
    marginBottom: 4,
  },
  receiptTitle: {
    ...TextStyles.title3,
    color: SystemColors.label,
    textAlign: "center",
  },
  receiptBody: {
    ...TextStyles.body,
    color: SystemColors.secondaryLabel,
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 10,
  },
  doneBtn: {
    backgroundColor: SystemColors.label,
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 999,
  },
  doneBtnText: {
    ...TextStyles.headline,
    color: SystemColors.inverseLabel,
  },
});
