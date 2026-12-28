"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { featuredNeighbors } from "@/lib/featured-days";
import { formatDate } from "@/lib/format";

type Neighbors = ReturnType<typeof featuredNeighbors>;
const Days = createContext<Neighbors>(null);

/** Use Details when there is a player. Otherwise leave the links beside the phone's stick. */
export function FeaturedDays({ neighbors, hasPlayer, children }: {
  neighbors: Neighbors;
  hasPlayer: boolean;
  children: ReactNode;
}) {
  return (
    <Days.Provider value={neighbors}>
      {children}
      {!hasPlayer && <FeaturedDayLinks standalone />}
    </Days.Provider>
  );
}

export function FeaturedDayLinks({ standalone = false }: { standalone?: boolean }) {
  const days = useContext(Days);
  if (!days?.previous && !days?.next) return null;
  const layout = standalone
    ? "hud bottom-6 left-3 flex gap-2 max-lg:flex-col sm:left-6"
    : "flex flex-wrap justify-between gap-3 border-y border-line py-2";
  const compact = standalone ? "max-lg:sr-only" : "";
  const link = "t-body flex min-h-11 flex-col justify-center text-accent underline" +
    (standalone ? " rounded bg-page/90 px-2 py-1" : "");
  return (
    <nav aria-label="Featured days" className={layout}>
      {days.previous && (
        <a href={`/${days.previous}`} rel="prev" className={link}>
          <span>Previous<span className={compact}> featured day</span></span>
          <time className={`t-row text-muted ${compact}`} dateTime={days.previous}>{formatDate(days.previous)}</time>
        </a>
      )}
      {days.next && (
        <a href={`/${days.next}`} rel="next" className={link}>
          <span>Next<span className={compact}> featured day</span></span>
          <time className={`t-row text-muted ${compact}`} dateTime={days.next}>{formatDate(days.next)}</time>
        </a>
      )}
    </nav>
  );
}
