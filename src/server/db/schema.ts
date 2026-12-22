import {
  boolean,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

/** Places form the world hierarchy: country > state > city > village > neighbourhood. */
export const places = pgTable("places", {
  id: text("id").primaryKey(),
  type: text("type").notNull().default("city"), // country | state | city | village | neighbourhood
  parentId: text("parent_id"),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  lat: real("lat"),
  lng: real("lng"),
  timezone: text("timezone"),
  anchorName: text("anchor_name"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const placesRelations = relations(places, ({ one, many }) => ({
  parent: one(places, { fields: [places.parentId], references: [places.id] }),
  children: many(places),
  spots: many(spots),
}));

/** Spots (things to do) belong to a place. */
export const spots = pgTable("spots", {
  id: text("id").primaryKey(),
  placeId: text("place_id")
    .notNull()
    .references(() => places.id),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  hook: text("hook"),
  description: text("description").notNull(),
  lat: real("lat"),
  lng: real("lng"),
  durationMin: integer("duration_min"), // minutes
  durationMax: integer("duration_max"), // minutes
  hoursJson: jsonb("hours_json"), // { timezone, weekly: [{ day, open, close }], exceptions: [...] }
  closedDays: jsonb("closed_days").$type<string[]>(),
  seasons: jsonb("seasons").$type<string[]>(),
  avoidNote: text("avoid_note"), // seasonal "maybe skip" warning
  ratingAvg: real("rating_avg"),
  ratingCount: integer("rating_count").default(0).notNull(),
  status: text("status").default("active").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const spotsRelations = relations(spots, ({ one, many }) => ({
  place: one(places, { fields: [spots.placeId], references: [places.id] }),
  costs: many(costs),
  verifications: many(verifications),
  reviews: many(reviews),
  photos: many(photos),
  summaries: many(summaries),
}));

export const costs = pgTable("costs", {
  id: text("id").primaryKey(),
  spotId: text("spot_id")
    .notNull()
    .references(() => spots.id),
  visitorType: text("visitor_type", {
    enum: [
      "indian_adult",
      "indian_child",
      "international_adult",
      "international_child",
      "any",
    ],
  }).notNull(),
  label: text("label").notNull(),
  amountMin: numeric("amount_min", { precision: 10, scale: 2 }),
  amountMax: numeric("amount_max", { precision: 10, scale: 2 }),
  currency: text("currency").notNull().default("INR"),
  taxesExtra: boolean("taxes_extra").default(false).notNull(),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const costsRelations = relations(costs, ({ one }) => ({
  spot: one(spots, { fields: [costs.spotId], references: [spots.id] }),
}));

export const verifications = pgTable("verifications", {
  id: text("id").primaryKey(),
  entityType: text("entity_type", {
    enum: ["place", "spot", "cost", "hours", "restaurant", "stay", "offer"],
  }).notNull(),
  entityId: text("entity_id").notNull(),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  sourceUrl: text("source_url"),
  verifiedBy: text("verified_by"),
  status: text("status", {
    enum: ["unverified", "verified", "stale", "disputed"],
  })
    .notNull()
    .default("unverified"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const verificationsRelations = relations(verifications, ({ one }) => ({
  spot: one(spots, {
    fields: [verifications.entityId],
    references: [spots.id],
  }),
}));

export const translations = pgTable(
  "translations",
  {
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    locale: text("locale").notNull(),
    field: text("field").notNull(),
    value: text("value").notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.entityType, t.entityId, t.locale, t.field] }),
  }),
);

export const users = pgTable("users", {
  id: text("id").primaryKey(), // Clerk user ID (user_...)
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash"), // Nullable for Clerk-managed accounts
  firstName: text("first_name"),
  lastName: text("last_name"),
  username: text("username"),
  homeCity: text("home_city"),
  imageUrl: text("image_url"),
  role: text("role", {
    enum: ["traveler", "creator", "business_owner", "moderator", "admin"],
  })
    .notNull()
    .default("traveler"),
  plan: text("plan", {
    enum: ["free", "pro"],
  })
    .notNull()
    .default("free"),
  stripeCustomerId: text("stripe_customer_id").unique(),
  stripeSubscriptionId: text("stripe_subscription_id").unique(),
  preferencesJson: jsonb("preferences_json").$type<Record<string, unknown>>(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const reviews = pgTable("reviews", {
  id: text("id").primaryKey(),
  spotId: text("spot_id")
    .notNull()
    .references(() => spots.id),
  userId: text("user_id").references(() => users.id),
  authorName: text("author_name").notNull(),
  rating: integer("rating").notNull(),
  body: text("body").notNull(),
  isTravelCreator: boolean("is_travel_creator").default(false).notNull(),
  creatorHandle: text("creator_handle"),
  creatorVerified: boolean("creator_verified").default(false).notNull(),
  isSample: boolean("is_sample").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const reviewsRelations = relations(reviews, ({ one }) => ({
  spot: one(spots, { fields: [reviews.spotId], references: [spots.id] }),
  user: one(users, { fields: [reviews.userId], references: [users.id] }),
}));

export const photos = pgTable("photos", {
  id: text("id").primaryKey(),
  spotId: text("spot_id").references(() => spots.id),
  uploaderId: text("uploader_id").references(() => users.id),
  url: text("url").notNull(),
  storageKey: text("storage_key"),
  credit: text("credit"),
  license: text("license"),
  isCreator: boolean("is_creator").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const summaries = pgTable("summaries", {
  id: text("id").primaryKey(),
  spotId: text("spot_id")
    .notNull()
    .references(() => spots.id),
  content: text("content").notNull(),
  sourceReviewIds: jsonb("source_review_ids").$type<string[]>().notNull(),
  provider: text("provider", { enum: ["local", "ollama"] }).notNull(),
  reviewCount: integer("review_count").notNull(),
  disagreement: boolean("disagreement").default(false).notNull(),
  generatedAt: timestamp("generated_at", { withTimezone: true }).defaultNow().notNull(),
  reported: boolean("reported").default(false).notNull(),
});

export const summariesRelations = relations(summaries, ({ one }) => ({
  spot: one(spots, { fields: [summaries.spotId], references: [spots.id] }),
}));

export const restaurants = pgTable("restaurants", {
  id: text("id").primaryKey(),
  spotId: text("spot_id").references(() => spots.id),
  name: text("name").notNull(),
  cuisine: text("cuisine").notNull(),
  dietTags: jsonb("diet_tags").$type<string[]>(),
  priceTier: integer("price_tier"), // 1 = cheap ... 3 = expensive
  ratingAvg: real("rating_avg"),
  address: text("address"),
  lat: real("lat"),
  lng: real("lng"),
  isSample: boolean("is_sample").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const menuItems = pgTable("menu_items", {
  id: text("id").primaryKey(),
  restaurantId: text("restaurant_id")
    .notNull()
    .references(() => restaurants.id),
  name: text("name").notNull(),
  nameOriginal: text("name_original"),
  language: text("language").notNull().default("en"),
  diet: text("diet", { enum: ["veg", "non-veg", "egg", "vegan"] }).notNull(),
  spiceLevel: integer("spice_level").default(0).notNull(), // 0-3
  allergens: jsonb("allergens").$type<string[]>(),
  price: numeric("price", { precision: 10, scale: 2 }),
  currency: text("currency").notNull().default("INR"),
  isSample: boolean("is_sample").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const stays = pgTable("stays", {
  id: text("id").primaryKey(),
  spotId: text("spot_id").references(() => spots.id),
  name: text("name").notNull(),
  type: text("type", { enum: ["hostel", "hotel", "heritage"] }).notNull(),
  pricePerNight: numeric("price_per_night", { precision: 10, scale: 2 }),
  currency: text("currency").notNull().default("INR"),
  ratingAvg: real("rating_avg"),
  address: text("address"),
  lat: real("lat"),
  lng: real("lng"),
  tags: jsonb("tags").$type<string[]>(),
  isSample: boolean("is_sample").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const offers = pgTable("offers", {
  id: text("id").primaryKey(),
  entityType: text("entity_type", {
    enum: ["spot", "restaurant", "stay", "event"],
  }).notNull(),
  entityId: text("entity_id").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  season: text("season").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  sponsored: boolean("sponsored").default(false).notNull(),
  sponsorLabel: text("sponsor_label"),
  isSample: boolean("is_sample").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const reminders = pgTable("reminders", {
  id: text("id").primaryKey(),
  userId: text("user_id").references(() => users.id),
  spotId: text("spot_id").references(() => spots.id),
  remindAt: timestamp("remind_at", { withTimezone: true }).notNull(),
  channel: text("channel").default("in_app").notNull(),
  status: text("status", {
    enum: ["pending", "sent", "overdue", "dismissed"],
  })
    .notNull()
    .default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const saved = pgTable("saved", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  spotId: text("spot_id")
    .notNull()
    .references(() => spots.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const trips = pgTable("trips", {
  id: text("id").primaryKey(),
  userId: text("user_id").references(() => users.id),
  title: text("title").notNull(),
  shareToken: text("share_token").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const tripItems = pgTable("trip_items", {
  id: text("id").primaryKey(),
  tripId: text("trip_id")
    .notNull()
    .references(() => trips.id),
  spotId: text("spot_id").notNull().references(() => spots.id),
  day: integer("day").notNull(),
  orderIndex: integer("order_index").notNull(),
});

export const reports = pgTable("reports", {
  id: text("id").primaryKey(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id").notNull(),
  reporterId: text("reporter_id").references(() => users.id),
  reason: text("reason").notNull(),
  description: text("description"),
  status: text("status", {
    enum: ["open", "resolved", "dismissed"],
  })
    .notNull()
    .default("open"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const auditLog = pgTable("audit_log", {
  id: text("id").primaryKey(),
  actorId: text("actor_id").references(() => users.id),
  action: text("action").notNull(),
  entityType: text("entity_type"),
  entityId: text("entity_id"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const diaryEntries = pgTable("diary_entries", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  title: text("title").notNull().default(""),
  body: text("body").notNull().default(""),
  city: text("city").notNull().default(""),
  entryDate: text("entry_date").notNull(),
  mood: text("mood").notNull().default(""),
  tripId: text("trip_id"),
  tagsJson: jsonb("tags_json").$type<Array<{ id: string; label: string; type: string }>>().default([]).notNull(),
  photosJson: jsonb("photos_json").$type<string[]>().default([]).notNull(),
  isPublic: boolean("is_public").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
