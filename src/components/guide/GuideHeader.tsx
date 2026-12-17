"use client";

import Link from "next/link";
import { useTranslate } from "@/lib/use-translate";

type GuideHeaderProps = {
  city: string;
  brand: string;
};

export function GuideHeader({ city, brand }: GuideHeaderProps) {
  const t = useTranslate();

  return (
    <header className="guide-header" aria-label="City guide header">
      <div className="guide-header-inner">
        <Link href="/" className="brand-mark-link" aria-label={`${brand} home`}>
          <span className="brand-mark" aria-hidden="true">W</span>
        </Link>
        <div className="guide-header-city">
          <span className="guide-header-sublabel">{t("header.sublabel")}</span>
          <h1 className="guide-header-title">{city}</h1>
        </div>
        <button className="guide-header-search" aria-label={t("header.searchAria", { city })}>
          <span aria-hidden="true">⌕</span>
          <span className="sr-only">{t("header.search")}</span>
        </button>
      </div>
    </header>
  );
}
