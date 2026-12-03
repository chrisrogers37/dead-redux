import { describe, expect, it } from "vitest";
import { archiveFileIdentity, makeMoment, momentPath, parseMoment, resolveMoment, selectMomentSource } from "@/lib/moments";
import type { Source, Track } from "@/lib/types";

const day = "2026-11-24";
const sourceId = "gd1969-06-07.sbd";
const file = "Disc 2/La Peña + Bob #1%.mp3";
const encoded = file.split("/").map(encodeURIComponent).join("/");
const title = "Turn On Your Lovelight > 🎵";
const target: Track = {
  title,
  duration: 128.25,
  trackPosition: 2,
  mp3Url: `https://ia800001.us.archive.org/download/${sourceId}/${encoded}`,
  flacUrl: null,
};
const intro = { ...target, title: "Introduction", mp3Url: `https://archive.org/download/${sourceId}/intro.mp3` };
const moment = { source: sourceId, index: 1, file, title, duration: 128.25, seconds: 43 };
const tuple = [1, sourceId, 1, file, title, 128.25, 43];
const query = JSON.stringify(tuple);

function recording(upstreamIdentifier: string, tracks: Track[], isSoundboard = false): Source {
  return {
    id: 1, uuid: upstreamIdentifier, upstreamIdentifier, isSoundboard, isRemaster: false,
    avgRating: 5, avgRatingWeighted: 5, duration: 500, numReviews: 1, flacType: "",
    description: null, taperNotes: null, source: null, taper: null, lineage: null, transferrer: null, unlabeled: false,
    sets: [{ name: null, tracks }],
  };
}

describe("listening moment URLs", () => {
  it("round trips punctuation, Unicode, and the actual whole-second position", () => {
    expect(makeMoment(sourceId, [intro, target], 1, 43.9)).toEqual(moment);
    const url = new URL(momentPath(day, moment), "https://example.com");
    expect(url.pathname).toBe(`/${day}`);
    expect(url.searchParams.get("moment")).toBe(query);
    expect(parseMoment(url.searchParams.get("moment") ?? undefined)).toEqual(moment);
  });

  it("checks identifiers, offsets, field limits, tuple shape, and UTF-8 bytes", () => {
    const invalidTuples = [
      [2, ...tuple.slice(1)], tuple.slice(0, -1), [...tuple, null],
      [1, "../recording", ...tuple.slice(2)], [1, sourceId, 2 ** 32, ...tuple.slice(3)],
      [1, sourceId, 1, "../track.mp3", ...tuple.slice(4)], [1, sourceId, 1, file, "é".repeat(257), 128.25, 43],
      [...tuple.slice(0, -1), -1], [...tuple.slice(0, -1), 43.5], [...tuple.slice(0, -1), 129],
      [1, sourceId, 1, file, title, 43, 43],
    ];
    for (const bad of invalidTuples) expect(parseMoment(JSON.stringify(bad))).toBeNull();
    expect(parseMoment([query, query])).toBeNull();
    expect(parseMoment(query + " ".repeat(2048))).toBeNull();
    const byteHeavy = JSON.stringify([1, sourceId, 1, file, title, 128.25, 43, "é".repeat(1050)]);
    expect(byteHeavy.length).toBeLessThan(2048);
    expect(parseMoment(byteHeavy)).toBeNull();
    expect(makeMoment(sourceId, [intro, target], 1, Infinity)).toBeNull();
  });

  it("checks the final tuple byte limit after adding the elapsed time", () => {
    const longFile = '"'.repeat(502) + ".mp3";
    const longTrack = {
      ...target,
      title: '"'.repeat(500) + "x",
      mp3Url: `https://archive.org/download/${sourceId}/${encodeURIComponent(longFile)}`,
    };
    expect(makeMoment(sourceId, [longTrack], 0, 0)?.seconds).toBe(0);
    expect(makeMoment(sourceId, [longTrack], 0, 43)).toBeNull();
  });

  it("only identifies decoded paths beneath the exact Archive item", () => {
    expect(archiveFileIdentity(sourceId, target.mp3Url)).toBe(file);
    expect(archiveFileIdentity(sourceId, `https://archive.org/download/${sourceId}/09 Turn On Your Lovelight.mp3`))
      .toBe("09 Turn On Your Lovelight.mp3");
    for (const url of [
      target.mp3Url.replace("https:", "http:"), target.mp3Url.replace("archive.org", "archive.org.example.com"),
      target.mp3Url.replace(".archive.org", ".notarchive.org"), target.mp3Url.replace(sourceId, sourceId + "x"),
      target.mp3Url.replace(encoded, "nested%2Ftitle.mp3"), target.mp3Url.replace(encoded, "nested%5Ctitle.mp3"),
      target.mp3Url.replace(encoded, "%F0.mp3"), target.mp3Url.replace("https://", "https://guest@"),
    ]) expect(archiveFileIdentity(sourceId, url)).toBeNull();
  });

  it("matches an exact track after reordering and rejects ambiguity, changed metadata and shortened duration", () => {
    expect(resolveMoment(moment, [recording(sourceId, [target, intro])])?.start).toEqual({ index: 0, seconds: 43 });
    expect(resolveMoment(moment, [recording(sourceId, [intro, { ...target, duration: 128.74 }])])).not.toBeNull();
    expect(resolveMoment(moment, [recording(sourceId, [intro, { ...target, duration: 128.75 }])])).toBeNull();
    expect(resolveMoment({ ...moment, seconds: 128 }, [recording(sourceId, [{ ...target, duration: 128 }])])).toBeNull();
    expect(resolveMoment(moment, [recording(sourceId, [{ ...target, title: "A different title" }])])).toBeNull();
    expect(resolveMoment(moment, [recording(sourceId, [{ ...target, mp3Url: intro.mp3Url }])])).toBeNull();
    expect(resolveMoment(moment, [recording(sourceId, [target, { ...target, title: "Duplicate file" }])])).toBeNull();
    expect(makeMoment(sourceId, [target, { ...target, title: "Duplicate file" }], 0, 10)).toBeNull();
    expect(resolveMoment(moment, [recording(sourceId, [target]), recording(sourceId, [])])).toBeNull();
  });

  it("selects a looked-up alternate only for a verified moment, keeping ordinary ranking and empty lookups", () => {
    const ordinary = recording("ranked-first", [intro], true);
    const alternate = recording(sourceId, [intro, target]);
    expect(selectMomentSource([alternate, ordinary], query)).toEqual({
      bestSource: alternate, momentStart: { index: 1, seconds: 43 }, momentUnavailable: false, alternateSource: sourceId,
    });
    expect(selectMomentSource([alternate], query).alternateSource).toBeNull();
    expect(selectMomentSource([ordinary], query)).toEqual({
      bestSource: ordinary, momentStart: null, momentUnavailable: true, alternateSource: null,
    });
    expect(selectMomentSource([ordinary, alternate], [query, query]).bestSource).toBe(ordinary);
    expect(selectMomentSource([ordinary, alternate], undefined)).toEqual({
      bestSource: ordinary, momentStart: null, momentUnavailable: false, alternateSource: null,
    });
    expect(selectMomentSource([], query)).toEqual({
      bestSource: null, momentStart: null, momentUnavailable: true, alternateSource: null,
    });
  });
});
