"use client";

import { useState } from "react";
import { useTranslate } from "@/lib/use-translate";
import { PriceToggle } from "@/components/guide/PriceToggle";
import { CategoryChips } from "@/components/guide/CategoryChips";
import { SortDropdown } from "@/components/guide/SortDropdown";
import { SearchField } from "@/components/guide/SearchField";

export function GuideFilters() {
  const t = useTranslate();
  const [visitorType, setVisitorType] = useState<"indian" | "international">("indian");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState("curated");

  return (
    <section className="filters-section" aria-labelledby="filters-heading">
      <h2 className="filters-heading" id="filters-heading">
        {t("shortlist.heading")}
      </h2>

      <div className="filters-controls">
        <PriceToggle visitorType={visitorType} onChange={setVisitorType} />
        <SearchField query={query} onChange={setQuery} />
        <SortDropdown sort={sort} onChange={setSort} />
      </div>

      <div className="filters-chips">
        <CategoryChips selected={category} onChange={setCategory} />
      </div>
    </section>
  );
}
