/** Invented sample tape for the marketing page. These are not scraped leads. */

export type Desk = "invest" | "reach";

export type Lead = {
  id: string;
  name: string;
  desk: Desk;
  category: string;
  platform: "iOS" | "Android";
  signal: string;
  tell: string;
  specs: { label: string; value: string }[];
  note: string;
};

export const accessMail = "hello@helixgrowth.io";

export const accessHref =
  "mailto:hello@helixgrowth.io?subject=Appscout&body=Desk%3A%20fund%2C%20angel%2C%20or%20agency%0A%0AWhat%20I%20want%20found%3A%0A";

export const leads: Lead[] = [
  {
    id: "northroom",
    name: "Northroom",
    desk: "invest",
    category: "Health & fitness",
    platform: "iOS",
    signal: "High-velocity indie",
    tell: "86 / 30d",
    specs: [
      { label: "Platform", value: "iOS" },
      { label: "Category", value: "Health & fitness" },
      { label: "Released", value: "11 months ago" },
      { label: "Ratings, 30 days", value: "86" },
      { label: "Developer", value: "Solo" },
      { label: "Reach", value: "No public email" },
    ],
    note: "Rating velocity is high for an app this young, and the developer still reads as one person. Installs were not in the source, so they stay unknown.",
  },
  {
    id: "veldt",
    name: "Veldt",
    desk: "invest",
    category: "Training",
    platform: "iOS",
    signal: "Launched paywall",
    tell: "Paywall",
    specs: [
      { label: "Platform", value: "iOS" },
      { label: "Category", value: "Training" },
      { label: "Latest version", value: "3 weeks ago" },
      { label: "Ratings, 30 days", value: "40" },
      { label: "Developer", value: "Startup" },
      { label: "Reach", value: "Founder email on the site" },
    ],
    note: "A recent version turned on an in-app purchase, and new ratings are running ahead of the app’s age. The founder label comes from language on the site, not from a guessed address.",
  },
  {
    id: "milkglass",
    name: "Milkglass",
    desk: "invest",
    category: "Health & fitness",
    platform: "Android",
    signal: "Sleeping giant",
    tell: "Updated",
    specs: [
      { label: "Platform", value: "Android" },
      { label: "Category", value: "Health & fitness" },
      { label: "Released", value: "4 years ago" },
      { label: "Last update", value: "This month" },
      { label: "Developer", value: "Scaleup traction" },
      { label: "Reach", value: "Support address only" },
    ],
    note: "An older app with a large rating base, no paywall, and an update inside the last month. That shape is a sleeping giant, not a new launch.",
  },
  {
    id: "cinderlog",
    name: "Cinderlog",
    desk: "reach",
    category: "Journaling",
    platform: "iOS",
    signal: "Early traction",
    tell: "22 / 30d",
    specs: [
      { label: "Platform", value: "iOS" },
      { label: "Category", value: "Journaling" },
      { label: "Released", value: "7 months ago" },
      { label: "Ratings, 30 days", value: "22" },
      { label: "Developer", value: "Solo" },
      { label: "Reach", value: "Founder email on the contact page" },
    ],
    note: "Early traction. The mailbox sits next to founder language, so it is labeled founder. A first name alone would not have been enough.",
  },
  {
    id: "orrery",
    name: "Orrery",
    desk: "reach",
    category: "Habits",
    platform: "iOS",
    signal: "Early traction",
    tell: "support@",
    specs: [
      { label: "Platform", value: "iOS" },
      { label: "Category", value: "Habits" },
      { label: "Released", value: "9 months ago" },
      { label: "Ratings, 30 days", value: "14" },
      { label: "Developer", value: "Solo" },
      { label: "Reach", value: "Support email" },
    ],
    note: "The only public address is a support mailbox. It stays labeled support. It is still a person you can write, and it is not dressed up as a founder.",
  },
  {
    id: "scrip",
    name: "Scrip",
    desk: "reach",
    category: "Reading",
    platform: "Android",
    signal: "Early traction",
    tell: "No email",
    specs: [
      { label: "Platform", value: "Android" },
      { label: "Category", value: "Reading" },
      { label: "Released", value: "5 months ago" },
      { label: "Ratings, 30 days", value: "11" },
      { label: "Developer", value: "Solo" },
      { label: "Reach", value: "Missing email" },
    ],
    note: "Early traction, and the site offered no address worth keeping. The gap stays visible. The run does not invent one.",
  },
];

export const facts: { label: string; body: string }[] = [
  {
    label: "Stores",
    body: "It searches the App Store and Google Play for the categories you name.",
  },
  {
    label: "Fit",
    body: "You ask for a solo developer, a startup, a scaleup, or an agency. A lead that cannot be classified is kept. The largest publishers are always left out.",
  },
  {
    label: "Signal",
    body: "When the record supports it, the run names one: early traction, high-velocity indie, a paywall just launched, or a sleeping giant. A missing number stays missing.",
  },
  {
    label: "Reach",
    body: "An email is kept only when it is on the developer’s site: a mailto, visible text, or an obfuscated address. Noreply is dropped. Founder requires founder or CEO language next to the mailbox.",
  },
  {
    label: "Sheet",
    body: "Apps already in your sheet are skipped. New rows are appended. Existing rows are not overwritten or deleted.",
  },
  {
    label: "Mail",
    body: "A scrape never sends email. Sending is a second command, and it asks you twice before anything goes out. An address that asked to stop is not written to.",
  },
];

export const desks: {
  id: Desk;
  kicker: string;
  title: string;
  body: string;
}[] = [
  {
    id: "invest",
    kicker: "Angels and funds",
    title: "You want the company while it is still early.",
    body: "The run watches rating velocity, a young release, a paywall on a recent version, and older apps that updated after a long quiet stretch. You are looking at a company, not a logo on the chart.",
  },
  {
    id: "reach",
    kicker: "Agencies",
    title: "You want a person you can write this week.",
    body: "The same list, read as outbound. A solo developer in early traction. A startup that just shipped a paywall. You approve the rows. Nothing is mailed until you say send.",
  },
];
