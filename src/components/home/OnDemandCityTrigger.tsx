"use client";

import { useState } from "react";

export function OnDemandCityTrigger({
  cityName,
  onRequested,
}: {
  cityName: string;
  onRequested?: (cityName: string) => void;
}) {
  const [status, setStatus] = useState<"idle" | "submitting" | "queued" | "error">("idle");
  const [message, setMessage] = useState("");

  async function requestCity() {
    setStatus("submitting");
    setMessage("");
    try {
      const res = await fetch("/api/discovery/ingest-city", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cityName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not queue city guide.");
      setStatus("queued");
      setMessage(
        data.mode === "inngest"
          ? `Dispatched city/ingest.requested to generate your ${cityName} guide.`
          : `Queued ${cityName} guide request in your database (event: city/ingest.requested).`,
      );
      onRequested?.(cityName);
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Could not queue city guide.");
    }
  }

  return (
    <div className="ondemand-city-card" role="region" aria-label="Request unlisted city guide">
      <div>
        <p className="eyebrow">ON-DEMAND CITY GUIDE</p>
        <h3>We haven&apos;t mapped &ldquo;{cityName}&rdquo; yet.</h3>
        <p>
          Trigger our async city ingestion workflow to gather verified places, food spots,
          neighborhoods, and sample routes for {cityName}.
        </p>
        {message && (
          <p className={status === "error" ? "ondemand-msg error" : "ondemand-msg"} role="status">
            {message}
          </p>
        )}
      </div>
      <button
        type="button"
        className="ondemand-cta"
        disabled={status === "submitting" || status === "queued"}
        onClick={() => void requestCity()}
      >
        {status === "queued"
          ? "✓ Generation queued"
          : status === "submitting"
            ? "Queuing…"
            : `Generate ${cityName} guide →`}
      </button>
    </div>
  );
}
