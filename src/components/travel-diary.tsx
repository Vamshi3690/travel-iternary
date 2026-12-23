"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { useUser } from "@clerk/nextjs";
import placesData from "@/data/hyderabad.json";
import foodData from "@/data/hyderabad-food.json";
import { itineraryPlace, type TripSnapshot } from "@/lib/travel-profile";
import {
  deleteDiary,
  listDiary,
  newDiaryEntry,
  preparePhoto,
  readTravelogue,
  saveDiary,
  suggestTripPhase,
  travelogueLink,
  TRIP_PHASE_LABELS,
  type DiaryEntry,
  type DiaryTag,
  type DiaryTripSnapshot,
  type TripPhase,
} from "@/lib/travel-diary";
import {
  deleteDiaryEntry,
  listDiaryEntries,
  upsertDiaryEntry,
} from "@/server/actions/diary.actions";

const moods = ["", "Joyful", "Curious", "Peaceful", "Adventurous", "Nostalgic", "Tired"];
const phases: TripPhase[] = ["before", "during", "after"];

function toTripSnapshot(trip?: TripSnapshot | null): DiaryTripSnapshot | null {
  if (!trip || !trip.stops.length) return null;
  return {
    name: trip.name.slice(0, 80),
    startDate: trip.startDate,
    dayCount: trip.dayCount,
    stops: trip.stops.map((s) => ({ placeId: s.placeId, day: s.day })),
    stays: (trip.stays ?? []).map((s) => ({ id: s.id, name: s.name, area: s.area })),
  };
}

function fromServerRow(row: {
  id: string;
  title: string;
  body: string;
  city: string;
  entryDate: string;
  phase: "before" | "during" | "after";
  mood: string;
  tripId: string | null;
  slug: string | null;
  authorName: string | null;
  tagsJson: Array<{ id: string; label: string; type: string }>;
  photosJson: string[];
  tripSnapshotJson: DiaryTripSnapshot | null;
  isPublic: boolean;
  verifiedTrip: boolean;
  cloneCount: number;
  publishedAt: Date | null;
  updatedAt: Date;
}): DiaryEntry {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    city: row.city,
    date: row.entryDate,
    phase: row.phase,
    mood: row.mood,
    tripId: row.tripId ?? "",
    slug: row.slug,
    authorName: row.authorName,
    tags: row.tagsJson.filter(
      (tag): tag is DiaryTag => tag.type === "place" || tag.type === "food" || tag.type === "stay",
    ),
    photos: row.photosJson,
    tripSnapshot: row.tripSnapshotJson,
    isPublic: row.isPublic,
    verifiedTrip: row.verifiedTrip,
    cloneCount: row.cloneCount,
    publishedAt: row.publishedAt ? new Date(row.publishedAt).toISOString() : null,
    updatedAt: new Date(row.updatedAt).toISOString(),
  };
}

function tagFor(id: string): DiaryTag | null {
  const place = itineraryPlace(id);
  return place ? { id, label: place.name, type: id.startsWith("HYD_F") ? "food" : "place" } : null;
}

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((part, index) =>
    part.startsWith("**") && part.endsWith("**") ? <strong key={index}>{part.slice(2, -2)}</strong> :
    part.startsWith("*") && part.endsWith("*") ? <em key={index}>{part.slice(1, -1)}</em> : part);
}

function Markdown({ body }: { body: string }) {
  return <div className="diary-markdown">{body.split("\n").map((line, index) =>
    line.startsWith("## ") ? <h4 key={index}>{inline(line.slice(3))}</h4> :
    line.startsWith("# ") ? <h3 key={index}>{inline(line.slice(2))}</h3> :
    line.startsWith("- ") ? <div className="diary-list-line" key={index}>• {inline(line.slice(2))}</div> :
    line ? <p key={index}>{inline(line)}</p> : <br key={index} />)}</div>;
}

