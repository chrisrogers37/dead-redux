import { flatten } from "./queue";
import { pickBestSource } from "./relisten";
import type { Source, Track } from "./types";

export interface ListeningMoment {
  source: string;
  index: number;
  file: string;
  title: string;
  duration: number;
  seconds: number;
}

const VERSION = 1;
const MAX_BYTES = 2048;
const MAX_DURATION = 86400;
const MAX_INDEX = 1023;
const SOURCE_ID = /^[a-z0-9][a-z0-9._-]{0,99}$/i;
const UNSAFE_TEXT = /[\u0000-\u001f\u007f\uD800-\uDFFF]/u;
const encoder = new TextEncoder();

function textFits(value: unknown, limit: number): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= limit
    && !UNSAFE_TEXT.test(value) && encoder.encode(value).length <= limit;
}

function fileFits(value: unknown): value is string {
  return textFits(value, 1024) && !value.includes("\\")
    && value.split("/").every((part) => part && part !== "." && part !== "..");
}

/** The decoded relative filename within an Archive recording, including any subdirectory. */
export function archiveFileIdentity(source: string, url: string | undefined): string | null {
  if (!SOURCE_ID.test(source) || typeof url !== "string" || url !== url.trim() || UNSAFE_TEXT.test(url)
    || url.includes("\\")) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.port || parsed.search || parsed.hash
      || !(parsed.hostname === "archive.org" || parsed.hostname.endsWith(".archive.org"))) return null;
    // Decode each segment exactly once so encoded path separators never alias a different file.
    const [, kind, item, ...segments] = parsed.pathname.split("/").map(decodeURIComponent);
    if (kind !== "download" || item !== source || segments.some((part) => part.includes("/"))) return null;
    const file = segments.join("/");
    return fileFits(file) ? file : null;
  } catch {
    return null;
  }
}

/** Accept a single bounded query value from the dated route. */
export function parseMoment(query: string | string[] | undefined): ListeningMoment | null {
  if (typeof query !== "string" || query.length > MAX_BYTES || encoder.encode(query).length > MAX_BYTES) return null;
  let tuple: unknown;
  try {
    tuple = JSON.parse(query);
  } catch {
    return null;
  }
  if (!Array.isArray(tuple) || tuple.length !== 7 || tuple[0] !== VERSION) return null;
  const [, source, index, file, title, duration, seconds] = tuple;
  if (typeof source !== "string" || !SOURCE_ID.test(source)
    || !Number.isInteger(index) || index < 0 || index > MAX_INDEX
    || !fileFits(file) || !textFits(title, 512) || !title.trim()
    || !Number.isFinite(duration) || duration <= 0 || duration > MAX_DURATION
    || !Number.isInteger(seconds) || seconds < 0 || seconds >= duration) return null;
  return { source, index, file, title, duration, seconds };
}

function momentQuery({ source, index, file, title, duration, seconds }: ListeningMoment): string {
  return JSON.stringify([VERSION, source, index, file, title, duration, seconds]);
}

/** Build a dated moment link from authoring data or a verified live track. */
export function momentPath(featuredDate: string, moment: ListeningMoment): string {
  const query = momentQuery(moment);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(featuredDate) || !parseMoment(query)) {
    throw new RangeError("Invalid listening moment");
  }
  return `/${featuredDate}?${new URLSearchParams({ moment: query })}`;
}

function uniqueFileIndex(tracks: Track[], source: string, file: string, hint: number): number | null {
  const hinted = archiveFileIdentity(source, tracks[hint]?.mp3Url) === file;
  let match = hinted ? hint : null;
  for (let index = 0; index < tracks.length; index++) {
    if (hinted && index === hint) continue;
    if (archiveFileIdentity(source, tracks[index].mp3Url) !== file) continue;
    if (match !== null) return null;
    match = index;
  }
  return match;
}

/** Author a moment only where the current queue identifies its file once. */
export function makeMoment(source: string, tracks: Track[], index: number, elapsed: number): ListeningMoment | null {
  const track = tracks[index];
  if (!track) return null;
  const file = archiveFileIdentity(source, track.mp3Url);
  if (!file || uniqueFileIndex(tracks, source, file, index) !== index) return null;
  const moment = { source, index, file, title: track.title, duration: track.duration, seconds: Math.floor(elapsed) };
  return parseMoment(momentQuery(moment));
}

/** Resolve a link against the looked-up concert, even if its recording or queue was reordered. */
export function resolveMoment(moment: ListeningMoment, sources: Source[]) {
  const matches = sources.filter(({ upstreamIdentifier }) => upstreamIdentifier === moment.source);
  if (matches.length !== 1) return null;
  const [source] = matches;
  const tracks = flatten(source);
  const index = uniqueFileIndex(tracks, moment.source, moment.file, moment.index);
  if (index === null) return null;
  const track = tracks[index];
  if (track.title !== moment.title || !(Math.abs(track.duration - moment.duration) < 0.5)
    || moment.seconds >= track.duration) return null;
  return { source, start: { index, seconds: moment.seconds } };
}

export function selectMomentSource(sources: Source[], query: string | string[] | undefined) {
  const ordinary = pickBestSource(sources);
  const moment = parseMoment(query);
  const resolved = moment && resolveMoment(moment, sources);
  return {
    bestSource: resolved ? resolved.source : ordinary,
    momentStart: resolved ? resolved.start : null,
    momentUnavailable: query !== undefined && !resolved,
    alternateSource: resolved && resolved.source !== ordinary ? resolved.source.upstreamIdentifier : null,
  };
}
