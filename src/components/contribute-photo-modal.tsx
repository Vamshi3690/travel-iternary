"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { SignInButton, useUser } from "@clerk/nextjs";

const VIBE_TAGS = [
  "Golden Hour",
  "Must-Order Dish",
  "Budget Gem",
  "Hidden Corner",
  "Architecture",
  "Local Tip",
] as const;

type ContributionTarget = {
  entityType: "place" | "food" | "stay";
  entityId: string;
  entityName: string;
};

type SubmitOutcome = {
  status: "approved" | "featured" | "rejected";
  aestheticScore: number;
  pointsGranted: number;
  promotedToHero: boolean;
  reason: string;
  remainingToday: number;
};

async function fingerprintFile(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function readAndCompressImage(file: File): Promise<{
  dataUrl: string;
  width: number;
  height: number;
  byteSize: number;
}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image."));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error("Could not decode image."));
      img.onload = () => {
        const width = img.naturalWidth;
        const height = img.naturalHeight;
        const scale = Math.min(1, 1400 / Math.max(width, height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Image processing unavailable."));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.84);
        resolve({ dataUrl, width, height, byteSize: file.size });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function ContributePhotoModal({
  target,
  onClose,
  onSubmitted,
}: {
  target: ContributionTarget | null;
  onClose: () => void;
  onSubmitted?: (outcome: SubmitOutcome) => void;
}) {
  const { isSignedIn } = useUser();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [fingerprint, setFingerprint] = useState("");
  const [dims, setDims] = useState<{ width: number; height: number; byteSize: number } | null>(null);
  const [vibeTag, setVibeTag] = useState<(typeof VIBE_TAGS)[number]>("Golden Hour");
  const [tip, setTip] = useState("");
  const [licenseAccepted, setLicenseAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [outcome, setOutcome] = useState<SubmitOutcome | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (target) {
      setPreviewUrl("");
      setFingerprint("");
      setDims(null);
      setTip("");
      setLicenseAccepted(false);
      setError("");
      setOutcome(null);
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [target]);

  if (!target) return null;

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please select an image file (JPEG, PNG, WebP, or AVIF).");
      return;
    }
    setError("");
    setOutcome(null);
    try {
      const [hash, image] = await Promise.all([
        fingerprintFile(file),
        readAndCompressImage(file),
      ]);
      setFingerprint(hash);
      setPreviewUrl(image.dataUrl);
      setDims({ width: image.width, height: image.height, byteSize: image.byteSize });
    } catch {
      setError("Could not process that image. Please try another file.");
    }
  }

  async function handleSubmit() {
    if (!target || !previewUrl || !fingerprint) {
      setError("Please choose a photo to upload.");
      return;
    }
    if (tip.trim().length < 4) {
      setError("Add a short actionable tip (e.g. 'Go before 8 AM for golden light').");
      return;
    }
    if (!licenseAccepted) {
      setError("Please confirm you took this photo and grant a display license.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/contributions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityType: target.entityType,
          entityId: target.entityId,
          entityName: target.entityName,
          photoUrl: previewUrl,
          fileFingerprint: fingerprint,
          tip: tip.trim(),
          vibeTag,
          licenseAccepted,
          width: dims?.width,
          height: dims?.height,
          byteSize: dims?.byteSize,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Upload failed.");
      }

      const nextOutcome: SubmitOutcome = {
        status: data.contribution.moderationStatus,
        aestheticScore: data.contribution.aestheticScore,
        pointsGranted: data.pointsGranted,
        promotedToHero: data.promotedToHero,
        reason: data.evaluation.reason,
        remainingToday: data.remainingToday,
      };
      setOutcome(nextOutcome);
      onSubmitted?.(nextOutcome);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="ugc-dialog"
      aria-label={`Contribute photo and tip for ${target.entityName}`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="ugc-dialog-head">
        <div>
          <p className="eyebrow">CONTRIBUTE &amp; EARN POINTS</p>
          <h3>{target.entityName}</h3>
        </div>
        <button type="button" className="ugc-close" onClick={onClose} aria-label="Close">×</button>
      </div>

      <div className="ugc-dialog-body">
        {!isSignedIn ? (
          <div className="ugc-signin-gate">
            <p>
              Sign in to upload original travel photos, get featured as the card cover image
              (<strong>+50 pts</strong>), and unlock Pro days or partner café vouchers.
            </p>
            <SignInButton mode="modal">
              <button type="button" className="profile-primary">Sign in to contribute</button>
            </SignInButton>
          </div>
        ) : outcome ? (
          <div className={`ugc-outcome ugc-outcome-${outcome.status}`} role="status">
            <strong>
              {outcome.promotedToHero
                ? `★ Featured Shot! +${outcome.pointsGranted} Explorer Points`
                : outcome.status === "approved"
                  ? `✓ Approved! +${outcome.pointsGranted} Explorer Points`
                  : "Photo not approved"}
            </strong>
            <p className="mono-metric">
              Aesthetic score: {outcome.aestheticScore.toFixed(1)} / 10 · {outcome.remainingToday} uploads left today
            </p>
            <p>{outcome.reason}</p>
            {outcome.promotedToHero && (
              <p>Your photo is now promoted as the main hero cover with your @username credit badge!</p>
            )}
            <button type="button" className="profile-primary" onClick={onClose}>Done</button>
          </div>
        ) : (
          <>
            <div className="ugc-reward-strip mono-metric">
              <span>+10 pts Verified</span>
              <span>+50 pts Hero Cover (≥ 8.0)</span>
              <span>5/day cap</span>
            </div>

            <label className="ugc-file-drop">
              <span>{previewUrl ? "Change selected photo" : "Drop or choose your original photo"}</span>
              <input type="file" accept="image/*" onChange={(e) => void handleFileChange(e)} />
              {previewUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewUrl} alt="Upload preview" className="ugc-preview-img" />
              )}
              {dims && (
                <small className="mono-metric">
                  {dims.width}×{dims.height}px · Duplicate fingerprint checked automatically
                </small>
              )}
            </label>

            <div>
              <small className="diary-field-label">Vibe tag</small>
              <div className="profile-pills">
                {VIBE_TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={vibeTag === tag}
                    onClick={() => setVibeTag(tag)}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            <label className="ugc-field">
              Short actionable tip
              <textarea
                rows={2}
                maxLength={280}
                value={tip}
                placeholder="e.g. Go before 8 AM for golden light and empty arches."
                onChange={(e) => setTip(e.target.value)}
              />
            </label>

            <label className="ugc-license-check">
              <input
                type="checkbox"
                checked={licenseAccepted}
                onChange={(e) => setLicenseAccepted(e.target.checked)}
              />
              <span>
                I took this photo myself and grant the app a non-exclusive license to display it.
              </span>
            </label>

            {error && <p className="ugc-error" role="alert">{error}</p>}

            <div className="ugc-actions">
              <button type="button" onClick={onClose}>Cancel</button>
              <button
                type="button"
                className="profile-primary"
                disabled={submitting}
                onClick={() => void handleSubmit()}
              >
                {submitting ? "Scoring & moderating…" : "Submit & earn points"}
              </button>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
