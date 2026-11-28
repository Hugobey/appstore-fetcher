/** Sample collection for the marketing page. These are not live discoveries. */

export const accessMail = "hello@helixgrowth.io";

export const accessHref =
  "mailto:hello@helixgrowth.io?subject=MobileGems&body=What%20I%20want%20found%3A%0A";

export type Gem = {
  id: string;
  name: string;
  letter: string;
  category: string;
  platform: "iOS" | "Android";
  storefront: string;
  mrr: string;
  signal: string;
  ratings: string;
  recent: string;
  age: string;
  updated: string;
  reach: string;
  draw: number[];
  layout: "portrait" | "wide" | "paywall" | "giant" | "quiet";
};

export const gems: Gem[] = [
  {
    id: "northroom",
    name: "Northroom",
    letter: "N",
    category: "Health & Fitness",
    platform: "iOS",
    storefront: "US",
    mrr: "< $5k MRR",
    signal: "High-velocity indie",
    ratings: "140",
    recent: "86",
    age: "11 months",
    updated: "14 days ago",
    reach: "No public email",
    draw: [12, 18, 16, 28, 34, 41, 58, 86],
    layout: "portrait",
  },
  {
    id: "halden",
    name: "Halden",
    letter: "H",
    category: "Health & Fitness",
    platform: "iOS",
    storefront: "US",
    mrr: "< $5k MRR",
    signal: "Early traction",
    ratings: "40",
    recent: "22",
    age: "7 months",
    updated: "21 days ago",
    reach: "Founder, on the site",
    draw: [4, 6, 6, 9, 11, 14, 18, 22],
    layout: "wide",
  },
  {
    id: "veldt",
    name: "Veldt",
    letter: "V",
    category: "Health & Fitness",
    platform: "iOS",
    storefront: "UK",
    mrr: "$5k - $10k MRR",
    signal: "Launched paywall",
    ratings: "210",
    recent: "40",
    age: "14 months",
    updated: "21 days ago",
    reach: "Founder, on the site",
    draw: [8, 10, 11, 12, 14, 16, 38, 40],
    layout: "paywall",
  },
  {
    id: "milkglass",
    name: "Milkglass",
    letter: "M",
    category: "Health & Fitness",
    platform: "Android",
    storefront: "US",
    mrr: "$10k - $50k MRR",
    signal: "Sleeping giant",
    ratings: "2,400",
    recent: "18",
    age: "4 years",
    updated: "This month",
    reach: "Support address only",
    draw: [20, 22, 21, 22, 23, 22, 24, 46],
    layout: "giant",
  },
  {
    id: "scrip",
    name: "Scrip",
    letter: "S",
    category: "Lifestyle",
    platform: "Android",
    storefront: "CA",
    mrr: "< $5k MRR",
    signal: "Early traction",
    ratings: "28",
    recent: "11",
    age: "5 months",
    updated: "9 days ago",
    reach: "No public email",
    draw: [3, 4, 4, 6, 7, 8, 9, 11],
    layout: "quiet",
  },
];

export type Beat =
  | { kind: "cmd"; text: string }
  | { kind: "ask"; text: string }
  | { kind: "pick"; text: string }
  | { kind: "find"; title: string; lines: string[] }
  | { kind: "done"; text: string };

/** A replay of one real `./appscout` walk. The finds are the sample, not a live batch. */
export const beats: Beat[] = [
  { kind: "cmd", text: "./appscout" },
  { kind: "ask", text: "What best describes you?" },
  { kind: "pick", text: "Growth Consultant / Agency" },
  { kind: "ask", text: "App Pricing Model" },
  { kind: "pick", text: "Free + In-App Purchases / Subscriptions" },
  { kind: "ask", text: "Select Target Category" },
  { kind: "pick", text: "Health & Fitness" },
  { kind: "ask", text: "MRR Ranges" },
  { kind: "pick", text: "< $5k MRR" },
  { kind: "ask", text: "Which ICP are you targeting?" },
  { kind: "pick", text: "Solo developer" },
  { kind: "ask", text: "What is the minimum number of ratings an app can have?" },
  { kind: "pick", text: "10" },
  { kind: "ask", text: "What is the maximum number of ratings an app can have?" },
  { kind: "pick", text: "250" },
  { kind: "ask", text: "How old can the app be?" },
  { kind: "pick", text: "Less than 1 year" },
  { kind: "ask", text: "How recently must the app have been updated?" },
  { kind: "pick", text: "Within 60 days" },
  { kind: "ask", text: "Configuration" },
  { kind: "pick", text: "Start scraping" },
  {
    kind: "find",
    title: "1. Northroom",
    lines: [
      "Health & Fitness · iOS",
      "Ratings: 140",
      "Last update: 14 days ago",
      "Estimated MRR: < $5k MRR",
      "Buy signal: High-Velocity Indie",
    ],
  },
  {
    kind: "find",
    title: "2. Halden",
    lines: [
      "Health & Fitness · iOS",
      "Ratings: 40",
      "Last update: 21 days ago",
      "Estimated MRR: < $5k MRR",
      "Buy signal: Early Traction",
    ],
  },
  {
    kind: "done",
    text: "New rows joined the sheet. Existing rows stayed. Nothing was mailed.",
  },
];
