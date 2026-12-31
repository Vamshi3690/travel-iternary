"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Route } from "next";

export function TravelogueCloneButton({
  slug,
  initialCloneCount,
}: {
  slug: string;
  initialCloneCount: number;
}) {
  const router = useRouter();
  const [count, setCount] = useState(initialCloneCount);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function cloneRoute() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/travelogues/${encodeURIComponent(slug)}/clone`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok || !data.tripSnapshot) {
        throw new Error(data.error || "Could not clone this route.");
      }
      setCount(data.cloneCount ?? count + 1);
      const encoded = encodeURIComponent(btoa(encodeURIComponent(JSON.stringify(data.tripSnapshot))));
      router.push(`/profile?template=${encoded}#profile` as Route);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not clone this route.");
      setLoading(false);
    }
  }

  return (
    <div className="travelogue-clone-wrap">
      <button
        type="button"
        className="profile-primary travelogue-clone-btn"
        disabled={loading}
        onClick={() => void cloneRoute()}
      >
        {loading ? "Preparing route…" : "Clone this route →"}
      </button>
      <span className="clone-count-badge">{count} {count === 1 ? "traveler cloned" : "travelers cloned"}</span>
      {error && <small className="travelogue-error" role="alert">{error}</small>}
    </div>
  );
}
