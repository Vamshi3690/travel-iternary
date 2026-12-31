"use client";

import en from "@/messages/en.json";

/** Client-side translate helper: imports messages directly (no server function passing needed). */
export function useTranslate(): (key: string, opts?: Record<string, string | number>) => string {
  return (key: string, opts?: Record<string, string | number>): string => {
    const parts = key.split(".");
    let value: unknown = en;
    for (const part of parts) {
      value = (value as Record<string, unknown>)?.[part];
    }
    if (typeof value !== "string") return key;
    let result = value;
    if (opts) {
      for (const [k, v] of Object.entries(opts)) {
        result = result.replace(`{{${k}}}`, String(v));
      }
    }
    return result;
  };
}
