import { describe, expect, it } from "vitest";
import shows from "../../../data/shows.json";
import schedule from "../../../data/pick-schedule.json";
import { OAKLAND_SCENE, venueScene } from "../venue-scenes";
import {
  confineOakland, oaklandCoordinates, oaklandHeight, oaklandPoint, oaklandWalks, ROOM,
} from "../../../public/world/oakland-layout.js";
import { pathOptions } from "../../../public/world/oakland-world.js";
import { buildPath, buildWalkLine } from "../../../public/world/path.js";

describe("Oakland Auditorium and Kaiser", () => {
  it("covers both catalog runs and their rotation slots at the city arena", () => {
    const matches = shows.filter((show) => venueScene(show) === OAKLAND_SCENE);
    expect(matches.filter((show) => show.venue === "Oakland Auditorium Arena")).toHaveLength(22);
    expect(matches.filter((show) => show.venue === "Henry J. Kaiser Convention Center")).toHaveLength(34);
    const dates = new Set(matches.map((s) => s.date));
    expect(dates.size).toBe(56);
    expect(schedule.rotation.filter((date) => dates.has(date))).toHaveLength(56);
  });

  it.each([
    ["Oakland Coliseum Arena", "Oakland, CA, USA", "1987-12-31"],
    ["Oakland-Alameda County Coliseum Stadium", "Oakland, CA, USA", "1987-07-24"],
    ["Oakland Auditorium Arena", "Oakland, CA, USA", "1983-01-01"],
    ["Henry J. Kaiser Convention Center", "Oakland, CA, USA", "1989-02-08"],
    ["Henry J. Kaiser Convention Center", "San Francisco, CA, USA", "1985-09-10"],
  ])("keeps %s in %s on %s outside the map", (venue, location, date) => {
    expect(venueScene({ venue, location, date })).toBeUndefined();
  });

  it.each([-1, 1])("joins the floor, ramp and gallery on side %s", (side) => {
    const ramp = side * (ROOM.rampIn + ROOM.rampOut) / 2;
    const first = ROOM.rampFoot - 2;
    const last = ROOM.rampTop + 3;
    let previous = ROOM.floor;
    for (let depth = first; depth <= last; depth += 0.25) {
      const { x, z } = oaklandPoint(ramp, depth);
      expect(oaklandWalks(x, z)).toBe(true);
      const y = oaklandHeight(x, z);
      expect(y).toBeGreaterThanOrEqual(previous - 1e-8);
      expect(y - previous).toBeLessThan(0.065);
      previous = y;
    }
    const gallery = oaklandPoint(0, last);
    expect(oaklandWalks(gallery.x, gallery.z)).toBe(true);
    expect(oaklandHeight(gallery.x, gallery.z)).toBe(ROOM.balcony);

    const acrossRail = oaklandPoint(side * (ROOM.rampIn - 0.3), (ROOM.rampFoot + ROOM.rampTop) / 2);
    expect(oaklandWalks(acrossRail.x, acrossRail.z)).toBe(false);
    confineOakland(acrossRail);
    expect(oaklandWalks(acrossRail.x, acrossRail.z)).toBe(true);
  });

  it("keeps the complete ride loop on the walkable surface through both ramps", () => {
    const path = buildPath(pathOptions);
    const line = buildWalkLine(path, 0, 4.5, 0);
    const climbed = new Set<number>();
    for (let distance = 0; distance < line.length; distance += 0.25) {
      const point = line.at(distance);
      expect(oaklandWalks(point.x, point.z)).toBe(true);
      expect(point.y).toBeCloseTo(oaklandHeight(point.x, point.z), 1);
      if (point.y > ROOM.floor + 2 && point.y < ROOM.balcony - 2) {
        climbed.add(Math.sign(oaklandCoordinates(point.x, point.z).side));
      }
    }
    expect(climbed).toEqual(new Set([-1, 1]));
    expect(path.at(path.pointU(pathOptions.pins[1])).y).toBe(ROOM.balcony);
  });
});
