import { describe, expect, it } from "vitest";
import { buildPath, buildWalkLine, layout } from "../../../public/world/path.js";

const points = [[12, 6], [24, 6], [24, 19], [12, 19]];
const ground = (x: number, z: number) => x * 0.02 + z * 0.15;

describe("a venue's setlist path", () => {
  it("follows venue points and samples the same ground for songs and bears", () => {
    const path = buildPath({ points, ground, pins: [1, 2, 3] });
    const start = path.at(0);
    expect(start.toArray()).toEqual([12, ground(12, 6), 6]);
    const line = buildWalkLine(path, 0, 4.5, 0);
    const halfway = line.at(line.dOf(0.5));
    expect(halfway.y).toBe(ground(halfway.x, halfway.z));
    expect(halfway.distanceTo(path.at(0.5))).toBeLessThan(0.1);
  });

  it("pins the set opener, Drums, and Space to venue-defined stops", () => {
    const path = buildPath({ points, ground, pins: [1, 2, 3] });
    const tracks = ["Intro", "Jack Straw", "Drums", "Space"].map((title) => ({ title, duration: 60 }));
    expect(layout(tracks, 1, path)).toEqual([0, path.pointU(1), path.pointU(2), path.pointU(3), 1]);
  });
});
