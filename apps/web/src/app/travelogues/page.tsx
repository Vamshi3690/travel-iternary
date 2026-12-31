import Link from "next/link";
import { getDb } from "@/server/db";
import { listPublicTravelogues } from "@/server/db/repositories/travelogue-repository";
import { TRIP_PHASE_LABELS } from "@/lib/travel-diary";

export const dynamic = "force-dynamic";

export default async function TraveloguesPage() {
  const db = await getDb();
  const stories = await listPublicTravelogues(db, 30);

  return (
    <main className="travelogues-page">
      <header className="travelogues-hero">
        <p className="eyebrow"><span />COMMUNITY TRAVELOGUES</p>
        <h1>Real trips, <em>shared by travelers.</em></h1>
        <p className="intro">
          Explore optional Public Travelogues published from travelers&apos; private vaults.
          Verified stories link directly to completed itineraries, places, food spots, and stays
          so you can clone routes you trust.
        </p>
        <div className="profile-inline">
          <Link href="/profile" className="profile-primary travelogue-cta-link">
            Write in your Travel Diary →
          </Link>
        </div>
      </header>

      {stories.length ? (
        <section className="travelogue-grid" aria-label="Published travelogues">
          {stories.map((story) => (
            <Link key={story.id} href={`/travelogues/${story.slug}`} className="travelogue-card">
              <div className="diary-meta">
                <span className={`phase-badge phase-${story.phase}`}>{TRIP_PHASE_LABELS[story.phase]}</span>
                {story.verifiedTrip && <span className="verified-badge">✓ Verified trip</span>}
                <span className="clone-count-badge">{story.cloneCount} clones</span>
              </div>
              <h2>{story.title}</h2>
              <p className="travelogue-excerpt">
                {story.body.slice(0, 150)}{story.body.length > 150 ? "…" : ""}
              </p>
              <div className="travelogue-card-foot">
                <span>{story.authorName} · {story.city}</span>
                <span>
                  {story.tags.length} tagged · {story.tripSnapshot?.stops.length ?? 0} stops
                </span>
              </div>
            </Link>
          ))}
        </section>
      ) : (
        <section className="empty-state travelogues-empty">
          <h3>No public travelogues yet</h3>
          <p>
            Private diary entries always stay locked in your vault. Publish your first optional
            Public Travelogue from your Profile to inspire other travelers and let them clone your route.
          </p>
          <Link href="/profile" className="profile-primary travelogue-cta-link">
            Open Travel Diary
          </Link>
        </section>
      )}
    </main>
  );
}
