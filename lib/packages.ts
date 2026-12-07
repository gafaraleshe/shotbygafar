/*
 * Every bookable package, in one place. The pricing page, the booking
 * flow, the home page and the Hermite Flow invoice amount all read from
 * here, so a price changed here changes everywhere.
 *
 *   id        used in links: /booking?package=<id>
 *   price     starting price in £ (ex-VAT); undefined = quoted
 *   hours     how long the shoot runs, for the calendar invite
 *   featured  shown with a "Most booked" tag
 */

export type CategoryId = "reels" | "photo" | "events";

export type Package = {
  id: string;
  category: CategoryId;
  name: string;
  tagline: string;
  price?: number;
  unit: string;
  hours: number;
  features: string[];
  featured?: boolean;
};

export const categories: { id: CategoryId; title: string; blurb: string }[] = [
  {
    id: "reels",
    title: "Reels & social",
    blurb: "Short-form vertical video, filmed and edited ready to post.",
  },
  {
    id: "photo",
    title: "Photo & brand",
    blurb: "Portraits and content sessions for people and brands.",
  },
  {
    id: "events",
    title: "Events & weddings",
    blurb: "Full coverage, photo and film, from start to finish.",
  },
];

export const packages: Package[] = [
  {
    id: "reels-starter",
    category: "reels",
    name: "Reels Starter",
    tagline: "Try it out · 1 location",
    price: 180,
    unit: "per shoot",
    hours: 1,
    features: [
      "1 hour of filming",
      "3 edited reels (9:16, 15–60s)",
      "Hooks, captions & on-screen text",
      "Trending-audio suggestions",
      "Delivered within 5 days",
    ],
  },
  {
    id: "reels-content-day",
    category: "reels",
    name: "Reels Content Day",
    tagline: "Batch a month of content",
    price: 320,
    unit: "per shoot",
    hours: 2,
    featured: true,
    features: [
      "2 hours of filming, up to 2 locations",
      "6 edited reels (9:16, 15–60s)",
      "10+ raw b-roll clips to reuse",
      "Hooks, captions & on-screen text",
      "1 round of edits per reel",
      "Delivered within 5 days",
    ],
  },
  {
    id: "reels-monthly",
    category: "reels",
    name: "Reels Monthly",
    tagline: "Always posting · priority",
    price: 600,
    unit: "per month",
    hours: 2,
    features: [
      "2 × 2-hour shoots every month",
      "12 edited reels a month",
      "Monthly content-plan call",
      "Priority 72-hour delivery",
      "Cancel any time after 2 months",
    ],
  },
  {
    id: "portrait",
    category: "photo",
    name: "Portrait Session",
    tagline: "Individuals · creatives",
    price: 150,
    unit: "per session",
    hours: 1,
    features: [
      "Up to 1 hour, studio or on location",
      "1 outfit / look",
      "15+ edited high-res images",
      "Online gallery delivery",
      "Personal usage rights",
    ],
  },
  {
    id: "brand-content",
    category: "photo",
    name: "Brand Content",
    tagline: "Product · promo · social",
    price: 350,
    unit: "per shoot",
    hours: 4,
    features: [
      "Half-day content session",
      "30+ edited images",
      "3–5 short vertical clips",
      "Commercial usage licence",
    ],
  },
  {
    id: "event-coverage",
    category: "events",
    name: "Event Coverage",
    tagline: "Parties · birthdays · corporate",
    price: 450,
    unit: "per event",
    hours: 4,
    features: [
      "Up to 4 hours of coverage",
      "80+ edited high-res images",
      "1–2 min highlight reel",
      "48-hour sneak-peek selection",
    ],
  },
  {
    id: "wedding",
    category: "events",
    name: "Wedding Film & Photo",
    tagline: "Full day · cinematic",
    price: 1200,
    unit: "per wedding",
    hours: 8,
    features: [
      "Up to 8 hours of coverage",
      "Cinematic highlight film",
      "250+ edited high-res images",
      "Online gallery + USB",
    ],
  },
];

/** Not sure, or something not listed: a quote after a chat. */
export const CUSTOM: Package = {
  id: "custom",
  category: "photo",
  name: "Something else",
  tagline: "Concerts, football, nightlife…",
  unit: "quoted",
  hours: 2,
  features: ["Tell me the idea and I'll quote to fit"],
};

export const addOns: { id: string; name: string; price: number; unit?: string }[] =
  [
    { id: "extra-reel", name: "Extra edited reel", price: 45 },
    { id: "extra-hour", name: "Extra hour of filming / coverage", price: 90 },
    { id: "rush", name: "Rush 48-hour delivery", price: 120 },
    { id: "extra-images", name: "10 more edited images", price: 40 },
    { id: "second-shooter", name: "Second shooter", price: 200 },
  ];

export const DEPOSIT_RATE = 0.3;

export const allPackages = [...packages, CUSTOM];
export const packageById = (id: string) => allPackages.find(p => p.id === id);
export const packagesIn = (c: CategoryId) =>
  packages.filter(p => p.category === c);
export const categoryOf = (p: Package) =>
  categories.find(c => c.id === p.category)!;

export const gbp = (n: number) =>
  `£${n.toLocaleString("en-GB", { maximumFractionDigits: 0 })}`;

/** The starting total for a package plus add-ons, if it has a price. */
export function estimate(pkgId: string, addOnIds: string[] = []) {
  const p = packageById(pkgId);
  if (!p || p.price == null) return undefined;
  const extras = addOns
    .filter(a => addOnIds.includes(a.id))
    .reduce((sum, a) => sum + a.price, 0);
  return p.price + extras;
}
