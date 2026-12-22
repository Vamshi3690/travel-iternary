export type DiaryTag = { type: "place" | "food" | "stay"; id: string; label: string };
export type DiaryEntry = {
  id: string; title: string; body: string; city: string; date: string; mood: string;
  tripId: string; tags: DiaryTag[]; photos: string[]; isPublic: boolean; updatedAt: string;
};

export function diaryDate() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function newDiaryEntry(): DiaryEntry {
  const id = globalThis.crypto?.randomUUID?.() ?? `diary-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return { id, title: "", body: "", city: "Hyderabad", date: diaryDate(), mood: "", tripId: "", tags: [], photos: [], isPublic: false, updatedAt: new Date().toISOString() };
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

export const listDiary = () => diaryOperation<DiaryEntry[]>("readonly", (store) => store.getAll());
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

// A shared link contains a snapshot, including photos, only after explicit publication.
export function travelogueLink(entry: DiaryEntry) {
  const json = JSON.stringify({ title: entry.title, body: entry.body, city: entry.city, date: entry.date, mood: entry.mood, tags: entry.tags, photos: entry.photos });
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
    return { id: "shared-travelogue", title: data.title, body: data.body, city: data.city, date: data.date,
      mood: typeof data.mood === "string" ? data.mood : "", tripId: "", isPublic: true, updatedAt: "",
      tags: data.tags.filter((tag: DiaryTag) => tag && ["place", "food", "stay"].includes(tag.type) && typeof tag.id === "string" && typeof tag.label === "string"),
      photos: data.photos.filter((photo: unknown) => typeof photo === "string" && /^data:image\/jpeg;base64,/.test(photo)) };
  } catch { return null; }
}