function DiaryDialog({ children, onClose, title }: { children: ReactNode; onClose: () => void; title: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const dialog = ref.current; dialog?.showModal(); return () => { dialog?.close(); }; }, []);
  return <dialog ref={ref} className="diary-dialog" aria-label={title} onCancel={(event) => { event.preventDefault(); onClose(); }}>{children}</dialog>;
}

export function TravelDiary({
  trips,
  authorName,
  notify,
}: {
  trips: TripSnapshot[];
  authorName?: string;
  notify: (message: string) => void;
}) {
  const { isSignedIn, isLoaded: authLoaded } = useUser();
  const [entries, setEntries] = useState<DiaryEntry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [plan, setPlan] = useState<"free" | "pro">("free");
  const [editor, setEditor] = useState<DiaryEntry | null>(null);
  const [reader, setReader] = useState<DiaryEntry | null>(null);
  const [city, setCity] = useState("All cities");
  const [trip, setTrip] = useState("All trips");
  const [phaseFilter, setPhaseFilter] = useState<"all" | TripPhase>("all");
  const [shareUrl, setShareUrl] = useState("");

  useEffect(() => {
    if (!authLoaded) return;
    let active = true;
    setLoaded(false);
    setError("");

    const load = isSignedIn
      ? listDiaryEntries().then((res) => {
          if (!res.ok) throw new Error(res.error);
          if (active) {
            setPlan(res.plan);
            setEntries(res.entries.map(fromServerRow));
            setLoaded(true);
          }
        })
      : listDiary().then((items) => {
          if (active) {
            setEntries(items);
            setLoaded(true);
          }
        });

    load.catch(() => {
      if (active) {
        setError(
          isSignedIn
            ? "Could not load your synced diary vault right now."
            : "Diary storage is unavailable on this device.",
        );
        setLoaded(true);
      }
    });

    if (window.location.hash.startsWith("#travelogue=")) {
      const shared = readTravelogue(window.location.hash);
      if (shared) setReader(shared);
      else setError("This travelogue link could not be opened.");
    }

    return () => { active = false; };
  }, [authLoaded, isSignedIn]);

  const saved = useCallback((entry: DiaryEntry) => {
    setEntries((current) => [entry, ...current.filter((item) => item.id !== entry.id)]);
  }, []);

  const cities = [...new Set(entries.map((entry) => entry.city).filter(Boolean))].sort();
  const visible = entries
    .filter(
      (entry) =>
        (city === "All cities" || entry.city === city) &&
        (trip === "All trips" || entry.tripId === trip) &&
        (phaseFilter === "all" || entry.phase === phaseFilter),
    )
    .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt));

  const publicCount = entries.filter((entry) => entry.isPublic).length;
  const verifiedCount = entries.filter((entry) => entry.isPublic && entry.verifiedTrip).length;
  const totalClones = entries.reduce((sum, entry) => sum + (entry.cloneCount ?? 0), 0);

  async function remove(entry: DiaryEntry) {
    if (!window.confirm(`Delete “${entry.title || "Untitled entry"}”? This cannot be undone.`)) return;
    try {
      if (isSignedIn) {
        const res = await deleteDiaryEntry(entry.id);
        if (!res.ok) throw new Error(res.error);
      } else {
        await deleteDiary(entry.id);
      }
      setEntries((current) => current.filter((item) => item.id !== entry.id));
      notify("Diary entry deleted.");
    } catch {
      notify("Could not delete the entry.");
    }
  }

  async function share(entry: DiaryEntry) {
    if (!entry.isPublic) return;
    const url = travelogueLink(entry);
    setShareUrl(url);
    try {
      await navigator.clipboard.writeText(url);
      notify("Travelogue link copied.");
    } catch {
      notify("Copy the travelogue link shown below.");
    }
  }

  function closeReader() {
    setReader(null);
    if (window.location.hash.startsWith("#travelogue=")) {
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#profile`);
    }
  }

  return (
    <section className="diary-section" aria-labelledby="diary-title">
      <div className="profile-row">
        <div>
          <p className="eyebrow">BEFORE · DURING · AFTER THE TRIP</p>
          <h3 id="diary-title">Travel diary</h3>
          <p>
            Private notes stay locked in your vault. Publish optional Public Travelogues with
            verified trip links so other travelers can clone your route.
          </p>
        </div>
        <div className="profile-inline">
          <Link href="/travelogues" className="diary-community-link">
            Browse travelogues →
          </Link>
          <button
            type="button"
            className="profile-primary"
            disabled={!loaded || !!error}
            onClick={() => setEditor(newDiaryEntry())}
          >
            + New diary entry
          </button>
        </div>
      </div>

      <div className="diary-sync-bar">
        <span className="diary-sync-pill" role="status">
          {isSignedIn
            ? "● Synced to your private vault"
            : "● Local device vault · Sign in to publish verified links"}
        </span>
        <span className="diary-flywheel-meta">
          {publicCount} public · {verifiedCount} verified · {totalClones} route clones
        </span>
      </div>

      <div className="profile-pills diary-phase-pills" role="group" aria-label="Trip lifecycle phase">
        <button type="button" aria-pressed={phaseFilter === "all"} onClick={() => setPhaseFilter("all")}>
          All phases
        </button>
        {phases.map((phase) => (
          <button
            key={phase}
            type="button"
            aria-pressed={phaseFilter === phase}
            onClick={() => setPhaseFilter(phase)}
          >
            {TRIP_PHASE_LABELS[phase]}
          </button>
        ))}
      </div>

      <div className="diary-filters">
        <label>
          City
          <select value={city} onChange={(e) => setCity(e.target.value)}>
            <option>All cities</option>
            {cities.map((name) => <option key={name}>{name}</option>)}
          </select>
        </label>
        <label>
          Linked trip
          <select value={trip} onChange={(e) => setTrip(e.target.value)}>
            <option>All trips</option>
            {trips.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
      </div>

      {error && <p role="alert">{error}</p>}
      {shareUrl && (
        <label className="profile-link">
          Public travelogue link
          <input readOnly value={shareUrl} onFocus={(e) => e.target.select()} />
          <small>
            {isSignedIn
              ? "Share this clean public URL — anyone can read your story and clone its route."
              : "Local link contains a snapshot including photos. Sign in for permanent /travelogues links."}
          </small>
        </label>
      )}
      {loaded && !visible.length && !error && (
        <p className="profile-empty">No diary entries match this phase yet. Start with a pre-trip note or trip recap.</p>
      )}

      <div className="diary-timeline">
        {visible.map((entry) => (
          <article className="diary-card" key={entry.id}>
            <div className="diary-meta">
              <span className={`phase-badge phase-${entry.phase}`}>{TRIP_PHASE_LABELS[entry.phase]}</span>
              <time dateTime={entry.date}>{entry.date}</time>
              <span>{entry.city}</span>
              {entry.mood && <span>{entry.mood}</span>}
              <span>{entry.isPublic ? "◎ Public Travelogue" : "▣ Private"}</span>
              {entry.isPublic && entry.verifiedTrip && (
                <span className="verified-badge">✓ Verified trip</span>
              )}
              {entry.isPublic && (entry.cloneCount ?? 0) > 0 && (
                <span className="clone-count-badge">{entry.cloneCount} clones</span>
              )}
            </div>
            <h4>{entry.title || "Untitled entry"}</h4>
            <p>{entry.body.slice(0, 180)}{entry.body.length > 180 ? "…" : ""}</p>
            {!!entry.photos.length && (
              <div className="diary-photos">
                {entry.photos.map((photo, i) => <img key={i} src={photo} alt={`Diary photo ${i + 1}`} />)}
              </div>
            )}
            {!!entry.tags.length && (
              <div className="diary-meta">
                {entry.tags.map((tag) => (
                  <span key={`${tag.type}-${tag.id}`}>{tag.type}: {tag.label}</span>
                ))}
              </div>
            )}
            <div className="profile-inline">
              <button type="button" onClick={() => setEditor(entry)}>Edit entry</button>
              {entry.isPublic && entry.slug && (
                <Link href={`/travelogues/${entry.slug}`} className="diary-community-link">
                  View public story →
                </Link>
              )}
              {entry.isPublic && (
                <button type="button" onClick={() => void share(entry)}>Copy public link</button>
              )}
              <button type="button" onClick={() => void remove(entry)}>Delete</button>
            </div>
          </article>
        ))}
      </div>

      {editor && (
        <DiaryEditor
          key={editor.id}
          initial={editor}
          trips={trips}
          isSignedIn={Boolean(isSignedIn)}
          photoLimit={plan === "pro" ? 20 : 4}
          planLabel={plan === "pro" ? "Pro" : "Free Explorer"}
          authorName={authorName}
          onSaved={saved}
          notify={notify}
          onClose={() => setEditor(null)}
          onShare={share}
        />
      )}

      {reader && (
        <DiaryDialog title="Public travelogue" onClose={closeReader}>
          <div className="diary-editor-head">
            <strong>Public travelogue</strong>
            <button type="button" onClick={closeReader}>Close</button>
          </div>
          <div className="diary-editor-body">
            <div className="diary-meta">
              <span className={`phase-badge phase-${reader.phase}`}>{TRIP_PHASE_LABELS[reader.phase]}</span>
              <time>{reader.date}</time>
              <span>{reader.city}</span>
              {reader.mood && <span>{reader.mood}</span>}
            </div>
            <h2>{reader.title || "Untitled entry"}</h2>
            <div className="diary-photos">
              {reader.photos.map((photo, i) => <img key={i} src={photo} alt={`Travelogue photo ${i + 1}`} />)}
            </div>
            <Markdown body={reader.body} />
            <div className="diary-meta">
              {reader.tags.map((tag) => <span key={`${tag.type}-${tag.id}`}>{tag.type}: {tag.label}</span>)}
            </div>
          </div>
        </DiaryDialog>
      )}
    </section>
  );
}

