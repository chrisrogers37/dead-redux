"use client";

import type { FormEvent } from "react";
import { DISCOVERY_QUERY_LIMIT, discoveryFilters, discoveryPath } from "@/lib/archive-discovery";

const inputClass = "min-h-11 w-full rounded border border-line bg-page px-3 t-body text-ink";

export function DiscoverForm({ filters, eras }: {
  filters: ReturnType<typeof discoveryFilters>;
  eras: string[];
}) {
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const next = discoveryFilters({
      song: String(fields.get("song") ?? ""),
      venue: String(fields.get("venue") ?? ""),
      era: String(fields.get("era") ?? ""),
    }, eras);
    // The site's CSP disallows form submissions. Navigate to the server-rendered results URL.
    window.location.assign(discoveryPath(next, 1));
  }

  return (
    <form onSubmit={search} className="mt-5 grid gap-4 sm:grid-cols-[1fr_1fr_auto]">
      <label className="t-label space-y-2">
        <span className="block text-muted">Song</span>
        <input type="search" name="song" defaultValue={filters.song} maxLength={DISCOVERY_QUERY_LIMIT}
          aria-describedby="song-coverage" className={inputClass} />
      </label>
      <label className="t-label space-y-2">
        <span className="block text-muted">Venue</span>
        <input type="search" name="venue" defaultValue={filters.venue} maxLength={DISCOVERY_QUERY_LIMIT} className={inputClass} />
      </label>
      <label className="t-label space-y-2">
        <span className="block text-muted">Era</span>
        <select name="era" defaultValue={filters.era} className={inputClass}>
          <option value="">All eras</option>
          {eras.map((era) => <option key={era} value={era}>{era}s</option>)}
        </select>
      </label>
      <button type="submit" className="t-body min-h-11 w-fit cursor-pointer rounded border border-accent px-4 text-accent hover:bg-line">
        Search shows
      </button>
    </form>
  );
}
