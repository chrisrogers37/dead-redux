import { describe, expect, it } from "vitest";
import shows from "../../../data/shows.json";
import schedule from "../../../data/pick-schedule.json";
import { COLISEUM_SCENE, OAKLAND_SCENE, venueScene } from "../venue-scenes";
import {
  AISLE_HALF, AISLE_STEP, AISLE_WALK_HALF, BOWL, WALK_RIM, bowlCoordinates, bowlPoint, coliseumHeight, coliseumWalks, confineColiseum, worldPoint,
} from "../../../public/world/coliseum-layout.js";
import { confineCamera, markerPlacement, pathOptions } from "../../../public/world/coliseum-world.js";
import { reachOver } from "../../../public/world/avatar.js";
import { buildPath, buildWalkLine, layout } from "../../../public/world/path.js";

const soundcheck = "1994-02-24";
const stadium = ["1974-06-08", "1976-10-09", "1976-10-10", "1987-07-24", "1989-05-27"];
const oakland = "Oakland, CA, USA";

describe("Oakland Coliseum venue identity", () => {
  it("covers 66 concerts, 67 rotation slots and 12 opening slots including the soundcheck", () => {
    const matches = shows.filter((show) => venueScene(show) === COLISEUM_SCENE);
    const arena = new Set(matches.map(({ date }) => date));
    expect(arena.size).toBe(67);
    expect(matches).toHaveLength(67);
    expect(matches.filter(({ date }) => date !== soundcheck)).toHaveLength(66);
    expect(arena.has(soundcheck)).toBe(true);
    expect(schedule.rotation.filter((date) => arena.has(date))).toHaveLength(67);
    expect(Object.entries(schedule.openingPicks).filter(([, date]) => arena.has(date))).toHaveLength(12);
    expect(schedule.openingPicks["2026-07-04"]).toBe(soundcheck);
  });

  it.each(stadium)("keeps the %s stadium date out of the arena", (date) => {
    const show = shows.find((s) => s.date === date);
    expect(show?.location).toBe(oakland);
    expect(venueScene(show!)).toBeUndefined();
    expect(venueScene({ venue: "Oakland-Alameda County Coliseum", location: oakland, date })).toBeUndefined();
    expect(schedule.rotation).toContain(date);
  });

  it("requires the verified Oakland date and label, separately from the Kaiser match", () => {
    const show = { venue: "Oakland Coliseum Arena", location: oakland, date: "1987-12-31" };
    expect(venueScene(show)).toBe(COLISEUM_SCENE);
    expect(venueScene({ ...show, date: "1987-12-29" })).toBeUndefined();
    expect(venueScene({ ...show, location: "Los Angeles, CA, USA" })).toBeUndefined();
    expect(venueScene({ venue: "Oakland County Coliseum*", location: "Oakland, CA", date: "1994-02-25" })).toBeUndefined();
    expect(venueScene({ venue: "Henry J. Kaiser Convention Center", location: oakland, date: "1985-09-10" })).toBe(OAKLAND_SCENE);
  });
});

function atBowl(radius: number, angle: number) {
  const [side, , depth] = bowlPoint(radius, angle, 0);
  return worldPoint(side, depth);
}

