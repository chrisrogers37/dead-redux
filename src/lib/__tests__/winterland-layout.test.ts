import { describe, expect, it } from "vitest";
// @ts-expect-error -- three ships no types
import { CatmullRomCurve3, Vector3 } from "three";
import { FACING, STAGE } from "../../../public/world/ground.js";
import {
  confineWinterland,
  WINTERLAND_ENTRY,
  WINTERLAND_LOOP,
  WINTERLAND_PINS,
  winterlandCoordinates,
  winterlandHeight,
  winterlandPoint,
  winterlandWalks,
} from "../../../public/world/winterland-layout.js";

function walks(side: number, depth: number, margin = 0) {
  const { x, z } = winterlandPoint(side, depth);
  return winterlandWalks(x, z, margin);
}

function height(side: number, depth: number) {
  const { x, z } = winterlandPoint(side, depth);
  return winterlandHeight(x, z);
}

describe("Winterland layout", () => {
  it("places the room in the stage's world frame", () => {
    expect(winterlandPoint(0, 0)).toEqual({ x: STAGE[0], z: STAGE[1] });
    const front = winterlandPoint(0, 10);
    expect(front.x - STAGE[0]).toBeCloseTo(10 * Math.sin(FACING));
    expect(front.z - STAGE[1]).toBeCloseTo(10 * Math.cos(FACING));
    const { x, z } = winterlandPoint(-21, 63);
    const local = winterlandCoordinates(x, z);
    expect(local.side).toBeCloseTo(-21);
    expect(local.depth).toBeCloseTo(63);
  });

  it("writes transforms into a supplied scratch object", () => {
    const point = { x: NaN, z: NaN };
    const coordinates = { side: NaN, depth: NaN };
    expect(winterlandPoint(-11, 43, point)).toBe(point);
    expect(winterlandCoordinates(point.x, point.z, coordinates)).toBe(coordinates);
    expect(coordinates.side).toBeCloseTo(-11);
    expect(coordinates.depth).toBeCloseTo(43);
  });

  it("keeps the main floor, both climbs, and gallery connected at the specified heights", () => {
    for (const side of [-24, 24]) {
      expect(height(side, 43 - 0.001)).toBeCloseTo(2.5, 4);
      expect(height(side, 43)).toBeCloseTo(2.5);
      expect(height(side, 52)).toBeCloseTo(6.9);
      expect(height(side, 61 - 0.001)).toBeCloseTo(11.3, 3);
      expect(height(side, 61)).toBeCloseTo(11.3);
    }
    expect(height(0, 52)).toBeCloseTo(2.5);
    expect(height(0, 66)).toBeCloseTo(11.3);
  });

  it("measures clearance to the union boundary across floor, ramp, and gallery joins", () => {
    for (const side of [-24, 24]) {
      expect(walks(side, 43, 2)).toBe(true);
      expect(walks(side, 61, 2)).toBe(true);
    }
    expect(walks(0, 43, 4)).toBe(true);
    expect(walks(19, 42, 1.01)).toBe(false);
    expect(walks(21, 62, 1.4)).toBe(true);
    expect(walks(21, 62, 1.42)).toBe(false);
    expect(walks(18, 48)).toBe(false);
    expect(walks(0, 58)).toBe(false);
    expect(walks(29, 52)).toBe(true);
    expect(walks(29.01, 52)).toBe(false);
    expect(walks(0, -6.01)).toBe(false);
    expect(walks(0, 73.01)).toBe(false);
  });

  it.each([
    [18, 47, 17, 47],
    [-19, 48, -20, 48],
    [0, 59, 0, 61],
    [31, 58, 29, 58],
    [31, 76, 29, 73],
    [24, 43, 24, 43],
  ])("projects (%s, %s) to the nearest walk surface (%s, %s)", (side, depth, targetSide, targetDepth) => {
    const pose = { ...winterlandPoint(side, depth), heading: 2 };
    const result = confineWinterland(pose);
    expect(result).toBe(pose);
    expect(pose.heading).toBe(2);
    expect(winterlandWalks(pose.x, pose.z)).toBe(true);
    const local = winterlandCoordinates(pose.x, pose.z);
    expect(local.side).toBeCloseTo(targetSide);
    expect(local.depth).toBeCloseTo(targetDepth);
  });

  it("starts at center floor facing the stage", () => {
    const { x, z, heading } = WINTERLAND_ENTRY;
    const local = winterlandCoordinates(x, z);
    expect(local.side).toBeCloseTo(0);
    expect(local.depth).toBeGreaterThan(35);
    expect(winterlandWalks(x, z, 2)).toBe(true);
    expect(winterlandHeight(x, z)).toBeCloseTo(2.5);
    expect(heading).toBeCloseTo(Math.atan2(x - STAGE[0], z - STAGE[1]));
  });

  it("routes the ride up and down the aisles with room for the stage and both rails", () => {
    const curve = new CatmullRomCurve3(
      WINTERLAND_LOOP.map(([x, z]: number[]) => new Vector3(x, 0, z)),
      true, "catmullrom", 0.5,
    );
    const climbs = new Set<number>();
    for (let i = 0; i <= 2000; i++) {
      const { x, z } = curve.getPoint(i / 2000);
      expect(winterlandWalks(x, z, 2)).toBe(true);
      expect(Math.hypot(x - STAGE[0], z - STAGE[1])).toBeGreaterThanOrEqual(15);
      const { side, depth } = winterlandCoordinates(x, z);
      if (depth > 43 && depth < 61) {
        expect(Math.abs(side)).toBeGreaterThanOrEqual(22);
        expect(Math.abs(side)).toBeLessThanOrEqual(27);
        if (depth > 51 && depth < 53) climbs.add(Math.sign(side));
      }
    }
    expect(climbs).toEqual(new Set([1, -1]));
    const [set2, drums, space] = WINTERLAND_PINS;
    expect(set2).toBeGreaterThan(0);
    expect(drums).toBeGreaterThan(set2);
    expect(space).toBeGreaterThan(drums);
    expect(space).toBeLessThan(WINTERLAND_LOOP.length);
    const [x, z] = WINTERLAND_LOOP[set2];
    expect(winterlandHeight(x, z)).toBeCloseTo(11.3);
  });
});
