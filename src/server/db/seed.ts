import type { InferInsertModel } from "drizzle-orm";
import hyderabadWorkbook from "@/data/hyderabad.json";
import * as schema from "./schema";

type PlaceInsert = InferInsertModel<typeof schema.places>;
type SpotInsert = InferInsertModel<typeof schema.spots>;
type CostInsert = InferInsertModel<typeof schema.costs>;
type VerificationInsert = InferInsertModel<typeof schema.verifications>;
type TranslationInsert = InferInsertModel<typeof schema.translations>;

function slugify(name: string): string {
  return name
    .toLocaleLowerCase("en")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

function parseDuration(text: string | undefined): { min: number | null; max: number | null } {
  if (!text) return { min: null, max: null };
  const t = text.toLocaleLowerCase("en").trim();
  const fullDay = t.match(/full day\s*\(?\s*(\d+)\s*-\s*(\d+)\s*hours?/);
  if (fullDay) return { min: Number(fullDay[1]) * 60, max: Number(fullDay[2]) * 60 };
  const halfDay = t.match(/half day\s*\(?\s*(\d+)\s*-\s*(\d+)\s*hours?/);
  if (halfDay) return { min: Number(halfDay[1]) * 60, max: Number(halfDay[2]) * 60 };
  const hours = t.match(/^(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*hours?/);
  if (hours) return { min: Math.round(Number(hours[1]) * 60), max: Math.round(Number(hours[2]) * 60) };
  const hour = t.match(/^(\d+(?:\.\d+)?)\s*hours?/);
  if (hour) { const m = Math.round(Number(hour[1]) * 60); return { min: m, max: m }; }
  const mins = t.match(/^(\d+(?:\.\d+)?)\s*-\s*(\d+)\s*mins?/);
  if (mins) return { min: Number(mins[1]), max: Number(mins[2]) };
  const min = t.match(/^(\d+)\s*mins?/);
  if (min) { const m = Number(min[1]); return { min: m, max: m }; }
  return { min: null, max: null };
}

function parseClosedDays(closedDay: string): string[] {
  const t = closedDay.toLocaleLowerCase("en").trim();
  if (t === "none" || t.includes("prior booking")) return [];
  const days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
  const found = days.filter((day) => t.includes(day));
  return found.map((day) => day.charAt(0).toUpperCase() + day.slice(1));
}

const CATEGORY_CHIPS = [
  "Monument",
  "Fort",
  "Historical Site",
  "Palace/Museum",
  "Mosque",
  "Temple",
  "Museum",
  "Lake Landmark",
  "Studio/Theme Park",
  "Zoo/Safari Park",
  "Heritage Hotel/Palace",
  "Crafts Village",
];

function mapCategory(workbookCategory: string, fallback: string): string {
  const lower = workbookCategory.toLocaleLowerCase("en");
  for (const chip of CATEGORY_CHIPS) {
    if (lower.includes(chip.toLocaleLowerCase("en"))) return chip;
  }
  const first = workbookCategory.split(/[,&]/)[0].trim();
  return CATEGORY_CHIPS.includes(first) ? first : fallback;
}

const referenceHooks: Record<string, string> = {
  charminar: "The 1591 centrepiece of Hyderabad — four minarets that define the skyline; climb up for rooftop views over the Old City.",
  "mecca-masjid": "One of India's largest mosques, steps from Charminar; its bricks are said to be made with soil brought from Mecca.",
  "chowmahalla-palace": "The Nizams' former seat of power — the durbar hall, vintage cars, and sprawling courtyards.",
  "golconda-fort": "Hilltop citadel famous for acoustics: clap at the entrance gate and hear it echoed at the summit.",
  "qutb-shahi-tombs": "Landscaped mausoleums of the Qutb Shahi rulers, with the Badi Baoli stepwell nearby.",
  "birla-mandir": "White Rajasthani marble temple on a hilltop, with 360-degree views over Hussain Sagar at sunset.",
  "salar-jung-museum": "One of India's largest museums — home to the Veiled Rebecca and the 19th-century musical clock.",
  "hussain-sagar-buddha-statue": "Heart-shaped lake with a 58-foot Buddha statue on Gibraltar Rock; best seen by ferry at sunset.",
  "ramoji-film-city": "The world's largest integrated film studio complex — studio tours, live shows, and gardens; allow a full day.",
  "nehru-zoological-park": "380-acre zoo with lion and tiger safaris and a nocturnal animal house; closed Mondays.",
  "falaknuma-palace": "Scorpion-shaped 19th-century palace hotel on a hill; guided high-tea tours require prior booking.",
  shilparamam: "Arts and crafts village with handlooms, folk performances, and a rural museum.",
};

/** Structured weekly hours for reference Hyderabad places. All seeded as unverified
 * until a human verifies them (see AGENTS.md §7). Days use full English names. */
const weeklyHours: Record<string, { day: string; open: string; close: string }[]> = {
  charminar: [
    { day: "Monday", open: "09:00", close: "17:30" },
    { day: "Tuesday", open: "09:00", close: "17:30" },
    { day: "Wednesday", open: "09:00", close: "17:30" },
    { day: "Thursday", open: "09:00", close: "17:30" },
    { day: "Friday", open: "09:00", close: "17:30" },
    { day: "Saturday", open: "09:00", close: "17:30" },
    { day: "Sunday", open: "09:00", close: "17:30" },
  ],
  "mecca-masjid": [
    { day: "Monday", open: "04:30", close: "21:30" },
    { day: "Tuesday", open: "04:30", close: "21:30" },
    { day: "Wednesday", open: "04:30", close: "21:30" },
    { day: "Thursday", open: "04:30", close: "21:30" },
    { day: "Friday", open: "04:30", close: "21:30" },
    { day: "Saturday", open: "04:30", close: "21:30" },
    { day: "Sunday", open: "04:30", close: "21:30" },
  ],
  "chowmahalla-palace": [
    { day: "Monday", open: "10:00", close: "17:00" },
    { day: "Tuesday", open: "10:00", close: "17:00" },
    { day: "Wednesday", open: "10:00", close: "17:00" },
    { day: "Thursday", open: "10:00", close: "17:00" },
    { day: "Saturday", open: "10:00", close: "17:00" },
    { day: "Sunday", open: "10:00", close: "17:00" },
  ],
  "golconda-fort": [
    { day: "Monday", open: "09:00", close: "17:00" },
    { day: "Tuesday", open: "09:00", close: "17:00" },
    { day: "Wednesday", open: "09:00", close: "17:00" },
    { day: "Thursday", open: "09:00", close: "17:00" },
    { day: "Friday", open: "09:00", close: "17:00" },
    { day: "Saturday", open: "09:00", close: "17:00" },
    { day: "Sunday", open: "09:00", close: "17:00" },
  ],
  "qutb-shahi-tombs": [
    { day: "Monday", open: "09:30", close: "16:30" },
    { day: "Tuesday", open: "09:30", close: "16:30" },
    { day: "Wednesday", open: "09:30", close: "16:30" },
    { day: "Thursday", open: "09:30", close: "16:30" },
    { day: "Saturday", open: "09:30", close: "16:30" },
    { day: "Sunday", open: "09:30", close: "16:30" },
  ],
  "birla-mandir": [
    { day: "Monday", open: "07:00", close: "12:00" },
    { day: "Monday", open: "14:00", close: "21:00" },
    { day: "Tuesday", open: "07:00", close: "12:00" },
    { day: "Tuesday", open: "14:00", close: "21:00" },
    { day: "Wednesday", open: "07:00", close: "12:00" },
    { day: "Wednesday", open: "14:00", close: "21:00" },
    { day: "Thursday", open: "07:00", close: "12:00" },
    { day: "Thursday", open: "14:00", close: "21:00" },
    { day: "Friday", open: "07:00", close: "12:00" },
    { day: "Friday", open: "14:00", close: "21:00" },
    { day: "Saturday", open: "07:00", close: "12:00" },
    { day: "Saturday", open: "14:00", close: "21:00" },
    { day: "Sunday", open: "07:00", close: "12:00" },
    { day: "Sunday", open: "14:00", close: "21:00" },
  ],
  "salar-jung-museum": [
    { day: "Monday", open: "10:00", close: "18:00" },
    { day: "Tuesday", open: "10:00", close: "18:00" },
    { day: "Wednesday", open: "10:00", close: "18:00" },
    { day: "Thursday", open: "10:00", close: "18:00" },
    { day: "Saturday", open: "10:00", close: "18:00" },
    { day: "Sunday", open: "10:00", close: "18:00" },
  ],
  "hussain-sagar-buddha-statue": [
    { day: "Monday", open: "08:00", close: "22:00" },
    { day: "Tuesday", open: "08:00", close: "22:00" },
    { day: "Wednesday", open: "08:00", close: "22:00" },
    { day: "Thursday", open: "08:00", close: "22:00" },
    { day: "Friday", open: "08:00", close: "22:00" },
    { day: "Saturday", open: "08:00", close: "22:00" },
    { day: "Sunday", open: "08:00", close: "22:00" },
  ],
  "ramoji-film-city": [
    { day: "Monday", open: "09:00", close: "17:30" },
    { day: "Tuesday", open: "09:00", close: "17:30" },
    { day: "Wednesday", open: "09:00", close: "17:30" },
    { day: "Thursday", open: "09:00", close: "17:30" },
    { day: "Friday", open: "09:00", close: "17:30" },
    { day: "Saturday", open: "09:00", close: "17:30" },
    { day: "Sunday", open: "09:00", close: "17:30" },
  ],
  "nehru-zoological-park": [
    { day: "Tuesday", open: "08:30", close: "16:30" },
    { day: "Wednesday", open: "08:30", close: "16:30" },
    { day: "Thursday", open: "08:30", close: "16:30" },
    { day: "Friday", open: "08:30", close: "16:30" },
    { day: "Saturday", open: "08:30", close: "16:30" },
    { day: "Sunday", open: "08:30", close: "16:30" },
  ],
  "falaknuma-palace": [
    { day: "Monday", open: "16:00", close: "19:00" },
    { day: "Tuesday", open: "16:00", close: "19:00" },
    { day: "Wednesday", open: "16:00", close: "19:00" },
    { day: "Thursday", open: "16:00", close: "19:00" },
    { day: "Friday", open: "16:00", close: "19:00" },
    { day: "Saturday", open: "16:00", close: "19:00" },
    { day: "Sunday", open: "16:00", close: "19:00" },
  ],
  shilparamam: [
    { day: "Monday", open: "10:30", close: "20:30" },
    { day: "Tuesday", open: "10:30", close: "20:30" },
    { day: "Wednesday", open: "10:30", close: "20:30" },
    { day: "Thursday", open: "10:30", close: "20:30" },
    { day: "Friday", open: "10:30", close: "20:30" },
    { day: "Saturday", open: "10:30", close: "20:30" },
    { day: "Sunday", open: "10:30", close: "20:30" },
  ],
};

const referenceCategories: Record<string, string> = {
  charminar: "Monument",
  "mecca-masjid": "Mosque",
  "chowmahalla-palace": "Palace/Museum",
  "golconda-fort": "Fort",
  "qutb-shahi-tombs": "Historical Site",
  "birla-mandir": "Temple",
  "salar-jung-museum": "Museum",
  "hussain-sagar-buddha-statue": "Lake Landmark",
  "ramoji-film-city": "Studio/Theme Park",
  "nehru-zoological-park": "Zoo/Safari Park",
  "falaknuma-palace": "Heritage Hotel/Palace",
  shilparamam: "Crafts Village",
};

const workbook = hyderabadWorkbook as {
  places: Array<{
    id: string;
    name: string;
    category: string;
    neighborhood: string;
    cluster: string;
    description: string;
    openingHours: string;
    closedDay: string;
    recommendedDuration: string;
    bestTimeOfDay: string;
    tags: string[];
    verificationStatus: string;
  }>;
};

const places: PlaceInsert[] = [
  { id: "india", type: "country", parentId: null, name: "India", slug: "india", lat: null, lng: null, timezone: null, anchorName: null },
  { id: "telangana", type: "state", parentId: "india", name: "Telangana", slug: "telangana", lat: null, lng: null, timezone: "Asia/Kolkata", anchorName: null },
  { id: "hyderabad", type: "city", parentId: "telangana", name: "Hyderabad", slug: "hyderabad", lat: null, lng: null, timezone: "Asia/Kolkata", anchorName: "Charminar" },
  { id: "karnataka", type: "state", parentId: "india", name: "Karnataka", slug: "karnataka", lat: null, lng: null, timezone: "Asia/Kolkata", anchorName: null },
  { id: "madhya-pradesh", type: "state", parentId: "india", name: "Madhya Pradesh", slug: "madhya-pradesh", lat: null, lng: null, timezone: "Asia/Kolkata", anchorName: null },
  { id: "uttarakhand", type: "state", parentId: "india", name: "Uttarakhand", slug: "uttarakhand", lat: null, lng: null, timezone: "Asia/Kolkata", anchorName: null },
  { id: "hampi", type: "village", parentId: "karnataka", name: "Hampi", slug: "hampi", lat: null, lng: null, timezone: "Asia/Kolkata", anchorName: null },
  { id: "khajuraho", type: "village", parentId: "madhya-pradesh", name: "Khajuraho", slug: "khajuraho", lat: null, lng: null, timezone: "Asia/Kolkata", anchorName: null },
  { id: "palampet", type: "village", parentId: "telangana", name: "Palampet", slug: "palampet", lat: null, lng: null, timezone: "Asia/Kolkata", anchorName: null },
  { id: "kedarnath", type: "village", parentId: "uttarakhand", name: "Kedarnath", slug: "kedarnath", lat: null, lng: null, timezone: "Asia/Kolkata", anchorName: null },
  // International seed: nothing in code or UI is India-specific.
  { id: "japan", type: "country", parentId: null, name: "Japan", slug: "japan", lat: null, lng: null, timezone: null, anchorName: null },
  { id: "kyoto-prefecture", type: "state", parentId: "japan", name: "Kyoto Prefecture", slug: "kyoto-prefecture", lat: null, lng: null, timezone: "Asia/Tokyo", anchorName: null },
  { id: "kyoto", type: "city", parentId: "kyoto-prefecture", name: "Kyoto", slug: "kyoto", lat: null, lng: null, timezone: "Asia/Tokyo", anchorName: null },
  { id: "morocco", type: "country", parentId: null, name: "Morocco", slug: "morocco", lat: null, lng: null, timezone: null, anchorName: null },
  { id: "marrakech-safi", type: "state", parentId: "morocco", name: "Marrakech-Safi", slug: "marrakech-safi", lat: null, lng: null, timezone: "Africa/Casablanca", anchorName: null },
  { id: "marrakech", type: "city", parentId: "marrakech-safi", name: "Marrakech", slug: "marrakech", lat: null, lng: null, timezone: "Africa/Casablanca", anchorName: null },
  { id: "peru", type: "country", parentId: null, name: "Peru", slug: "peru", lat: null, lng: null, timezone: null, anchorName: null },
  { id: "cusco-region", type: "state", parentId: "peru", name: "Cusco Region", slug: "cusco-region", lat: null, lng: null, timezone: "America/Lima", anchorName: null },
  { id: "cusco", type: "city", parentId: "cusco-region", name: "Cusco", slug: "cusco", lat: null, lng: null, timezone: "America/Lima", anchorName: null },
];

function spot(row: {
  id: string;
  name: string;
  category: string;
  description: string;
  openingHours: string;
  closedDay: string;
  recommendedDuration: string;
}, placeId: string, hooks: Record<string, string>): SpotInsert {
  const slug = slugify(row.name);
  const duration = parseDuration(row.recommendedDuration);
  return {
    id: `spot-${slug}`,
    placeId,
    slug,
    name: row.name,
    category: referenceCategories[slug] ?? mapCategory(row.category, "Heritage"),
    hook: hooks[slug] ?? null,
    description: row.description,
    lat: null,
    lng: null,
    durationMin: duration.min,
    durationMax: duration.max,
    hoursJson: {
      timezone: "Asia/Kolkata",
      weekly: weeklyHours[slug],
      note: "Parsed from unverified source text: " + row.openingHours + ". Verify hours before traveling.",
    },
    closedDays: parseClosedDays(row.closedDay),
    seasons: [],
    avoidNote: null,
    ratingAvg: null,
    ratingCount: 0,
    status: "active",
  };
}

const workbookHyderabadSpots = workbook.places.map((row) => spot(row, "hyderabad", referenceHooks));

// International spots — all sample data, all unverified.
const internationalSpots: SpotInsert[] = [
  {
    id: "spot-kinkaku-ji",
    placeId: "kyoto",
    slug: "kinkaku-ji",
    name: "Kinkaku-ji (Golden Pavilion)",
    category: "Temple",
    hook: "Zen temple whose top two floors are completely covered in gold leaf, reflected in the mirror pond.",
    description: "Rokuon-ji's shariden is one of Kyoto's most iconic sights, set in a strolling garden across the mirror pond.",
    lat: null,
    lng: null,
    durationMin: 60,
    durationMax: 90,
    hoursJson: { timezone: "Asia/Tokyo", note: "Unverified — confirm before visiting." },
    closedDays: null,
    seasons: [],
    avoidNote: null,
    ratingAvg: null,
    ratingCount: 0,
    status: "active",
  },
  {
    id: "spot-fushimi-inari",
    placeId: "kyoto",
    slug: "fushimi-inari",
    name: "Fushimi Inari Taisha",
    category: "Temple",
    hook: "Thousands of vermilion torii gates trail up Mount Inari behind the shrine buildings.",
    description: "Famous for its endless torii gate paths donated by businesses; quietest early in the morning.",
    lat: null,
    lng: null,
    durationMin: 90,
    durationMax: 150,
    hoursJson: { timezone: "Asia/Tokyo", note: "Unverified — confirm before visiting." },
    closedDays: null,
    seasons: [],
    avoidNote: null,
    ratingAvg: null,
    ratingCount: 0,
    status: "active",
  },
  {
    id: "spot-jemaa-el-fnaa",
    placeId: "marrakech",
    slug: "jemaa-el-fnaa",
    name: "Jemaa el-Fnaa",
    category: "Historical Site",
    hook: "Marrakech's beating heart: storytellers, musicians, and food stalls in the main square.",
    description: "Unesco-listed square in the medina, lively from late afternoon into the night.",
    lat: null,
    lng: null,
    durationMin: 60,
    durationMax: 120,
    hoursJson: { timezone: "Africa/Casablanca", note: "Unverified — confirm before visiting." },
    closedDays: null,
    seasons: [],
    avoidNote: null,
    ratingAvg: null,
    ratingCount: 0,
    status: "active",
  },
  {
    id: "spot-bahia-palace",
    placeId: "marrakech",
    slug: "bahia-palace",
    name: "Bahia Palace",
    category: "Palace/Museum",
    hook: "19th-century palace with painted ceilings, marble courtyards, and zellige tilework.",
    description: "Built for a grand vizier; rooms and gardens showcase Moroccan-Andalusian architecture.",
    lat: null,
    lng: null,
    durationMin: 60,
    durationMax: 90,
    hoursJson: { timezone: "Africa/Casablanca", note: "Unverified — confirm before visiting." },
    closedDays: null,
    seasons: [],
    avoidNote: null,
    ratingAvg: null,
    ratingCount: 0,
    status: "active",
  },
  {
    id: "spot-machu-picchu",
    placeId: "cusco",
    slug: "machu-picchu",
    name: "Machu Picchu",
    category: "Historical Site",
    hook: "15th-century Incan citadel on a mountain ridge above the Sacred Valley.",
    description: "Unesco world heritage site accessed from Cusco or Ollantaytambo; entry is timed and must be reserved ahead.",
    lat: null,
    lng: null,
    durationMin: 240,
    durationMax: 360,
    hoursJson: { timezone: "America/Lima", note: "Unverified — confirm before visiting." },
    closedDays: null,
    seasons: [],
    avoidNote: null,
    ratingAvg: null,
    ratingCount: 0,
    status: "active",
  },
];

export const spots: SpotInsert[] = [...workbookHyderabadSpots, ...internationalSpots];

// Illustrative sample prices. None are verified — the UI shows "Confirm current price" for them.
export const costs: CostInsert[] = [
  { id: "cost-charminar-indian-adult", spotId: "spot-charminar", visitorType: "indian_adult", label: "Entry ticket", amountMin: "25", amountMax: "25", currency: "INR", taxesExtra: false, note: "Illustrative sample price — unverified. Confirm before visiting." },
  { id: "cost-charminar-international-adult", spotId: "spot-charminar", visitorType: "international_adult", label: "Entry ticket", amountMin: "300", amountMax: "300", currency: "INR", taxesExtra: false, note: "Illustrative sample price — unverified. Confirm before visiting." },
  { id: "cost-golconda-indian-adult", spotId: "spot-golconda-fort", visitorType: "indian_adult", label: "Entry ticket", amountMin: "25", amountMax: "25", currency: "INR", taxesExtra: false, note: "Illustrative sample price — unverified. Confirm before visiting." },
  { id: "cost-golconda-international-adult", spotId: "spot-golconda-fort", visitorType: "international_adult", label: "Entry ticket", amountMin: "300", amountMax: "300", currency: "INR", taxesExtra: false, note: "Illustrative sample price — unverified. Confirm before visiting." },
  { id: "cost-zoo-indian-adult", spotId: "spot-nehru-zoological-park", visitorType: "indian_adult", label: "Entry ticket", amountMin: "40", amountMax: "40", currency: "INR", taxesExtra: false, note: "Illustrative sample price — unverified. Confirm before visiting." },
  { id: "cost-zoo-international-adult", spotId: "spot-nehru-zoological-park", visitorType: "international_adult", label: "Entry ticket", amountMin: "500", amountMax: "500", currency: "INR", taxesExtra: false, note: "Illustrative sample price — unverified. Confirm before visiting." },
];

// A few seed verifications to demonstrate the verification UI: Charminar verified 30 days
// ago (fresh/green), Golconda Fort verified 120 days ago (stale/amber). Everything else has
// no verification row → unverified → "Confirm current price".
export const verifications: VerificationInsert[] = [
  {
    id: "ver-charminar",
    entityType: "spot",
    entityId: "spot-charminar",
    verifiedAt: new Date("2026-11-17T10:00:00Z"),
    sourceUrl: "https://example.gov.in/charminar-hours",
    verifiedBy: "admin@example.com",
    status: "verified",
  },
  {
    id: "ver-golconda",
    entityType: "spot",
    entityId: "spot-golconda-fort",
    verifiedAt: new Date("2026-08-19T10:00:00Z"),
    sourceUrl: "https://example.gov.in/golconda-hours",
    verifiedBy: "admin@example.com",
    status: "verified",
  },
];

export const translations: TranslationInsert[] = [
  { entityType: "spot", entityId: "spot-charminar", locale: "hi", field: "name", value: "चारमीनार" },
  { entityType: "spot", entityId: "spot-charminar", locale: "hi", field: "description", value: "1591 में बना हैदराबाद का केंद्र — चार मीनारें शहर की पहचान।" },
  { entityType: "spot", entityId: "spot-golconda-fort", locale: "hi", field: "name", value: "गोलकुंडा किला" },
  { entityType: "place", entityId: "hyderabad", locale: "hi", field: "name", value: "हैदराबाद" },
];

export { places };
