"use client";

import { useTranslate } from "@/lib/use-translate";

type HeroSectionProps = {
  city: string;
};

export function HeroSection({ city }: HeroSectionProps) {
  const t = useTranslate();

  return (
    <section className="hero-section" aria-labelledby="hero-title">
      <p className="eyebrow">
        <span className="red-line" aria-hidden="true"></span>
        {t("hero.eyebrow")}
      </p>
      <h1 id="hero-title" className="hero-title">
        {t("hero.titlePrefix")} <em className="accent">{city}</em>{t("hero.titleSuffix")}
      </h1>
      <p className="hero-subtitle">{t("hero.subtitle")}</p>
    </section>
  );
}
