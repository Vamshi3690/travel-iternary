import { z } from "zod";

const weeklyHourSchema = z.object({
  day: z.string(), // "Monday" ... "Sunday"
  open: z.string(), // "09:00"
  close: z.string(), // "17:30"
});

export type WeeklyHour = z.infer<typeof weeklyHourSchema>;

const hoursJsonSchema = z.object({
  timezone: z.string().optional(),
  weekly: z.array(weeklyHourSchema).optional(),
  exceptions: z.array(z.any()).optional(),
});

export type HoursJson = z.infer<typeof hoursJsonSchema>;

type StatusResult = {
  status: "open" | "closed" | "unknown";
  message: string;
  closesAt?: string;
  opensAt?: string;
};

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Compute a place's open/closed status from structured hours and weekly closed days,
 * evaluated in the place's local time zone. Handles multiple time ranges per day
 * (e.g. Birla Mandir 7:00–12:00 and 14:00–21:00). */
export function computeStatus(
  hoursJson: unknown,
  closedDays: string[] | null,
  now: Date = new Date(),
): StatusResult {
  let tz = "UTC";
  let weekly: WeeklyHour[] = [];
  const parsed = hoursJsonSchema.safeParse(hoursJson);
  if (parsed.success) {
    tz = parsed.data.timezone ?? "UTC";
    weekly = parsed.data.weekly ?? [];
  }

  const closedToday = closedDays?.length ? closedDays.includes(DAY_NAME(now)) : false;
  if (closedToday) {
    return { status: "closed", message: `Closed today · ${DAY_NAME(now)}` };
  }

  const todayHours = weekly.filter((h) => h.day === DAY_NAME(now));
  if (todayHours.length === 0) {
    return { status: "unknown", message: "Hours not listed" };
  }

  try {
    const nowMs = now.getTime();
    const ranges = todayHours.map((h) => timeRangeMs(h, tz, now));
    const openNow = ranges.find((r) => nowMs >= r.openMs && nowMs < r.closeMs);
    if (openNow) {
      const nextClose = ranges
        .filter((r) => r.closeMs > nowMs)
        .sort((a, b) => a.closeMs - b.closeMs)[0];
      const closeStr = nextClose ? formatTime(nextClose.closeMs, tz) : "";
      return {
        status: "open",
        message: closeStr ? `Open now · closes ${closeStr}` : "Open now",
        closesAt: closeStr,
      };
    }
    // Not open now: find the next opening
    const upcoming = ranges.filter((r) => r.openMs > nowMs).sort((a, b) => a.openMs - b.openMs);
    if (upcoming.length > 0) {
      const openStr = formatTime(upcoming[0].openMs, tz);
      return { status: "closed", message: `Opens ${openStr}`, opensAt: openStr };
    }
    // All ranges are in the past → closed for the day
    const lastClose = ranges[ranges.length - 1];
    const closeStr = formatTime(lastClose.closeMs, tz);
    return { status: "closed", message: `Closed today · ${closeStr}` };
  } catch {
    return { status: "unknown", message: "Hours not listed" };
  }
}

function DAY_NAME(date: Date): string {
  return DAYS[date.getDay()];
}

function timeRangeMs(hour: WeeklyHour, tz: string, ref: Date): { openMs: number; closeMs: number } {
  const [openH, openM] = hour.open.split(":").map(Number);
  const [closeH, closeM] = hour.close.split(":").map(Number);
  const open = new Date(ref.toLocaleString("en-US", { timeZone: tz }));
  open.setHours(openH, openM, 0, 0);
  const close = new Date(ref.toLocaleString("en-US", { timeZone: tz }));
  close.setHours(closeH, closeM, 0, 0);
  return { openMs: open.getTime(), closeMs: close.getTime() };
}

function formatTime(ms: number, tz: string): string {
  return new Intl.DateTimeFormat("en", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: tz,
  }).format(new Date(ms));
}

/** Format a verification date: "Verified 25 Sep 2026", green when ≤90 days old,
 * amber afterwards. Returns null when there is no verification date. */
export function formatVerification(
  verifiedAt: string | Date | null | undefined,
): { label: string; status: "fresh" | "stale" | "unverified"; sourceUrl?: string } | null {
  if (!verifiedAt) return null;
  const date = new Date(verifiedAt);
  if (isNaN(date.getTime())) return null;
  const now = new Date();
  const daysOld = (now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24);
  const label = `Verified ${formatVerificationDate(date)}`;
  return {
    label,
    status: daysOld <= 90 ? "fresh" : "stale",
  };
}

function formatVerificationDate(date: Date): string {
  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

/** Format distance: "You're here" under 100 m, otherwise "X km from <origin>". */
export function formatDistance(
  km: number | null,
  options?: { origin?: string; fromLocation?: boolean },
): string {
  if (km == null) return "Distance not listed";
  if (km < 0.1) return "You're here";
  const origin = options?.fromLocation ? "your location" : options?.origin ?? "the anchor";
  const kmStr = km < 1 ? "<1" : km.toFixed(1);
  return `${kmStr} km from ${origin}`;
}
