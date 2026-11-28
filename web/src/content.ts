/** Public fields from the 20 Nov 2026 run. Emails and private notes stay out. */

export const accessMail = "hello@helixgrowth.io";

export const accessHref =
  "mailto:hello@helixgrowth.io?subject=MobileGems&body=What%20I%20want%20found%3A%0A";

export const recorded = "20 Nov 2026";

export type GemLayout = "feature" | "quiet" | "place" | "split" | "editorial" | "signal";

export type Gem = {
  id: string;
  name: string;
  publisher: string;
  category: string;
  storefront: string;
  mrr: string;
  signal: string;
  ratings: string;
  /** Set only when every stored rating sits on a version released within 30 days. */
  versionNote: string | null;
  updated: string;
  icon: string;
  layout: GemLayout;
  from: "left" | "right" | "up";
};

export const gems: Gem[] = [
  {
    id: "buffro",
    name: "Buffro: Ranked Workout Tracker",
    publisher: "PT DUO DIGITAL INTERNASIONAL",
    category: "Health & Fitness",
    storefront: "United States",
    mrr: "$10k - $50k MRR",
    signal: "High-Velocity Indie",
    ratings: "290",
    versionNote: "290 on this version",
    updated: "19 Nov 2026",
    icon: "/icons/buffro.jpg",
    layout: "feature",
    from: "left",
  },
  {
    id: "stitch",
    name: "stitch: mini-vlog journal",
    publisher: "Viva Interactive Inc.",
    category: "Photo & Video",
    storefront: "United States",
    mrr: "< $5k MRR",
    signal: "High-Velocity Indie",
    ratings: "59",
    versionNote: "59 on this version",
    updated: "17 Nov 2026",
    icon: "/icons/stitch.jpg",
    layout: "quiet",
    from: "up",
  },
  {
    id: "somnr",
    name: "Somnr: Sleepmaxxing",
    publisher: "Kaml Abdel-Kader",
    category: "Health & Fitness",
    storefront: "United Kingdom",
    mrr: "< $5k MRR",
    signal: "High-Velocity Indie",
    ratings: "120",
    versionNote: "120 on this version",
    updated: "14 Nov 2026",
    icon: "/icons/somnr.jpg",
    layout: "place",
    from: "right",
  },
  {
    id: "spendback",
    name: "Spendback: Expense Tracker",
    publisher: "SCRAMBLY SRL",
    category: "Finance",
    storefront: "United States",
    mrr: "$10k - $50k MRR",
    signal: "High-Velocity Indie",
    ratings: "443",
    versionNote: "443 on this version",
    updated: "20 Nov 2026",
    icon: "/icons/spendback.jpg",
    layout: "split",
    from: "left",
  },
  {
    id: "verbi",
    name: "Verbi: Speak a New Language",
    publisher: "ACADIA LABS INC.",
    category: "Education",
    storefront: "United States",
    mrr: "$10k - $50k MRR",
    signal: "High-Velocity Indie",
    ratings: "406",
    versionNote: "406 on this version",
    updated: "17 Nov 2026",
    icon: "/icons/verbi.jpg",
    layout: "editorial",
    from: "right",
  },
  {
    id: "madfluent",
    name: "Mad Fluent - AI Language Tutor",
    publisher: "Northernlight Services LLP",
    category: "Education",
    storefront: "United States",
    mrr: "< $5k MRR",
    signal: "Early Traction",
    ratings: "123",
    versionNote: null,
    updated: "10 Oct 2026",
    icon: "/icons/madfluent.jpg",
    layout: "signal",
    from: "up",
  },
];

export type Beat =
  | { kind: "cmd"; text: string }
  | { kind: "scan" }
  | { kind: "find"; title: string; lines: string[] };

const buffro = gems[0];
const spendback = gems[3];

/** A glimpse of one real command and two finds. Not the full walk. */
export const beats: Beat[] = [
  { kind: "cmd", text: "./appscout" },
  { kind: "scan" },
  {
    kind: "find",
    title: buffro.name,
    lines: [`${buffro.category} · ${buffro.storefront}`, buffro.signal],
  },
  {
    kind: "find",
    title: spendback.name,
    lines: [`${spendback.category} · ${spendback.storefront}`, spendback.mrr],
  },
];
