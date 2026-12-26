"use client";

import { useState, type FormEvent } from "react";
import { formatDate } from "@/lib/format";

interface Props {
  first: string;
  last: string;
  surprises: string[];
  repeats: string[];
}

/** Draw without replacement in this tab. Storage can be disabled in private browsing. */
export function surpriseDay(days: string[]) {
  if (!days.length) return null;
  const key = "dead-redux:archive-surprises";
  const seen = new Set<string>();
  try {
    for (const day of sessionStorage.getItem(key)?.split(",") ?? []) seen.add(day);
  } catch { /* The draw still works without history. */ }
  let choices = days.filter((day) => !seen.has(day));
  if (!choices.length) {
    const last = [...seen].at(-1);
    seen.clear();
    choices = days.length > 1 ? days.filter((day) => day !== last) : days;
  }
  const day = choices[Math.floor(Math.random() * choices.length)];
  seen.add(day);
  try {
    sessionStorage.setItem(key, [...seen].join(","));
  } catch { /* History is optional. */ }
  return day;
}

function openPick(day: string | null) {
  if (!day) return;
  // Like the timeline links, start a new document for the player. The CSP blocks form submissions.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign(`/${day}`);
}

const button = "t-body min-h-11 cursor-pointer rounded border border-accent px-4 text-accent hover:bg-line";

export function ArchiveJump({ first, last, surprises, repeats }: Props) {
  const [error, setError] = useState("");
  function jump(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = event.currentTarget.elements.namedItem("day") as HTMLInputElement;
    const day = input.value;
    if (!surprises.includes(day) && !repeats.includes(day)) {
      setError("No concert with a confirmed date and recording for this pick. Choose another day.");
      input.focus();
      return;
    }
    openPick(day);
  }

  return (
    <form onSubmit={jump} className="mt-3 border-y border-line py-5">
      <label htmlFor="archive-day" className="t-now">Jump to a featured date</label>
      <p id="archive-range" className="t-body mt-1 text-muted">{formatDate(first)} – {formatDate(last)}</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <input id="archive-day" type="date" name="day" required min={first} max={last}
          aria-describedby={error ? "archive-range archive-error" : "archive-range"}
          aria-invalid={!!error} onChange={() => setError("")}
          className="min-h-11 min-w-0 rounded border border-muted bg-page px-3 text-base text-ink scheme-dark" />
        <button type="submit" className={button}>Go</button>
        {surprises.length > 0 && (
          <button type="button" className={button + " sm:ml-auto"}
            onClick={() => openPick(surpriseDay(surprises))}>
            Surprise me
          </button>
        )}
      </div>
      {error && <p id="archive-error" role="alert" className="t-body mt-3 text-accent">{error}</p>}
    </form>
  );
}
