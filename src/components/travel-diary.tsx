"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { itineraryPlace, type TripSnapshot } from "@/lib/travel-profile";
import { deleteDiary, listDiary, newDiaryEntry, preparePhoto, readTravelogue, saveDiary, travelogueLink, type DiaryEntry, type DiaryTag } from "@/lib/travel-diary";

const moods = ["", "Joyful", "Curious", "Peaceful", "Adventurous", "Nostalgic", "Tired"];
const photoLimit = 4;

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

export function TravelDiary({ trips, notify }: { trips: TripSnapshot[]; notify: (message: string) => void }) {
  const [entries, setEntries] = useState<DiaryEntry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState<DiaryEntry | null>(null);
  const [reader, setReader] = useState<DiaryEntry | null>(null);
  const [city, setCity] = useState("All cities");
  const [trip, setTrip] = useState("All trips");
  const [shareUrl, setShareUrl] = useState("");
  useEffect(() => {
    let active = true;
    listDiary().then((items) => { if (active) { setEntries(items); setLoaded(true); } })
      .catch(() => { if (active) { setError("Diary storage is unavailable on this device."); setLoaded(true); } });
    if (window.location.hash.startsWith("#travelogue=")) {
      const shared = readTravelogue(window.location.hash);
      if (shared) setReader(shared); else setError("This travelogue link could not be opened.");
    }
    return () => { active = false; };
  }, []);
  const saved = useCallback((entry: DiaryEntry) => {
    setEntries((current) => [entry, ...current.filter((item) => item.id !== entry.id)]);
  }, []);
  const cities = [...new Set(entries.map((entry) => entry.city).filter(Boolean))].sort();
  const visible = entries.filter((entry) => (city === "All cities" || entry.city === city) && (trip === "All trips" || entry.tripId === trip))
    .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt));
  async function remove(entry: DiaryEntry) {
    if (!window.confirm(`Delete “${entry.title || "Untitled entry"}”? This cannot be undone.`)) return;
    try { await deleteDiary(entry.id); setEntries((current) => current.filter((item) => item.id !== entry.id)); notify("Diary entry deleted."); }
    catch { notify("Could not delete the entry."); }
  }
  async function share(entry: DiaryEntry) {
    if (!entry.isPublic) return;
    const url = travelogueLink(entry);
    setShareUrl(url);
    try { await navigator.clipboard.writeText(url); notify("Travelogue link copied."); }
    catch { notify("Copy the travelogue link shown below."); }
  }
  function closeReader() {
    setReader(null);
    if (window.location.hash.startsWith("#travelogue=")) window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#profile`);
  }
  return <section className="diary-section" aria-labelledby="diary-title">
    <div className="profile-row"><div><p className="eyebrow">YOUR PRIVATE JOURNAL</p><h3 id="diary-title">Travel diary</h3><p>Keep notes, photos and stops together in your trip vault.</p></div>
      <button type="button" className="profile-primary" disabled={!loaded || !!error} onClick={() => setEditor(newDiaryEntry())}>+ New diary entry</button></div>
    <div className="diary-filters">
      <label>City<select value={city} onChange={(e) => setCity(e.target.value)}><option>All cities</option>{cities.map((name) => <option key={name}>{name}</option>)}</select></label>
      <label>Linked trip<select value={trip} onChange={(e) => setTrip(e.target.value)}><option>All trips</option>{trips.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    </div>
    {error && <p role="alert">{error}</p>}
    {shareUrl && <label className="profile-link">Public travelogue link<input readOnly value={shareUrl} onFocus={(e) => e.target.select()} /><small>Links contain a snapshot, including photos. Large links may exceed sharing limits.</small></label>}
    {loaded && !visible.length && !error && <p className="profile-empty">No diary entries match this view yet.</p>}
    <div className="diary-timeline">{visible.map((entry) => <article className="diary-card" key={entry.id}>
      <div className="diary-meta"><time dateTime={entry.date}>{entry.date}</time><span>{entry.city}</span>{entry.mood && <span>{entry.mood}</span>}<span>{entry.isPublic ? "◎ Public link" : "▣ Private"}</span></div>
      <h4>{entry.title || "Untitled entry"}</h4><p>{entry.body.slice(0, 160)}{entry.body.length > 160 ? "…" : ""}</p>
      {!!entry.photos.length && <div className="diary-photos">{entry.photos.map((photo, i) => <img key={i} src={photo} alt={`Diary photo ${i + 1}`} />)}</div>}
      {!!entry.tags.length && <div className="diary-meta">{entry.tags.map((tag) => <span key={`${tag.type}-${tag.id}`}>{tag.label}</span>)}</div>}
      <div className="profile-inline"><button type="button" onClick={() => setEditor(entry)}>Edit entry</button>
        {entry.isPublic && <button type="button" onClick={() => void share(entry)}>Copy public link</button>}
        <button type="button" onClick={() => void remove(entry)}>Delete</button></div>
    </article>)}</div>
    {editor && <DiaryEditor key={editor.id} initial={editor} trips={trips} onSaved={saved} notify={notify} onClose={() => setEditor(null)} onShare={share} />}
    {reader && <DiaryDialog title="Public travelogue" onClose={closeReader}><div className="diary-editor-head"><strong>Public travelogue</strong><button type="button" onClick={closeReader}>Close</button></div>
      <div className="diary-editor-body"><div className="diary-meta"><time>{reader.date}</time><span>{reader.city}</span>{reader.mood && <span>{reader.mood}</span>}</div>
        <h2>{reader.title || "Untitled entry"}</h2><div className="diary-photos">{reader.photos.map((photo, i) => <img key={i} src={photo} alt={`Travelogue photo ${i + 1}`} />)}</div>
        <Markdown body={reader.body} /><div className="diary-meta">{reader.tags.map((tag) => <span key={tag.id}>{tag.label}</span>)}</div></div></DiaryDialog>}
  </section>;
}

