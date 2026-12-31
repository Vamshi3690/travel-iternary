"use client";

import { useTranslate } from "@/lib/use-translate";
import { Button } from "@/components/ui/button";

type PriceToggleProps = {
  visitorType: "indian" | "international";
  onChange: (value: "indian" | "international") => void;
};

export function PriceToggle({ visitorType, onChange }: PriceToggleProps) {
  const t = useTranslate();

  return (
    <div className="price-toggle" role="group" aria-label={t("shortlist.priceToggle.aria")}>
      <Button
        variant={visitorType === "indian" ? "default" : "outline"}
        className="price-toggle-option"
        aria-pressed={visitorType === "indian"}
        onClick={() => onChange("indian")}
      >
        {t("shortlist.priceToggle.domestic")}
      </Button>
      <Button
        variant={visitorType === "international" ? "default" : "outline"}
        className="price-toggle-option"
        aria-pressed={visitorType === "international"}
        onClick={() => onChange("international")}
      >
        {t("shortlist.priceToggle.international")}
      </Button>
    </div>
  );
}
