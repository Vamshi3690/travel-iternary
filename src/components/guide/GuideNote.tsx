"use client";

import { useTranslate } from "@/lib/use-translate";

export function GuideNote() {
  const t = useTranslate();

  return (
    <aside className="guide-note" aria-labelledby="guide-note-title">
      <span className="note-icon" aria-hidden="true">✳</span>
      <div>
        <p className="eyebrow" id="guide-note-title">
          {t("guideNote.title")}
        </p>
        <p>{t("guideNote.body")}</p>
      </div>
    </aside>
  );
}
