import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { normalizeDiscoveryName, type MapIndex, type MappedTrack } from "@/lib/archive-discovery";
import { isPlaceholderTitle, stripTrackNumber } from "@/lib/format";

function mapTracks(json: unknown, show: string): MappedTrack[] {
  if (!json || typeof json !== "object" || !("v" in json) || json.v !== 1
    || !("show" in json) || json.show !== show
    || !("playing" in json) || typeof json.playing !== "string" || !json.playing.trim()
    || !("tracks" in json) || !Array.isArray(json.tracks)) return [];

  const tracks: MappedTrack[] = [];
  const candidates: unknown[] = json.tracks;
  for (const track of candidates) {
    if (!track || typeof track !== "object" || !("title" in track) || typeof track.title !== "string"
      || !("playingDuration" in track) || typeof track.playingDuration !== "number"
      || !Number.isFinite(track.playingDuration) || track.playingDuration <= 0) continue;
    const title = stripTrackNumber(track.title.trim()).replace(/\s*(?:[-=]*>|→)+\s*$/u, "").trim();
    const searchName = normalizeDiscoveryName(title);
    if (!searchName || isPlaceholderTitle(title)) continue;
    tracks.push({ title, searchName });
  }
  return tracks;
}

export async function loadMapIndex(directory: string): Promise<MapIndex> {
  const index = new Map<string, MappedTrack[]>();
  const files = await readdir(directory);
  for (const file of files) {
    if (!/^\d{4}-\d{2}-\d{2}\.json$/.test(file)) continue;
    try {
      const show = file.slice(0, -5);
      const tracks = mapTracks(JSON.parse(await readFile(join(directory, file), "utf8")), show);
      if (tracks.length > 0) index.set(show, tracks);
    } catch {
      // A missing or malformed map leaves this concert available for catalog filters.
    }
  }
  return index;
}

let productionIndex: Promise<MapIndex> | undefined;

function unavailableIndex(error: unknown): MapIndex {
  console.warn("Could not load archive song index", error);
  return new Map();
}

/** Loaded by the discover server route only when it receives a song query. */
export function getMapIndex(): Promise<MapIndex> {
  const directory = join(process.cwd(), "public", "maps");
  if (process.env.NODE_ENV !== "production") return loadMapIndex(directory).catch(unavailableIndex);
  return productionIndex ??= loadMapIndex(directory).catch((error: unknown) => {
    productionIndex = undefined;
    return unavailableIndex(error);
  });
}
