export type TripPhase = "before" | "during" | "after";
export type DiaryTag = { type: "place" | "food" | "stay"; id: string; label: string };
export type DiaryTripSnapshot = {
  name: string;
  startDate: string;
  dayCount: number;
  stops: Array<{ placeId: string; day: number }>;
  stays?: Array<{ id: string; name: string; area: string }>;
};
export type DiaryEntry = {
  id: string;
  title: string;
  body: string;
  city: string;
  date: string;
  phase: TripPhase;
  mood: string;
  tripId: string;
  tags: DiaryTag[];
  photos: string[];
  isPublic: boolean;
  slug?: string | null;
  authorName?: string | null;
  verifiedTrip?: boolean;
  cloneCount?: number;
  tripSnapshot?: DiaryTripSnapshot | null;
  publishedAt?: string | null;
  updatedAt: string;
};

export const TRIP_PHASE_LABELS: Record<TripPhase, string> = {
  before: "Before trip",
  during: "During trip",
  after: "After trip",
};

export function diaryDate() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** Suggest Before / During / After based on a linked trip's dates. */
export function suggestTripPhase(trip?: { startDate: string; dayCount: number } | null): TripPhase {
  if (!trip?.startDate) return "during";
  const today = diaryDate();
  if (today < trip.startDate) return "before";
  const end = new Date(`${trip.startDate}T12:00:00`);
  end.setDate(end.getDate() + Math.max(1, trip.dayCount) - 1);
  const endDate = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, "0")}-${String(end.getDate()).padStart(2, "0")}`;
  return today > endDate ? "after" : "during";
}

export function newDiaryEntry(): DiaryEntry {
  const id = globalThis.crypto?.randomUUID?.() ?? `diary-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return {
    id,
    title: "",
    body: "",
    city: "Hyderabad",
    date: diaryDate(),
    phase: "during",
    mood: "",
    tripId: "",
    tags: [],
    photos: [],
    isPublic: false,
    slug: null,
    verifiedTrip: false,
    cloneCount: 0,
    tripSnapshot: null,
    updatedAt: new Date().toISOString(),
  };
}

function openDiary(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("wayfound-diary", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("entries", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function diaryOperation<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDiary();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("entries", mode);
    const request = operation(transaction.objectStore("entries"));
    transaction.oncomplete = () => { db.close(); resolve(request.result); };
    transaction.onerror = () => { db.close(); reject(transaction.error); };
    transaction.onabort = () => { db.close(); reject(transaction.error); };
  });
}

export const listDiary = async (): Promise<DiaryEntry[]> => {
  const items = await diaryOperation<DiaryEntry[]>("readonly", (store) => store.getAll());
  return items.map((item) => ({ ...item, phase: item.phase ?? "during" }));
};
export const saveDiary = (entry: DiaryEntry) => diaryOperation<IDBValidKey>("readwrite", (store) => store.put(entry));
export const deleteDiary = (id: string) => diaryOperation<undefined>("readwrite", (store) => store.delete(id));

export function preparePhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Image could not be read."));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("Image could not be opened."));
      image.onload = () => {
        const scale = Math.min(1, 1400 / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext("2d");
        if (!context) { reject(new Error("Image preview is unavailable.")); return; }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

// Local-only fallback link for signed-out entries. Signed-in entries use `/travelogues/<slug>`.
export function travelogueLink(entry: DiaryEntry) {
  if (entry.slug) {
    return `${window.location.origin}/travelogues/${encodeURIComponent(entry.slug)}`;
  }
  const json = JSON.stringify({
    title: entry.title,
    body: entry.body,
    city: entry.city,
    date: entry.date,
    phase: entry.phase,
    mood: entry.mood,
    tags: entry.tags,
    photos: entry.photos,
  });
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return `${window.location.origin}/profile#travelogue=${encodeURIComponent(btoa(binary))}`;
}

export function readTravelogue(hash: string): DiaryEntry | null {
  try {
    const binary = atob(decodeURIComponent(hash.replace(/^#travelogue=/, "")));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const data = JSON.parse(new TextDecoder().decode(bytes));
    if (typeof data.title !== "string" || typeof data.body !== "string" || typeof data.city !== "string" || typeof data.date !== "string" || !Array.isArray(data.tags) || !Array.isArray(data.photos)) return null;
    const phase: TripPhase = data.phase === "before" || data.phase === "after" ? data.phase : "during";
    return {
      id: "shared-travelogue",
      title: data.title,
      body: data.body,
      city: data.city,
      date: data.date,
      phase,
      mood: typeof data.mood === "string" ? data.mood : "",
      tripId: "",
      isPublic: true,
      updatedAt: "",
      tags: data.tags.filter((tag: DiaryTag) => tag && ["place", "food", "stay"].includes(tag.type) && typeof tag.id === "string" && typeof tag.label === "string"),
      photos: data.photos.filter((photo: unknown) => typeof photo === "string" && /^data:image\/jpeg;base64,|^https?:\/\//.test(photo)),
    };
  } catch { return null; }
}