describe("Oakland Coliseum aisle and ride", () => {
  it.each([-2 * AISLE_STEP, 0, 2 * AISLE_STEP])("joins the upper bowl to the floor at %s radians", (angle) => {
    let previous = BOWL.upperY;
    for (let radius = WALK_RIM; radius >= 0.66; radius -= 0.003) {
      const { x, z } = atBowl(radius, angle);
      expect(coliseumWalks(x, z)).toBe(true);
      const y = coliseumHeight(x, z);
      expect(y).toBeLessThanOrEqual(previous + 1e-8);
      expect(previous - y).toBeLessThan(0.1);
      previous = y;
    }
    expect(previous).toBe(BOWL.floor);
    const seat = atBowl(1.45, angle + AISLE_STEP / 2);
    expect(coliseumWalks(seat.x, seat.z)).toBe(false);
    confineColiseum(seat);
    expect(coliseumWalks(seat.x, seat.z)).toBe(true);
  });

  it("keeps an outward-facing bear and its camera inside the gallery wall", () => {
    const edge = atBowl(WALK_RIM, Math.PI / 2);
    const wall = atBowl(BOWL.galleryWall - 0.001, Math.PI / 2);
    expect(Math.hypot(wall.x - edge.x, wall.z - edge.z)).toBeGreaterThan(reachOver(0, 4.9));

    const camera = { ...atBowl(2, Math.PI / 2), y: 17.5 };
    confineCamera(camera);
    expect(bowlCoordinates(camera.x, camera.z).radius).toBeLessThan(BOWL.galleryWall - 0.02);
    expect(camera.y).toBeGreaterThan(BOWL.upperY);

    const aisleEdge = atBowl(1.088, AISLE_WALK_HALF);
    const rail = atBowl(1.088, AISLE_HALF + 0.014);
    expect(Math.hypot(rail.x - aisleEdge.x, rail.z - aisleEdge.z)).toBeGreaterThan(reachOver(0, 0.75));
  });

  it("keeps the visitor's paws clear of seating beside each level aisle", () => {
    const angle = 7 * AISLE_STEP / 2;
    for (const [walkRadius, riser] of [[0.977, 1], [BOWL.crossEnd - 0.013, BOWL.crossEnd],
      [BOWL.upperEnd + 0.013, BOWL.upperEnd]]) {
      const point = atBowl(walkRadius, angle);
      const edge = atBowl(riser, angle);
      confineColiseum(point);
      expect(Math.hypot(edge.x - point.x, edge.z - point.z)).toBeGreaterThan(reachOver(0, 0.75));
    }
  });

  it("fits all four plaque corners inside the gallery and cross aisle", () => {
    for (const angle of [-1.04, -0.4, 0, 0.39, 0.91]) {
      for (const [from, to] of [[BOWL.lowerEnd, BOWL.crossEnd], [BOWL.upperEnd, BOWL.galleryWall]]) {
        const { x, z, tangent } = markerPlacement(atBowl(from + 0.01, angle));
        for (const across of [-1.7, 1.7]) for (const along of [-0.775, 0.775]) {
          const point = bowlCoordinates(x - across * tangent.z + along * tangent.x,
            z + across * tangent.x + along * tangent.z);
          expect(point.radius).toBeGreaterThan(from);
          expect(point.radius).toBeLessThan(to);
        }
      }
    }
  });

  it("keeps each plaque on one incline before the grade changes at either end", () => {
    for (const angle of [0, AISLE_STEP, -2 * AISLE_STEP, 3 * AISLE_STEP]) {
      for (const [foot, landing] of [[1, BOWL.lowerEnd], [BOWL.crossEnd, BOWL.upperEnd]]) {
        for (const radius of [foot + 0.001, landing - 0.001]) {
          const { x, z, tangent } = markerPlacement(atBowl(radius, angle));
          const corners = [[-1.7, 0.775], [-1.7, -0.775], [1.7, -0.775], [1.7, 0.775]]
            .map(([across, along]) => {
              const px = x - across * tangent.z + along * tangent.x;
              const pz = z + across * tangent.x + along * tangent.z;
              const corner = bowlCoordinates(px, pz);
              expect(corner.radius).toBeGreaterThan(foot);
              expect(corner.radius).toBeLessThan(landing);
              return { x: px, z: pz, y: coliseumHeight(px, pz) + 0.13 };
            });
          for (const [a, b, c] of [[corners[0], corners[1], corners[2]], [corners[0], corners[2], corners[3]]]) {
            for (const weights of [[0.25, 0.25, 0.5], [0.5, 0.25, 0.25], [0.25, 0.5, 0.25]]) {
              const mix = (key: "x" | "y" | "z") => a[key] * weights[0] + b[key] * weights[1] + c[key] * weights[2];
              expect(mix("y") - coliseumHeight(mix("x"), mix("z"))).toBeGreaterThan(0.09);
            }
          }
        }
      }
    }
  });

  it("pins the second set, Drums and Space to the bowl and completes the loop on walkable ground", () => {
    const path = buildPath(pathOptions);
    const line = buildWalkLine(path, 0, 4.5, 0);
    const tracks = ["Jack Straw", "Deal", "China Cat Sunflower", "Drums", "Space", "Box of Rain"]
      .map((title) => ({ title, duration: 300 }));
    const cues = layout(tracks, 2, path);
    expect(path.at(cues[0]).y).toBe(BOWL.floor);
    for (const i of [2, 3, 4]) expect(path.at(cues[i]).y).toBeCloseTo(BOWL.upperY, 1);
    expect(path.at(cues[6]).y).toBe(BOWL.floor);
    for (let distance = 0; distance < line.length; distance += 0.25) {
      const point = line.at(distance);
      expect(coliseumWalks(point.x, point.z)).toBe(true);
      expect(point.y).toBeCloseTo(coliseumHeight(point.x, point.z), 1);
    }
  });
});
