"use client";

import { useTranslate } from "@/lib/use-translate";
import { Input } from "@/components/ui/input";

export function SearchField({ query, onChange }: { query: string; onChange: (value: string) => void }) {
  const t = useTranslate();

  return (
    <div className="search-field">
      <label className="sr-only" htmlFor="guide-search">{t("shortlist.search.label")}</label>
      <Input
        id="guide-search"
        name="q"
        type="search"
        value={query}
        onChange={(event) => onChange(event.target.value)}
        placeholder={t("shortlist.search.placeholder")}
        aria-label={t("shortlist.search.label")}
        autoComplete="off"
      />
    </div>
  );
}