function DiaryEditor({
  initial,
  trips,
  isSignedIn,
  photoLimit,
  planLabel,
  authorName,
  onSaved,
  notify,
  onClose,
  onShare,
}: {
  initial: DiaryEntry;
  trips: TripSnapshot[];
  isSignedIn: boolean;
  photoLimit: number;
  planLabel: string;
  authorName?: string;
  onSaved: (entry: DiaryEntry) => void;
  notify: (message: string) => void;
  onClose: () => void;
  onShare: (entry: DiaryEntry) => Promise<void>;
}) {
  const [draft, setDraft] = useState(initial);
  const [status, setStatus] = useState("Saving…");
  const [tagQuery, setTagQuery] = useState("");
  const [tagTypeFilter, setTagTypeFilter] = useState<"all" | "place" | "food" | "stay">("all");
  const [showTagger, setShowTagger] = useState(false);
  const [preview, setPreview] = useState(false);
  const [confirmPublic, setConfirmPublic] = useState(false);
  const [upgrade, setUpgrade] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const latest = useRef(draft);
  latest.current = draft;

  const linked = trips.find((trip) => trip.id === draft.tripId);

  const allAvailableTags = useMemo(() => {
    const map = new Map<string, DiaryTag>();
    // Put linked itinerary stops & stays first so they are easiest to pick.
    for (const stop of linked?.stops ?? []) {
      const tag = tagFor(stop.placeId);
      if (tag) map.set(`${tag.type}:${tag.id}`, tag);
    }
    for (const stay of linked?.stays ?? []) {
      map.set(`stay:${stay.id}`, { id: stay.id, label: stay.name, type: "stay" });
    }
    // Also allow tagging any Place or Food Spot from the guide catalog.
    for (const place of placesData.places) {
      map.set(`place:${place.id}`, { id: place.id, label: place.name, type: "place" });
    }
    for (const food of foodData.spots) {
      map.set(`food:${food.id}`, { id: food.id, label: food.name, type: "food" });
    }
    return [...map.values()];
  }, [linked]);

  const tags = useMemo(() => {
    const q = tagQuery.trim().toLowerCase();
    return allAvailableTags
      .filter((tag) => (tagTypeFilter === "all" || tag.type === tagTypeFilter) && (!q || tag.label.toLowerCase().includes(q)))
      .slice(0, 18);
  }, [allAvailableTags, tagQuery, tagTypeFilter]);

  function patch(value: Partial<DiaryEntry>) {
    setStatus("Saving…");
    setDraft((current) => ({ ...current, ...value, updatedAt: new Date().toISOString() }));
  }

  const persist = useCallback(async (entry: DiaryEntry) => {
    try {
      const tripForEntry = trips.find((item) => item.id === entry.tripId);
      const tripSnapshot = toTripSnapshot(tripForEntry) ?? entry.tripSnapshot ?? null;

      if (isSignedIn) {
        const res = await upsertDiaryEntry({
          id: entry.id,
          title: entry.title,
          body: entry.body,
          city: entry.city,
          entryDate: entry.date,
          phase: entry.phase,
          mood: entry.mood,
          tripId: entry.tripId || null,
          tags: entry.tags,
          photos: entry.photos,
          tripSnapshot,
          authorName,
          isPublic: entry.isPublic,
        });
        if (!res.ok) throw new Error(res.error);
        const savedEntry = fromServerRow(res.entry);
        latest.current = savedEntry;
        onSaved(savedEntry);
        setDraft((current) =>
          current.id === savedEntry.id && current.updatedAt === entry.updatedAt
            ? {
                ...current,
                slug: savedEntry.slug,
                verifiedTrip: savedEntry.verifiedTrip,
                cloneCount: savedEntry.cloneCount,
                tripSnapshot: savedEntry.tripSnapshot,
              }
            : current,
        );
        setStatus(savedEntry.isPublic ? "Published to travelogues" : "Saved to private vault");
      } else {
        const enriched: DiaryEntry = {
          ...entry,
          tripSnapshot,
          verifiedTrip: Boolean(tripSnapshot?.stops.length && entry.tags.length > 0),
        };
        await saveDiary(enriched);
        onSaved(enriched);
        setStatus("Saved on this device");
      }
      return true;
    } catch {
      setStatus("Could not save");
      return false;
    }
  }, [authorName, isSignedIn, onSaved, trips]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void persist(draft); }, 550);
    return () => window.clearTimeout(timer);
  }, [draft, persist]);

  async function close() {
    if (await persist(latest.current)) onClose();
    else notify("Could not save. Keep the editor open and try again.");
  }

  function format(before: string, after = "") {
    const el = bodyRef.current;
    if (!el) return;
    const start = el.selectionStart, end = el.selectionEnd;
    patch({ body: draft.body.slice(0, start) + before + draft.body.slice(start, end) + after + draft.body.slice(end) });
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(start + before.length, end + before.length); });
  }

  function tagStop(tag: DiaryTag) {
    if (draft.tags.some((t) => t.id === tag.id && t.type === tag.type)) return;
    const at = draft.body.lastIndexOf("@");
    const suffix = at >= 0 ? draft.body.slice(at + 1) : "";
    const body = at >= 0 && !/\s/.test(suffix) ? draft.body.slice(0, at) : draft.body;
    patch({ tags: [...draft.tags, tag], body });
    setTagQuery("");
    setShowTagger(false);
  }

  function editBody(value: string) {
    patch({ body: value });
    const at = value.lastIndexOf("@");
    const query = value.slice(at + 1);
    if (at >= 0 && !/\s/.test(query)) { setTagQuery(query); setShowTagger(true); }
  }

  async function addPhotos(files: FileList | File[]) {
    const images = Array.from(files).filter((file) => file.type.startsWith("image/"));
    const room = photoLimit - latest.current.photos.length;
    if (images.length > room) setUpgrade(true);
    if (!room) return;
    try {
      const photos = await Promise.all(images.slice(0, room).map(preparePhoto));
      setStatus("Saving…");
      setDraft((current) => ({
        ...current,
        photos: [...current.photos, ...photos].slice(0, photoLimit),
        updatedAt: new Date().toISOString(),
      }));
    } catch {
      notify("An image could not be opened.");
    }
  }

  const canVerify = Boolean((linked?.stops.length || draft.tripSnapshot?.stops.length) && draft.tags.length > 0);

  return (
    <DiaryDialog title="Travel diary editor" onClose={() => void close()}>
      <div className="diary-editor-head">
        <div>
          <p className="eyebrow">TRAVEL DIARY</p>
          <strong>{initial.title ? "Edit entry" : "New entry"}</strong>
        </div>
        <div className="profile-inline">
          <small role="status">{status}</small>
          <button type="button" onClick={() => void close()}>Done</button>
        </div>
      </div>

      <div className="diary-editor-body">
        <label>
          Entry title
          <input
            value={draft.title}
            maxLength={120}
            placeholder="Give this moment or trip recap a title"
            onChange={(e) => patch({ title: e.target.value })}
          />
        </label>

        <div>
          <small className="diary-field-label">Trip lifecycle phase</small>
          <div className="profile-pills diary-phase-pills">
            {phases.map((phase) => (
              <button
                key={phase}
                type="button"
                aria-pressed={draft.phase === phase}
                onClick={() => patch({ phase })}
              >
                {TRIP_PHASE_LABELS[phase]}
              </button>
            ))}
          </div>
        </div>

        <div className="diary-filters">
          <label>
            City
            <input value={draft.city} onChange={(e) => patch({ city: e.target.value })} />
          </label>
          <label>
            Date
            <input type="date" value={draft.date} onChange={(e) => patch({ date: e.target.value })} />
          </label>
          <label>
            Mood
            <select value={draft.mood} onChange={(e) => patch({ mood: e.target.value })}>
              {moods.map((mood) => <option key={mood} value={mood}>{mood || "Choose mood"}</option>)}
            </select>
          </label>
        </div>

        <label>
          Linked itinerary (enables “Verified trip” badge & route cloning)
          <select
            value={draft.tripId}
            onChange={(e) => {
              const nextTripId = e.target.value;
              const nextTrip = trips.find((item) => item.id === nextTripId);
              patch({
                tripId: nextTripId,
                tripSnapshot: toTripSnapshot(nextTrip),
                phase: nextTrip ? suggestTripPhase(nextTrip) : draft.phase,
              });
            }}
          >
            <option value="">No linked trip</option>
            {trips.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({item.stops.length} stops)
              </option>
            ))}
          </select>
        </label>

        <div className="diary-toolbar">
          <button type="button" onClick={() => setShowTagger(!showTagger)}>+ Tag place, food, or stay</button>
          <button type="button" onClick={() => setPreview(!preview)}>{preview ? "Edit Markdown" : "Preview"}</button>
          {!preview && (
            <>
              <button type="button" onClick={() => format("**", "**")}>Bold</button>
              <button type="button" onClick={() => format("*", "*")}>Italic</button>
              <button type="button" onClick={() => format("## ")}>Heading</button>
              <button type="button" onClick={() => format("- ")}>List</button>
            </>
          )}
        </div>

        {showTagger && (
          <div className="diary-tagger">
            <div className="profile-pills">
              {(["all", "place", "food", "stay"] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  aria-pressed={tagTypeFilter === type}
                  onClick={() => setTagTypeFilter(type)}
                >
                  {type === "all" ? "All" : type === "place" ? "Places" : type === "food" ? "Food Spots" : "Stays"}
                </button>
              ))}
            </div>
            <input
              aria-label="Search places, food spots, or stays"
              placeholder="Search places, food spots, or stays…"
              value={tagQuery}
              onChange={(e) => setTagQuery(e.target.value)}
            />
            <div className="diary-tag-results">
              {tags.length ? tags.map((tag) => (
                <button
                  key={`${tag.type}:${tag.id}`}
                  type="button"
                  disabled={draft.tags.some((t) => t.id === tag.id && t.type === tag.type)}
                  onClick={() => tagStop(tag)}
                >
                  {tag.label} · {tag.type}
                </button>
              )) : <p>No matching places, food spots, or stays.</p>}
            </div>
          </div>
        )}

        {!!draft.tags.length && (
          <div className="diary-meta">
            {draft.tags.map((tag) => (
              <button
                type="button"
                key={`${tag.type}:${tag.id}`}
                onClick={() => patch({ tags: draft.tags.filter((t) => !(t.id === tag.id && t.type === tag.type)) })}
              >
                {tag.type}: {tag.label} ×
              </button>
            ))}
          </div>
        )}

        {preview ? (
          <Markdown body={draft.body} />
        ) : (
          <label>
            Journal (Markdown)
            <textarea
              ref={bodyRef}
              value={draft.body}
              placeholder="Write packing notes before you go, live moments during the trip, or verified tips afterward…"
              onChange={(e) => editBody(e.target.value)}
            />
          </label>
        )}

        <div
          className="diary-drop"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); void addPhotos(e.dataTransfer.files); }}
        >
          <label>
            Drop photos here or choose images
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={(e: ChangeEvent<HTMLInputElement>) => {
                if (e.target.files) void addPhotos(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
          <small>{draft.photos.length} / {photoLimit} photos · {planLabel}</small>
        </div>

        {!!draft.photos.length && (
          <div className="diary-photos">
            {draft.photos.map((photo, i) => (
              <div key={i}>
                <img src={photo} alt={`Photo preview ${i + 1}`} />
                <button type="button" onClick={() => patch({ photos: draft.photos.filter((_, index) => index !== i) })}>
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}

        {upgrade && (
          <div className="diary-upgrade">
            <strong>Free entries include 4 photos.</strong>
            <p>Upgrade to Pro for up to 20 photos per entry.</p>
            <button type="button" onClick={() => { notify("Connect Stripe env vars to enable Pro checkout."); setUpgrade(false); }}>
              Upgrade to Pro
            </button>
            <button type="button" onClick={() => setUpgrade(false)}>Dismiss</button>
          </div>
        )}

        <div className="diary-privacy">
          <strong>{draft.isPublic ? "◎ Public Travelogue" : "▣ Private Vault (Only You)"}</strong>
          {canVerify ? (
            <span className="verified-badge">✓ Ready for Verified trip badge & route cloning</span>
          ) : (
            <p>Link an itinerary with stops and tag at least one Place, Food Spot, or Stay to earn the Verified trip badge.</p>
          )}
          {draft.isPublic ? (
            <>
              <p>
                {draft.slug
                  ? `Published at /travelogues/${draft.slug}. Making it private removes it from the public gallery immediately.`
                  : "Anyone with the shared link can read this story and clone its route."}
              </p>
              <div className="profile-inline">
                <button type="button" onClick={() => patch({ isPublic: false })}>Make private</button>
                <button type="button" onClick={() => void onShare(latest.current)}>Copy public link</button>
                {draft.slug && (
                  <Link href={`/travelogues/${draft.slug}`} className="diary-community-link">
                    Open public page →
                  </Link>
                )}
              </div>
            </>
          ) : confirmPublic ? (
            <>
              <p>Publish this story as a Public Travelogue so other travelers can read it and clone your route?</p>
              <div className="profile-inline">
                <button type="button" className="profile-primary" onClick={() => { patch({ isPublic: true }); setConfirmPublic(false); }}>
                  Confirm publication
                </button>
                <button type="button" onClick={() => setConfirmPublic(false)}>Cancel</button>
              </div>
            </>
          ) : (
            <button type="button" onClick={() => setConfirmPublic(true)}>Publish as Public Travelogue</button>
          )}
        </div>
      </div>
    </DiaryDialog>
  );
}
