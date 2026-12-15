import AsyncStorage from "@react-native-async-storage/async-storage";

export type CareCurrency = "INR" | "USD" | "EUR" | "GBP";
export type CareCategory = "Medication" | "Hospital & Recovery" | "Mobility & Care" | "Monthly Wellness";

export interface CareSupporter {
  id: string;
  donorName: string;
  amount: number;
  currency: CareCurrency;
  message: string;
  createdAt: string;
}

export interface CareCampaign {
  id: string;
  mentorName: string;
  role: string;
  location: string;
  countryCode: string;
  conditionTitle: string;
  category: CareCategory;
  story: string;
  currency: CareCurrency;
  goalAmount: number;
  raisedAmount: number;
  donorsCount: number;
  verifiedBy: string;
  avatarUri: string;
  recentSupporters: CareSupporter[];
  createdAt: string;
}

const STORAGE_KEY = "@honour-your-mentor/care_campaigns_v1";

export const CURRENCY_SYMBOL: Record<CareCurrency, string> = {
  INR: "₹",
  USD: "$",
  EUR: "€",
  GBP: "£",
};

export function formatCareAmount(amount: number, currency: CareCurrency): string {
  const sym = CURRENCY_SYMBOL[currency] || "$";
  return `${sym}${Math.round(amount).toLocaleString()}`;
}

const INITIAL_CAMPAIGNS: CareCampaign[] = [
  {
    id: "care-1",
    mentorName: "Mrs. Kavita Nair",
    role: "Retired Science Teacher (32 yrs)",
    location: "Kochi, India",
    countryCode: "IN",
    conditionTitle: "Post-surgery medication & physiotherapy",
    category: "Medication",
    story:
      "Mrs. Nair taught chemistry to three generations of students without ever turning anyone away. After knee replacement surgery, she needs 6 months of prescription medication and home physiotherapy.",
    currency: "INR",
    goalAmount: 120000,
    raisedAmount: 84500,
    donorsCount: 63,
    verifiedBy: "St. Mary's Alumni Association",
    avatarUri: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=500&auto=format&fit=crop&q=80",
    recentSupporters: [
      {
        id: "sup-1",
        donorName: "Rohan Varma",
        amount: 2500,
        currency: "INR",
        message: "Get well soon Ma'am! Your science classes changed my life.",
        createdAt: "2026-12-10T09:30:00.000Z",
      },
      {
        id: "sup-2",
        donorName: "Meera Pillai",
        amount: 5000,
        currency: "INR",
        message: "Sending prayers and gratitude for your recovery.",
        createdAt: "2026-12-11T16:15:00.000Z",
      },
    ],
    createdAt: "2026-11-20T08:00:00.000Z",
  },
  {
    id: "care-2",
    mentorName: "Mr. Samuel Brooks",
    role: "High School Music Mentor",
    location: "Chicago, USA",
    countryCode: "US",
    conditionTitle: "Monthly cardiac medication & rest care",
    category: "Monthly Wellness",
    story:
      "Mr. Brooks kept the band room open after school for 25 years. He is currently recovering from a heart procedure and needs support covering ongoing prescriptions and checkups.",
    currency: "USD",
    goalAmount: 4500,
    raisedAmount: 3180,
    donorsCount: 47,
    verifiedBy: "Lincoln High Alumni Choir",
    avatarUri: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=500&auto=format&fit=crop&q=80",
    recentSupporters: [
      {
        id: "sup-3",
        donorName: "Elena Cruz",
        amount: 50,
        currency: "USD",
        message: "Thank you for believing in every quiet kid in the back row.",
        createdAt: "2026-12-09T14:20:00.000Z",
      },
    ],
    createdAt: "2026-11-25T11:00:00.000Z",
  },
  {
    id: "care-3",
    mentorName: "Prof. Ramesh Kulkarni",
    role: "Mathematics Professor",
    location: "Pune, India",
    countryCode: "IN",
    conditionTitle: "Eye care & diabetes medication fund",
    category: "Hospital & Recovery",
    story:
      "Kulkarni Sir mentored hundreds of scholarship students free of cost. He is undergoing retinal treatment and needs assistance with monthly insulin and specialist visits.",
    currency: "INR",
    goalAmount: 90000,
    raisedAmount: 61200,
    donorsCount: 41,
    verifiedBy: "Pune Scholars Guild",
    avatarUri: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=500&auto=format&fit=crop&q=80",
    recentSupporters: [],
    createdAt: "2026-12-01T10:00:00.000Z",
  },
  {
    id: "care-4",
    mentorName: "Ms. Elena Martinez",
    role: "Community Art Mentor",
    location: "Madrid, Spain",
    countryCode: "ES",
    conditionTitle: "Respiratory recovery & medication support",
    category: "Mobility & Care",
    story:
      "Elena opened her studio to neighborhood youth every weekend. While she recovers from pneumonia, former students are pooling together for her medicines and home care.",
    currency: "EUR",
    goalAmount: 3000,
    raisedAmount: 2140,
    donorsCount: 34,
    verifiedBy: "Madrid Arts Collective",
    avatarUri: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500&auto=format&fit=crop&q=80",
    recentSupporters: [],
    createdAt: "2026-12-04T15:00:00.000Z",
  },
];

