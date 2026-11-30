/** Public fields from the 20 Nov 2026 run. Emails and private notes stay out. */

export const accessMail = "hello@helixgrowth.io";

export const startCommand = "./appscout";

export const accessHref =
  "mailto:hello@helixgrowth.io?subject=MobileGems&body=What%20I%20want%20found%3A%0A";

export const recorded = "20 Nov 2026";

export type GemLayout = "feature" | "quiet" | "place" | "split" | "editorial" | "signal" | "score";

export type Gem = {
  id: string;
  name: string;
  publisher: string;
  category: string;
  storefront: string;
  mrr: string;
  signal: string;
  /** Store average, one decimal. */
  rating: string;
  ratings: string;
  /** Inferred from ratings with the same benchmark as the monthly range. */
  downloads: string;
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
    rating: "4.9",
    ratings: "290",
    downloads: "≈ 10k",
    versionNote: "290 on this version",
    updated: "19 Nov 2026",
    icon: "/icons/buffro.jpg",
    layout: "feature",
    from: "left",
  },
  {
    id: "spendback",
    name: "Spendback: Expense Tracker",
    publisher: "SCRAMBLY SRL",
    category: "Finance",
    storefront: "United States",
    mrr: "$10k - $50k MRR",
    signal: "High-Velocity Indie",
    rating: "4.8",
    ratings: "443",
    downloads: "≈ 13k",
    versionNote: "443 on this version",
    updated: "20 Nov 2026",
    icon: "/icons/spendback.jpg",
    layout: "split",
    from: "left",
  },
  {
    id: "hala",
    name: "Hala: Speak English with AI",
    publisher: "Bui Khoi",
    category: "Education",
    storefront: "United States",
    mrr: "$10k - $50k MRR",
    signal: "",
    rating: "4.7",
    ratings: "431",
    downloads: "≈ 17k",
    versionNote: "431 on this version",
    updated: "19 Nov 2026",
    icon: "/icons/hala.jpg",
    layout: "editorial",
    from: "right",
  },
  {
    id: "resolve",
    name: "Resolve: Habit Tracker",
    publisher: "JBE Digital Ltd",
    category: "Health & Fitness",
    storefront: "United States",
    mrr: "$10k - $50k MRR",
    signal: "High-Velocity Indie",
    rating: "4.7",
    ratings: "331",
    downloads: "≈ 12k",
    versionNote: "331 on this version",
    updated: "2 Nov 2026",
    icon: "/icons/resolve.jpg",
    layout: "signal",
    from: "up",
  },
  {
    id: "verbi",
    name: "Verbi: Speak a New Language",
    publisher: "ACADIA LABS INC.",
    category: "Education",
    storefront: "United States",
    mrr: "$10k - $50k MRR",
    signal: "High-Velocity Indie",
    rating: "4.6",
    ratings: "406",
    downloads: "≈ 16k",
    versionNote: "406 on this version",
    updated: "17 Nov 2026",
    icon: "/icons/verbi.jpg",
    layout: "feature",
    from: "right",
  },
  {
    id: "journal",
    name: "Daily Journal Log, Private",
    publisher: "Custom Arts Ltd",
    category: "Productivity",
    storefront: "United States",
    mrr: "$10k - $50k MRR",
    signal: "",
    rating: "4.9",
    ratings: "461",
    downloads: "≈ 16k",
    versionNote: "461 on this version",
    updated: "6 Nov 2026",
    icon: "/icons/journal.jpg",
    layout: "score",
    from: "up",
  },
];

export type Beat =
  | { kind: "cmd"; text: string }
  | { kind: "scan" }
  | { kind: "find"; title: string; lines: string[] };

const buffro = gems[0];
const spendback = gems[1];

/** A glimpse of one real command and two finds. Not the full walk. */
export const beats: Beat[] = [
  { kind: "cmd", text: "./appscout" },
  { kind: "scan" },
  {
    kind: "find",
    title: buffro.name,
    lines: [`${buffro.category} · ${buffro.rating}`, buffro.signal],
  },
  {
    kind: "find",
    title: spendback.name,
    lines: [`${spendback.category} · ${spendback.downloads} downloads`, spendback.mrr],
  },
];

export const notes = [
  {
    cmd: "./appscout",
    text: "Starts a run.",
  },
  {
    cmd: "./appscout --demo",
    text: "Plays a cached sample for one category and writes a CSV. It stays offline.",
  },
  {
    cmd: "./appscout send",
    text: "Mail. It asks twice. A run never sends it.",
  },
  {
    cmd: "./appscout --activate LICENSE_KEY",
    text: "Binds the key to this machine. One machine.",
  },
] as const;

export const noteLines = [
  "New rows join the sheet. Existing rows stay.",
  "A record can carry Launched Paywall, High-Velocity Indie, Sleeping Giant, or Early Traction. If none of them fit, that line stays empty.",
  "An estimate is a range. A missing number stays missing.",
  "A download figure is inferred from ratings. The store does not report one.",
  "The rating is the store average.",
  "The score is out of 100. A missing fact is left out of it.",
  "An address is kept only when it is on the store listing or the developer's site during the run. Placeholders and no-reply addresses are dropped.",
  "A run is stored as JSON and written as a CSV. A connected sheet receives new rows only.",
  "The green line is a picture of the climb. It is not a measured series.",
] as const;

export const faqs = [
  {
    q: "What am I looking at?",
    a: `Public apps from the top range of a run on ${recorded}. The cards are six of them. The icons, names, and publishers are the store's.`,
  },
  {
    q: "Where does a record come from?",
    a: "A run reads the App Store, Google Play, a store lookup, and the developer's site. It walks contact, support, and privacy. An address is kept only when it is on the page during that run. Placeholders and no-reply addresses are dropped. An address you've set aside stays off the send.",
  },
  {
    q: "What is the score?",
    a: "A number out of 100. A missing fact is left out of the score. It is not treated as zero.",
  },
  {
    q: "What does the month include?",
    a: "Up to 1,000 matching app records. A signal when the record has one. An estimated range when it has one. An estimated download figure, inferred from ratings. The store rating. A score out of 100. New rows on the sheet you already keep.",
  },
  {
    q: "How do I start?",
    a: "Copy ./appscout and run it. It starts a run. The address on the page is hello@helixgrowth.io.",
  },
  {
    q: "Does a run send mail?",
    a: "No. Mail is ./appscout send, and it asks twice.",
  },
  {
    q: "What if a number is missing?",
    a: "It stays missing. Monthly figures and download figures on this page are estimates.",
  },
  {
    q: "What is the green line?",
    a: "A picture of the climb. The range next to it is an estimate, not a measured series. The rating beside it is the store's.",
  },
  {
    q: "Can I look without a network?",
    a: "./appscout --demo plays a cached sample and writes a CSV. It stays offline.",
  },
  {
    q: "What are the big numbers?",
    a: "Published counts for the two stores. They ease in, then the listing totals step forward at the published daily pace. That step is a picture, not a live feed, and it is not a MobileGems total. The chart beside the spend is a picture of the climb.",
  },
  {
    q: "How does a record arrive?",
    a: "As JSON stored with the run, as a CSV written beside it, and as new rows on a sheet when one is connected. ./appscout --demo writes a CSV and leaves the sheet alone.",
  },
] as const;
