import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { getDb } from "@/server/db";
import { getPublicTravelogueBySlug } from "@/server/db/repositories/travelogue-repository";
import { TRIP_PHASE_LABELS } from "@/lib/travel-diary";
import { TravelogueCloneButton } from "@/components/travelogue-clone-button";

export const dynamic = "force-dynamic";

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((part, index) =>
    part.startsWith("**") && part.endsWith("**") ? <strong key={index}>{part.slice(2, -2)}</strong> :
    part.startsWith("*") && part.endsWith("*") ? <em key={index}>{part.slice(1, -1)}</em> : part);
}

export default async function TravelogueDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const db = await getDb();
  const story = await getPublicTravelogueBySlug(db, slug);

  if (!story) {
    notFound();
  }

  return (
    <main className="travelogue-story">
      <Link href="/travelogues" className="text-link">← All travelogues</Link>

      <header className="travelogue-story-header">
        <div className="diary-meta">
          <span className={`phase-badge phase-${story.phase}`}>{TRIP_PHASE_LABELS[story.phase]}</span>
          <time dateTime={story.entryDate}>{story.entryDate}</time>
          <span>{story.city}</span>
          {story.mood && <span>{story.mood}</span>}
          {story.verifiedTrip && <span className="verified-badge">✓ Verified trip story</span>}
        </div>
        <h1>{story.title}</h1>
        <p className="travelogue-byline">By <strong>{story.authorName}</strong></p>
      </header>

      {!!story.photos.length && (
        <div className="travelogue-gallery">
          {story.photos.map((photo, index) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={index} src={photo} alt={`${story.title} photo ${index + 1}`} />
          ))}
        </div>
      )}

      {story.tripSnapshot && story.tripSnapshot.stops.length > 0 && (
        <section className="travelogue-route-card" aria-labelledby="route-card-title">
          <div>
            <p className="eyebrow">ATTACHED ITINERARY ROUTE</p>
            <h2 id="route-card-title">{story.tripSnapshot.name}</h2>
            <p>
              {story.tripSnapshot.dayCount} {story.tripSnapshot.dayCount === 1 ? "day" : "days"} ·{" "}
              {story.tripSnapshot.stops.length} stops
              {story.tripSnapshot.stays?.length
                ? ` · ${story.tripSnapshot.stays.length} stays`
                : ""}
            </p>
          </div>
          <TravelogueCloneButton slug={story.slug} initialCloneCount={story.cloneCount} />
        </section>
      )}

      <article className="diary-markdown travelogue-body">
        {story.body.split("\n").map((line, index) =>
          line.startsWith("## ") ? <h3 key={index}>{inline(line.slice(3))}</h3> :
          line.startsWith("# ") ? <h2 key={index}>{inline(line.slice(2))}</h2> :
          line.startsWith("- ") ? <div className="diary-list-line" key={index}>• {inline(line.slice(2))}</div> :
          line ? <p key={index}>{inline(line)}</p> : <br key={index} />)}
      </article>

      {!!story.tags.length && (
        <section className="travelogue-tags-section" aria-label="Tagged places, food spots, and stays">
          <p className="eyebrow">TAGGED PLACES, FOOD SPOTS &amp; STAYS</p>
          <div className="diary-meta">
            {story.tags.map((tag) => (
              <span key={`${tag.type}-${tag.id}`}>{tag.type}: {tag.label}</span>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
