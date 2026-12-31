export const locales = ["en", "hi", "zh", "ko", "ja", "es", "fr"] as const;
export const defaultLocale = "en" as const;

export type Locale = (typeof locales)[number];

export function isLocale(value: string): value is Locale {
  return locales.includes(value as Locale);
}

/** Simple translation function type used by both server and client components. */
export type Translate = (key: string, opts?: Record<string, string | number>) => string;
