"use client";

import { useTranslate } from "@/lib/use-translate";
import { NativeSelect } from "@/components/ui/native-select";

export function SortDropdown({ sort, onChange }: { sort: string; onChange: (value: string) => void }) {
  const t = useTranslate();

  const SORT_OPTIONS = [
    { value: "curated", label: t("shortlist.sort.curated") },
    { value: "nearest", label: "Nearest" },
    { value: "toprated", label: "Top rated" },
  ];

  return (
    <div className="sort-dropdown">
      <label className="sort-label" htmlFor="sort-select">
        {t("shortlist.sort.label")}
      </label>
      <NativeSelect
        id="sort-select"
        value={sort}
        onChange={(event) => onChange(event.target.value)}
        aria-label={t("shortlist.sort.label")}
      >
        {SORT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}
