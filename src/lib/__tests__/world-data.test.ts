import { describe, expect, it } from "vitest";
import catalog from "../../../data/shows.json";
import schedule from "../../../data/pick-schedule.json";
import { worldData } from "../../components/world/data";
import { getDailyShow } from "../daily-show";
import type { DerivedSets, ShowSummary, Source } from "../types";

// The best source's archive identifier, its id and its uuid are three different values, so a field read in place of the identifier shows.
const IDENTIFIER = "gd77-05-08.sbd.hicks.4982.sbeok.shnf";
const FEATURED = "2026-02-16";

const show: ShowSummary = {
  date: "1977-05-08",
  venue: "Barton Hall, Cornell University",
  location: "Ithaca, NY, USA",
  avgRating: 9,
  sourceCount: 1,
  hasSoundboard: true,
};

const source: Source = {
  id: 7,
  uuid: "uuid-of-the-source",
  upstreamIdentifier: IDENTIFIER,
  isSoundboard: true,
  isRemaster: false,
  avgRating: 8,
  avgRatingWeighted: 8,
  duration: 0,
  numReviews: 1,
  flacType: "Flac16Bit",
  description: null,
  taperNotes: null,
  source: null,
  taper: null,
  lineage: null,
  transferrer: null,
  unlabeled: false,
  sets: [],
};

const NO_SETS: DerivedSets = { set2Start: null, encoreStart: null };

describe("worldData", () => {
  it("names the show's map by the best source's archive identifier, not by its id or uuid", () => {
    expect(worldData(FEATURED, show, source, [], NO_SETS).identifier).toBe(IDENTIFIER);
  });

  it.each([
    ["2026-11-24", "1969-04-17", "quadrangle-v1"],
    ["2026-10-20", "1986-07-04", "summer-stadium-v1"],
    ["2028-01-31", "1993-06-13", "summer-stadium-v1"],
    ["2026-11-23", "1991-09-10", "msg-interior-v1"],
    ["2026-11-30", "1991-09-12", "msg-interior-v1"],
    ["2026-12-07", "1987-09-18", "msg-interior-v1"],
    ["2026-11-09", "1979-08-12", "red-rocks-v2"],
    ["2026-07-10", "1993-08-27", "shoreline-v1"],
    ["2029-04-10", "1991-08-16", "shoreline-v1"],
    ["2026-10-05", "1985-09-07", "red-rocks-v2"],
    ["2026-12-04", "1995-03-22", "charlotte-coliseum-v1"],
    ["2026-03-09", "1992-06-17", "charlotte-coliseum-v1"],
  ])("selects scenery for the venue on %s", (day, date, scene) => {
    const concert = getDailyShow(day);
    expect(concert.date).toBe(date);
    expect(worldData(day, concert, null, [], NO_SETS).scene).toBe(scene);
    expect(worldData(FEATURED, concert, null, [], NO_SETS).scene).toBe(scene);
  });

  it("leaves the original Charlotte Coliseum and unrelated venues on the standard island", () => {
    const day = "2027-01-14", concert = getDailyShow(day);
    expect(concert).toMatchObject({ date: "1984-10-05", venue: "Charlotte Coliseum" });
    expect(worldData(day, concert, null, [], NO_SETS)).not.toHaveProperty("scene");
    expect(worldData(FEATURED, show, null, [], NO_SETS)).not.toHaveProperty("scene");
    const sameName = { ...getDailyShow("2026-11-30"), location: "New York, TX, USA" };
    expect(worldData(FEATURED, sameName, null, [], NO_SETS)).not.toHaveProperty("scene");
  });

  it("uses the indoor scene for exactly the New York Garden's catalog shows", () => {
    const garden = catalog.filter(({ venue, location }) => venue === "Madison Square Garden" && location === "New York, NY, USA");
    const indoors = catalog.filter((concert) => worldData(FEATURED, concert, null, [], NO_SETS).scene === "msg-interior-v1");
    expect(garden.length).toBeGreaterThan(5);
    expect(indoors).toEqual(garden);
  });

  it.each([
    ["Winterland Arena", "San Francisco, CA, USA", "winterland-interior-v1", 50],
    ["Red Rocks Amphitheatre", "Morrison, CO, USA", "red-rocks-v2", 20],
  ])("selects the full playable world for the verified %s catalog dates", (venue, location, scene, count) => {
    const matches = catalog.filter((concert) => worldData(FEATURED, concert, null, [], NO_SETS).scene === scene);
    expect(matches).toHaveLength(count);
    expect(matches.every((concert) => concert.venue === venue && concert.location === location)).toBe(true);
  });

  it("matches both Shoreline spellings for 39 Mountain View dates and 39 rotation slots", () => {
    const sceneOf = (concert: ShowSummary) => worldData(FEATURED, concert, null, [], NO_SETS).scene;
    const matches = catalog.filter((concert) => sceneOf(concert) === "shoreline-v1");
    const dates = new Set(matches.map((concert) => concert.date));
    expect(dates.size).toBe(39);
    expect(schedule.rotation.filter((date) => dates.has(date))).toHaveLength(39);
    expect(matches.every((concert) => concert.location === "Mountain View, CA, USA")).toBe(true);
    expect(new Set(matches.map((concert) => concert.venue))).toEqual(new Set(["Shoreline Amphitheatre", "Shoreline Amphitheater"]));
    expect(sceneOf({ ...matches[0], location: "Palo Alto, CA, USA" })).toBeUndefined();
    expect(sceneOf({ ...matches[0], date: "1986-06-28" })).toBeUndefined();
  });

  it("leaves Winterland's post-closure catalog entry on the default map", () => {
    const record = catalog.find((concert) => concert.date === "1979-12-29")!;
    expect(record.venue).toBe("Winterland Arena");
    expect(worldData(FEATURED, record, null, [], NO_SETS).scene).toBeUndefined();
    expect(worldData(FEATURED, { ...record, location: "San Francisco, CA, USA" }, null, [], NO_SETS).scene).toBeUndefined();
  });

  it("has no identifier, null, for a show with no recording", () => {
    expect(worldData(FEATURED, show, null, [], NO_SETS).identifier).toBeNull();
  });
});