type Listener = () => void;

class DonationService {
  private campaigns: CareCampaign[] = [...INITIAL_CAMPAIGNS];
  private listeners = new Set<Listener>();
  private initPromise: Promise<void> | null = null;

  private notify() {
    this.listeners.forEach((l) => l());
  }

  private async persist() {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(this.campaigns));
    } catch {
      // non-fatal
    }
  }

  async initialize(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            this.campaigns = parsed;
            this.notify();
          }
        }
      } catch {
        // keep defaults
      }
    })();
    return this.initPromise;
  }

  getCampaigns(): CareCampaign[] {
    return this.campaigns;
  }

  contribute(input: {
    campaignId: string;
    donorName: string;
    amount: number;
    message?: string;
  }): CareCampaign | undefined {
    const cleanAmount = Math.max(1, Math.round(input.amount));
    let updated: CareCampaign | undefined;
    this.campaigns = this.campaigns.map((c) => {
      if (c.id !== input.campaignId) return c;
      const supporter: CareSupporter = {
        id: `sup-${Date.now()}`,
        donorName: input.donorName.trim() || "Kind Supporter",
        amount: cleanAmount,
        currency: c.currency,
        message: input.message?.trim() || "Wishing you strength and a speedy recovery.",
        createdAt: new Date().toISOString(),
      };
      updated = {
        ...c,
        raisedAmount: c.raisedAmount + cleanAmount,
        donorsCount: c.donorsCount + 1,
        recentSupporters: [supporter, ...c.recentSupporters].slice(0, 10),
      };
      return updated;
    });
    this.notify();
    void this.persist();
    return updated;
  }

  createCampaign(input: {
    mentorName: string;
    role: string;
    location: string;
    conditionTitle: string;
    category: CareCategory;
    story: string;
    currency: CareCurrency;
    goalAmount: number;
    verifiedBy?: string;
    avatarUri?: string;
  }): CareCampaign {
    const campaign: CareCampaign = {
      id: `care-${Date.now()}`,
      mentorName: input.mentorName.trim(),
      role: input.role.trim() || "Teacher & Mentor",
      location: input.location.trim() || "Local Community",
      countryCode: input.currency === "INR" ? "IN" : input.currency === "EUR" ? "EU" : "US",
      conditionTitle: input.conditionTitle.trim() || "Medication & Recovery Care",
      category: input.category,
      story: input.story.trim(),
      currency: input.currency,
      goalAmount: Math.max(100, Math.round(input.goalAmount)),
      raisedAmount: 0,
      donorsCount: 0,
      verifiedBy: input.verifiedBy?.trim() || "Community Verified",
      avatarUri:
        input.avatarUri ||
        "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=500&auto=format&fit=crop&q=80",
      recentSupporters: [],
      createdAt: new Date().toISOString(),
    };
    this.campaigns = [campaign, ...this.campaigns];
    this.notify();
    void this.persist();
    return campaign;
  }

  getTotalDonors(): number {
    return this.campaigns.reduce((sum, c) => sum + c.donorsCount, 0);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

export const donationService = new DonationService();
