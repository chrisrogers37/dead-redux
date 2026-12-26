"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { featuredNeighbors } from "@/lib/featured-days";
import { formatDate } from "@/lib/format";

type Neighbors = ReturnType<typeof featuredNeighbors>;
const Days = createContext<Neighbors>(null);

/** Carry only the two resolved dates from the server page to the player's Details panel. */
export function FeaturedDays({ neighbors, children }: { neighbors: Neighbors; children: ReactNode }) {
  return <Days.Provider value={neighbors}>{children}</Days.Provider>;
}

export function FeaturedDayLinks() {
  const days = useContext(Days);
  if (!days?.previous && !days?.next) return null;
  const link = "t-body flex min-h-11 flex-col justify-center text-accent underline";
  return (
    <nav aria-label="Featured days" className="flex flex-wrap justify-between gap-3 border-y border-line py-2">
      {days.previous && (
        <a href={`/${days.previous}`} rel="prev" className={link}>
          Previous featured day
          <time className="t-row text-muted" dateTime={days.previous}>{formatDate(days.previous)}</time>
        </a>
      )}
      {days.next && (
        <a href={`/${days.next}`} rel="next" className={link}>
          Next featured day
          <time className="t-row text-muted" dateTime={days.next}>{formatDate(days.next)}</time>
        </a>
      )}
    </nav>
  );
}
