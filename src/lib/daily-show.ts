import showCatalog from "../../data/shows.json";
import pickSchedule from "../../data/pick-schedule.json";
import { formatDate } from "./format";
import { showDateFor, type PickSchedule } from "./pick-schedule";
import type { ShowSummary } from "./types";

const shows: ShowSummary[] = showCatalog as ShowSummary[];
const showsByDate = new Map(shows.map((show) => [show.date, show]));
const schedule: PickSchedule = pickSchedule;
const skipped = new Set(schedule.skipped.map(({ show }) => show));

/** A catalog date identifies a concert, never a day in the site's schedule. */
export function catalogConcert(date: string): ShowSummary | undefined {
  return isValidDateStr(date) ? showsByDate.get(date) : undefined;
}

export function concertsOnThisDay(today: string): ShowSummary[] {
  if (!isValidDateStr(today)) return [];
  return [...showsByDate.values()].filter(({ date }) =>
    date < today && date.slice(5) === today.slice(5) && isValidDateStr(date)
  ).sort((a, b) => b.date.localeCompare(a.date));
}

/** A candidate for discovery, not a guarantee that the live recording will load. */
export function hasRecording(show: ShowSummary): boolean {
  return isValidDateStr(show.date) && show.sourceCount > 0 && !skipped.has(show.date);
}

/**
 * Get the show featured on a date.
 * Everyone visiting on the same day sees the same show, and a date keeps its
 * show for good.
 *
 * @param dateStr - ISO date string "YYYY-MM-DD".
 */
export function getDailyShow(dateStr: string): ShowSummary {
  const showDate = showDateFor(schedule, dateStr);
  const show = showsByDate.get(showDate);
  if (!show) {
    throw new Error(`${showDate} is in data/pick-schedule.json but not in data/shows.json`);
  }
  return show;
}

/**
 * How a featured day names its show, in its page's title and description and in the feed: "Rich Stadium — 1986-07-04", and
 * "Featured on October 20, 2026: Rich Stadium, Buffalo, NY, USA, July 4, 1986".
 *
 * @param dateStr - The featured day, ISO date string "YYYY-MM-DD".
 */
export function describeDay(dateStr: string): { title: string; description: string } {
  const show = getDailyShow(dateStr);
  return {
    title: `${show.venue} — ${show.date}`,
    description: `Featured on ${formatDate(dateStr)}: ${show.venue}, ${show.location}, ${formatDate(show.date)}`,
  };
}

/**
 * Check if a date string is a real calendar date, written YYYY-MM-DD. Date.parse alone rolls a day the month does not have into the
 * next month (1986-02-30 becomes March 2), so the date it parses must also read back as the same string. The map schema's isShowDate
 * (public/world/maps.js) holds the same rule for the world's side.
 */
export function isValidDateStr(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const time = Date.parse(dateStr);
  return !isNaN(time) && new Date(time).toISOString().slice(0, 10) === dateStr;
}

/**
 * Check if a date string is the date of a show in the catalog.
 */
export function isCatalogShow(dateStr: string): boolean {
  return showsByDate.has(dateStr);
}

/**
 * Get the total number of shows in the catalog.
 */
export function getShowCount(): number {
  return shows.length;
}
