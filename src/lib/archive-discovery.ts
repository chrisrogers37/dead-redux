import { isPlaceholderTitle } from "./format";
import type { DailyPick } from "./archive";

export const DISCOVERY_PATH = "/archive/discover";
export const ON_THIS_DAY_PATH = "/archive/on-this-day";
export const LOVELIGHT_PATH = "/archive/lovelight";
export const DISCOVERY_QUERY_LIMIT = 80;
export const DISCOVERY_PAGE_SIZE = 24;

export interface MappedTrack {
  title: string;
  searchName: string;
}

export type MapIndex = ReadonlyMap<string, readonly MappedTrack[]>;

type SearchParams = Record<string, string | string[] | undefined>;

export function normalizeDiscoveryName(name: string): string {
  // Ignore accents, spaces and punctuation. This also matches both spellings of Love Light.
  return name.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

/** The song used by both archive links and the map index, without the trailing segue mark. */
export function discoverySong(title: string): string | null {
  const song = title.replace(/\s*(?:[-=]*>|→)+\s*$/u, "").trim();
  return normalizeDiscoveryName(song) && !isPlaceholderTitle(song) ? song : null;
}

export function archiveEras(picks: DailyPick[]): string[] {
  return [...new Set(picks.map(({ show }) => show.date.slice(0, 3) + "0"))].sort();
}

function first(value: SearchParams[string]): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export function discoveryFilters(params: SearchParams, eras: string[]) {
  const song = first(params.song).slice(0, DISCOVERY_QUERY_LIMIT).trim();
  const venue = first(params.venue).slice(0, DISCOVERY_QUERY_LIMIT).trim();
  const era = first(params.era);
  const page = first(params.page);
  return {
    song,
    venue,
    era: eras.includes(era) ? era : "",
    page: /^[1-9]\d{0,8}$/.test(page) ? Number(page) : 1,
  };
}

type DiscoveryFilters = ReturnType<typeof discoveryFilters>;

export function discoverPicks(picks: DailyPick[], filters: DiscoveryFilters, maps: MapIndex) {
  const song = normalizeDiscoveryName(filters.song);
  const venue = normalizeDiscoveryName(filters.venue);
  const results = [];
  for (const pick of picks) {
    if (filters.era && !pick.show.date.startsWith(filters.era.slice(0, 3))) continue;
    if (filters.venue && (!venue || !normalizeDiscoveryName(pick.show.venue).includes(venue))) continue;
    const tracks = filters.song && song
      ? (maps.get(pick.show.date) ?? []).filter((track) => track.searchName.includes(song))
      : [];
    if (filters.song && tracks.length === 0) continue;
    results.push({ pick, titles: [...new Set(tracks.map((track) => track.title))] });
  }

  const total = results.length;
  const pages = Math.max(1, Math.ceil(total / DISCOVERY_PAGE_SIZE));
  const page = Math.min(filters.page, pages);
  const start = (page - 1) * DISCOVERY_PAGE_SIZE;
  return { total, page, pages, entries: results.slice(start, start + DISCOVERY_PAGE_SIZE) };
}

export function discoveryPath(filters: DiscoveryFilters, page: number): string {
  const params = new URLSearchParams();
  if (filters.song) params.set("song", filters.song);
  if (filters.venue) params.set("venue", filters.venue);
  if (filters.era) params.set("era", filters.era);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `${DISCOVERY_PATH}?${query}` : DISCOVERY_PATH;
}
