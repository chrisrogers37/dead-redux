import { describe, expect, it } from "vitest";
// @ts-expect-error -- three ships no types
import { CatmullRomCurve3, Vector3 } from "three";
import { STAGE } from "../../../public/world/ground.js";
import {
  GARDEN, GARDEN_ENTRY, GARDEN_LOOP, GARDEN_PINS,
  confineGarden, gardenCoordinates, gardenHeight, gardenPoint, gardenWalkerFits, gardenWalks,
} from "../../../public/world/garden-layout.js";

const polar = (radius: number, angle: number) => gardenPoint(radius * Math.sin(angle), radius * Math.cos(angle));
const walks = (radius: number, angle: number, margin = 0) => {
  const { x, z } = polar(radius, angle);
  return gardenWalks(x, z, margin);
};

describe("the Garden layout", () => {
  it("places a right-handed frame 39 m short of the stage on the origin ray", () => {
    expect(Object.isFrozen(GARDEN)).toBe(true);
    const { x, z } = GARDEN.center;
    expect(x * STAGE[1] - z * STAGE[0]).toBeCloseTo(0, 10);
    expect(Math.hypot(...STAGE) - Math.hypot(x, z)).toBeCloseTo(39, 10);
    const stage = gardenCoordinates(...(STAGE as [number, number]));
    expect(stage.side).toBeCloseTo(0, 10);
    expect(stage.depth).toBeCloseTo(39, 10);
    const right = gardenPoint(1, 0);
    const ahead = gardenPoint(0, 1);
    expect((right.x - x) * (ahead.z - z) - (right.z - z) * (ahead.x - x)).toBeCloseTo(1, 10);
    const world = gardenPoint(-12, 25);
    const local = gardenCoordinates(world.x, world.z);
    expect(local.side).toBeCloseTo(-12, 10);
    expect(local.depth).toBeCloseTo(25, 10);
    const arbitrary = gardenCoordinates(-7, 18);
    const back = gardenPoint(arbitrary.side, arbitrary.depth);
    expect(back.x).toBeCloseTo(-7, 10);
    expect(back.z).toBeCloseTo(18, 10);
  });

  it("keeps a continuous slope through both ramp joins and a flat concourse", () => {
    for (const angle of [1.9, -1.9]) {
      const at = (radius: number) => {
        const { x, z } = polar(radius, angle);
        return gardenHeight(x, z);
      };
      expect(at(49.999)).toBe(2.5);
      expect(at(50.001)).toBeCloseTo(2.500571, 6);
      expect(at(57)).toBeCloseTo(6.5, 10);
      expect(at(63.999)).toBeCloseTo(10.499429, 6);
      expect(at(64.001)).toBe(10.5);
      for (const radius of [48, 50, 52, 58, 62, 64, 66, 70]) {
        expect(walks(radius, angle, 1)).toBe(true);
        const { x, z } = polar(radius, angle);
        expect(gardenWalkerFits(x, z)).toBe(true);
      }
    }
  });

  it("holds walkers off the seating and outside wall, with physical clearance at the edges", () => {
    expect(walks(49, 0)).toBe(true);
    expect(walks(49, 0, 2)).toBe(false);
    expect(walks(58, 0)).toBe(false);
    expect(walks(58, Math.PI)).toBe(false);
    expect(walks(68, Math.PI, 3)).toBe(true);
    expect(walks(68, 0)).toBe(false);
    expect(walks(73, Math.PI)).toBe(false);
    expect(walks(58, 1.9 - 0.34)).toBe(true);
    expect(walks(58, 1.9 - 0.34, 2)).toBe(false);
    expect(walks(58, 1.9 - 0.38)).toBe(false);
  });

  it("confines to the nearest legal boundary while retaining heading and pitch", () => {
    const inspect = (radius: number, angle: number, side: number, depth: number) => {
      const p = { ...polar(radius, angle), heading: 1, pitch: 0.2 };
      confineGarden(p);
      expect(gardenWalkerFits(p.x, p.z)).toBe(true);
      expect(p).toMatchObject({ heading: 1, pitch: 0.2 });
      const local = gardenCoordinates(p.x, p.z);
      expect(local.side).toBeCloseTo(side, 9);
      expect(local.depth).toBeCloseTo(depth, 9);
      const first = { ...p };
      confineGarden(p);
      expect(p).toEqual(first);
    };
    const { floorRadius, concourseStart, walkRadius, walkClearance, rampAngle, rampHalfWidth } = GARDEN;
    const floor = floorRadius - walkClearance;
    inspect(70, 0, 0, floor);
    inspect(61, Math.PI, 0, -(concourseStart + walkClearance));
    inspect(77, Math.PI, 0, -(walkRadius - walkClearance));
    const edge = rampAngle - rampHalfWidth + Math.asin(walkClearance / floor);
    const projection = 58 * Math.cos(0.06);
    inspect(58, edge - 0.06, projection * Math.sin(edge), projection * Math.cos(edge));
    inspect(40, Math.PI, 0, -40);
  });

  it("keeps a bear clear of the handrails on both ramps and the rear concourse", () => {
    const { rampAngle, rampHalfWidth, concourseStart } = GARDEN;
    for (const sign of [-1, 1]) {
      for (const edge of [rampAngle - rampHalfWidth, rampAngle + rampHalfWidth]) {
        const p = polar(57, sign * edge);
        const rail = polar(57, sign * (edge + Math.sign(edge - rampAngle) * 0.006));
        expect(gardenWalkerFits(p.x, p.z)).toBe(false);
        confineGarden(p);
        expect(gardenWalkerFits(p.x, p.z)).toBe(true);
        expect(Math.hypot(p.x - rail.x, p.z - rail.z)).toBeGreaterThan(1.8);
      }
    }
    const p = polar(concourseStart, Math.PI);
    confineGarden(p);
    const { side, depth } = gardenCoordinates(p.x, p.z);
    expect(Math.hypot(side, depth) - concourseStart - 0.08).toBeGreaterThan(1.65);
  });

  it("starts indoors at floor level looking toward the stage", () => {
    const { x, z, heading, pitch } = GARDEN_ENTRY;
    expect(gardenWalks(x, z, 4)).toBe(true);
    expect(gardenHeight(x, z)).toBe(2.5);
    const stageBearing = Math.atan2(x - STAGE[0], z - STAGE[1]);
    expect(Math.cos(heading - stageBearing)).toBeGreaterThan(0.98);
    expect(Math.abs(pitch)).toBeLessThan(0.35);
  });

  it("clears the walk boundaries at roughly one-metre samples of the closed ride", () => {
    const curve = new CatmullRomCurve3(
      GARDEN_LOOP.map(([x, z]) => new Vector3(x, 0, z)), true, "catmullrom", 0.5,
    );
    curve.arcLengthDivisions = GARDEN_LOOP.length * 20;
    expect(curve.getPointAt(0).distanceTo(curve.getPointAt(1))).toBeLessThan(1e-8);
    expect(gardenHeight(curve.getPointAt(0).x, curve.getPointAt(0).z)).toBe(2.5);
    const samples = Math.ceil(curve.getLength());
    const ramps = new Set<number>();
    for (let i = 0; i < samples; i++) {
      const u = i / samples;
      const { x, z } = curve.getPointAt(u);
      const { side, depth } = gardenCoordinates(x, z);
      const radius = Math.hypot(side, depth);
      if (radius > 53 && radius < 61) ramps.add(Math.sign(side));
      expect(gardenWalks(x, z, 3), `sample ${i}, radius ${radius.toFixed(2)}`).toBe(true);
    }
    expect([...ramps].sort()).toEqual([-1, 1]);

    const [set2, drums, space] = GARDEN_PINS;
    expect(set2).toBeGreaterThan(0);
    expect(drums).toBeGreaterThan(set2);
    expect(space).toBeGreaterThan(drums);
    expect(space).toBeLessThan(GARDEN_LOOP.length);
    const set2Point = curve.getPoint(set2 / GARDEN_LOOP.length);
    const drumsPoint = curve.getPoint(drums / GARDEN_LOOP.length);
    const spacePoint = curve.getPoint(space / GARDEN_LOOP.length);
    expect(set2Point.distanceTo(drumsPoint)).toBeGreaterThan(15);
    expect(drumsPoint.distanceTo(spacePoint)).toBeGreaterThan(15);
    for (const index of GARDEN_PINS) {
      expect(gardenHeight(...(GARDEN_LOOP[index] as [number, number]))).toBe(10.5);
    }
  });
});
