"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import { useState } from "react";
import type { TrendingTemplate } from "@/server/db/repositories/discovery-repository";

export function TrendingTemplatesCarousel({ templates }: { templates: TrendingTemplate[] }) {
  const router = useRouter();
  const [cloningId, setCloningId] = useState<string | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>(() =>
    Object.fromEntries(templates.map((t) => [t.id, t.cloneCount])),
  );

  async function cloneTemplate(template: TrendingTemplate) {
    setCloningId(template.id);
    try {
      let snapshot = template.tripSnapshot;
      if (template.slug) {
        const res = await fetch(`/api/travelogues/${encodeURIComponent(template.slug)}/clone`, {
          method: "POST",
        });
        if (res.ok) {
          const data = await res.json();
          if (data.tripSnapshot) snapshot = data.tripSnapshot;
          if (typeof data.cloneCount === "number") {
            setCounts((prev) => ({ ...prev, [template.id]: data.cloneCount }));
          }
        }
      }
      const encoded = encodeURIComponent(btoa(encodeURIComponent(JSON.stringify(snapshot))));
      router.push(`/profile?template=${encoded}#profile` as Route);
    } finally {
      setCloningId(null);
    }
  }

  return (
    <section className="discovery-band" aria-labelledby="templates-heading">
      <div className="discovery-band-head">
        <div>
          <p className="eyebrow">COMMUNITY ROUTES</p>
          <h2 id="templates-heading">Trending itineraries</h2>
          <p className="band-subtitle">Clone a proven route straight into your Trip Vault and make it yours.</p>
        </div>
        <Link href={"/travelogues" as Route} className="text-link">
          All travelogues →
        </Link>
      </div>

      <div className="templates-carousel" role="list">
        {templates.map((template) => (
          <article key={template.id} role="listitem" className="template-card">
            <div className="template-card-top">
              <span className="mono-metric template-city-pill">{template.city}</span>
              {template.verifiedTrip && <span className="verified-badge">✓ Verified</span>}
            </div>
            <h3>{template.title}</h3>
            <p className="template-meta mono-metric">
              {template.tripSnapshot.dayCount} days · {template.tripSnapshot.stops.length} stops ·{" "}
              {counts[template.id] ?? template.cloneCount} clones
            </p>
            <p className="template-author">By {template.authorName}</p>
            <div className="template-card-actions">
              <button
                type="button"
                className="template-clone-btn"
                disabled={cloningId === template.id}
                onClick={() => void cloneTemplate(template)}
              >
                {cloningId === template.id ? "Cloning…" : "Clone & Customize"}
              </button>
              {template.slug && (
                <Link href={`/travelogues/${template.slug}` as Route} className="template-read-link">
                  Read story
                </Link>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
