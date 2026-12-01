"use client";

import { useState } from "react";

export function MomentActions({ disabled, currentUrl }: { disabled: boolean; currentUrl: () => string | null }) {
  const [message, setMessage] = useState("");
  const [manualUrl, setManualUrl] = useState<string | null>(null);

  async function copy() {
    const url = currentUrl();
    setManualUrl(null);
    if (!url) {
      setMessage("No listening position to share yet.");
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Moment link copied.");
    } catch {
      setManualUrl(url);
      setMessage("Select and copy the moment link below.");
    }
  }

  return (
    <div>
      <button type="button" disabled={disabled} onClick={copy} className="t-row text-ink underline hover:text-accent disabled:text-muted min-h-11">
        Copy this moment
      </button>
      <p role="status" className="t-row text-muted">{message}</p>
      {manualUrl && (
        <input type="text" aria-label="Moment link" value={manualUrl} readOnly onFocus={(e) => e.currentTarget.select()} className="t-row w-full" />
      )}
    </div>
  );
}