function DiaryEditor({ initial, trips, onSaved, notify, onClose, onShare }: {
  initial: DiaryEntry; trips: TripSnapshot[]; onSaved: (entry: DiaryEntry) => void; notify: (message: string) => void; onClose: () => void; onShare: (entry: DiaryEntry) => Promise<void>;
}) {
  const [draft, setDraft] = useState(initial);
  const [status, setStatus] = useState("Saving…");
  const [tagQuery, setTagQuery] = useState("");
  const [showTagger, setShowTagger] = useState(false);
  const [preview, setPreview] = useState(false);
  const [confirmPublic, setConfirmPublic] = useState(false);
  const [upgrade, setUpgrade] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const latest = useRef(draft);
  latest.current = draft;
  const linked = trips.find((trip) => trip.id === draft.tripId);
  const tags = useMemo(() => {
    const ids = new Set(linked?.stops.map((stop) => stop.placeId) ?? []);
    const stays: DiaryTag[] = (linked?.stays ?? []).map((stay) => ({ id: stay.id, label: stay.name, type: "stay" }));
    return [...[...ids].map(tagFor).filter((tag): tag is DiaryTag => !!tag), ...stays].filter((tag) => tag.label.toLowerCase().includes(tagQuery.toLowerCase()));
  }, [linked, tagQuery]);
  function patch(value: Partial<DiaryEntry>) {
    setStatus("Saving…");
    setDraft((current) => ({ ...current, ...value, updatedAt: new Date().toISOString() }));
  }
  const persist = useCallback(async (entry: DiaryEntry) => {
    try { await saveDiary(entry); onSaved(entry); setStatus("Saved on this device"); return true; }
    catch { setStatus("Could not save"); return false; }
  }, [onSaved]);
  useEffect(() => {
    const timer = window.setTimeout(() => { void persist(draft); }, 500);
    return () => window.clearTimeout(timer);
  }, [draft, persist]);
  async function close() { if (await persist(latest.current)) onClose(); else notify("Could not save. Keep the editor open and try again."); }
  function format(before: string, after = "") {
    const el = bodyRef.current;
    if (!el) return;
    const start = el.selectionStart, end = el.selectionEnd;
    patch({ body: draft.body.slice(0, start) + before + draft.body.slice(start, end) + after + draft.body.slice(end) });
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(start + before.length, end + before.length); });
  }
  function tagStop(tag: DiaryTag) {
    const at = draft.body.lastIndexOf("@");
    const suffix = at >= 0 ? draft.body.slice(at + 1) : "";
    const body = at >= 0 && !/\s/.test(suffix) ? draft.body.slice(0, at) : draft.body;
    patch({ tags: [...draft.tags, tag], body });
    setTagQuery(""); setShowTagger(false);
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
      setDraft((current) => ({ ...current, photos: [...current.photos, ...photos].slice(0, photoLimit), updatedAt: new Date().toISOString() }));
    } catch { notify("An image could not be opened."); }
  }
  return <DiaryDialog title="Travel diary editor" onClose={() => void close()}>
    <div className="diary-editor-head"><div><p className="eyebrow">TRAVEL DIARY</p><strong>{initial.title ? "Edit entry" : "New entry"}</strong></div><div className="profile-inline"><small role="status">{status}</small><button type="button" onClick={() => void close()}>Done</button></div></div>
    <div className="diary-editor-body">
      <label>Entry title<input value={draft.title} maxLength={120} placeholder="Give this day a title" onChange={(e) => patch({ title: e.target.value })} /></label>
      <div className="diary-filters"><label>City<input value={draft.city} onChange={(e) => patch({ city: e.target.value })} /></label>
        <label>Date<input type="date" value={draft.date} onChange={(e) => patch({ date: e.target.value })} /></label>
        <label>Mood<select value={draft.mood} onChange={(e) => patch({ mood: e.target.value })}>{moods.map((mood) => <option key={mood} value={mood}>{mood || "Choose mood"}</option>)}</select></label></div>
      <label>Linked itinerary<select value={draft.tripId} onChange={(e) => patch({ tripId: e.target.value, tags: [] })}><option value="">No linked trip</option>{trips.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <div className="diary-toolbar"><button type="button" onClick={() => setShowTagger(!showTagger)}>+ Tag stop</button><button type="button" onClick={() => setPreview(!preview)}>{preview ? "Edit Markdown" : "Preview"}</button>
        {!preview && <><button type="button" onClick={() => format("**", "**")}>Bold</button><button type="button" onClick={() => format("*", "*")}>Italic</button><button type="button" onClick={() => format("## ")}>Heading</button><button type="button" onClick={() => format("- ")}>List</button></>}</div>
      {showTagger && <div className="diary-tagger"><input aria-label="Search itinerary stops" placeholder="Search linked stops" value={tagQuery} onChange={(e) => setTagQuery(e.target.value)} />
        {!linked ? <p>Choose an itinerary to tag its stops.</p> : tags.length ? tags.map((tag) => <button key={tag.id} type="button" disabled={draft.tags.some((t) => t.id === tag.id)} onClick={() => tagStop(tag)}>{tag.label} · {tag.type}</button>) : <p>No matching stops.</p>}</div>}
      <div className="diary-meta">{draft.tags.map((tag) => <button type="button" key={tag.id} onClick={() => patch({ tags: draft.tags.filter((t) => t.id !== tag.id) })}>{tag.label} ×</button>)}</div>
      {preview ? <Markdown body={draft.body} /> : <label>Journal (Markdown)<textarea ref={bodyRef} value={draft.body} placeholder="Write about your trip…" onChange={(e) => editBody(e.target.value)} /></label>}
      <div className="diary-drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void addPhotos(e.dataTransfer.files); }}>
        <label>Drop photos here or choose images<input type="file" accept="image/*" multiple onChange={(e: ChangeEvent<HTMLInputElement>) => { if (e.target.files) void addPhotos(e.target.files); e.target.value = ""; }} /></label>
        <small>{draft.photos.length} / {photoLimit} photos · Free Explorer</small>
      </div>
      {!!draft.photos.length && <div className="diary-photos">{draft.photos.map((photo, i) => <div key={i}><img src={photo} alt={`Photo preview ${i + 1}`} /><button type="button" onClick={() => patch({ photos: draft.photos.filter((_, index) => index !== i) })}>Remove</button></div>)}</div>}
      {upgrade && <div className="diary-upgrade"><strong>Free entries include 4 photos.</strong><p>Pro supports more photos when subscriptions are available.</p><button type="button" onClick={() => { notify("Pro checkout is not connected yet."); setUpgrade(false); }}>Upgrade to Pro</button><button type="button" onClick={() => setUpgrade(false)}>Dismiss</button></div>}
      <div className="diary-privacy"><strong>{draft.isPublic ? "◎ Public Travelogue" : "▣ Private Vault (Only You)"}</strong>
        {draft.isPublic ? <><p>Anyone with a copied link can view its snapshot. Existing links cannot be revoked.</p><button type="button" onClick={() => patch({ isPublic: false })}>Make private</button><button type="button" onClick={() => void onShare(draft)}>Copy public link</button></> :
          confirmPublic ? <><p>Publish a shareable snapshot of this entry and its photos?</p><button type="button" onClick={() => { patch({ isPublic: true }); setConfirmPublic(false); }}>Confirm publication</button><button type="button" onClick={() => setConfirmPublic(false)}>Cancel</button></> :
          <button type="button" onClick={() => setConfirmPublic(true)}>Publish as travelogue</button>}
      </div>
    </div>
  </DiaryDialog>;
}
