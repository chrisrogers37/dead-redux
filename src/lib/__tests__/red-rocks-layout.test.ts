import { describe, expect, it } from "vitest";
// @ts-expect-error -- three does not ship declarations.
import * as THREE from "three";
import {
  RED_ROCKS, RED_ROCKS_ENTRY, RED_ROCKS_LOOP, RED_ROCKS_PINS, confineRedRocks,
  redRocksCoordinates, redRocksHeight, redRocksPoint, redRocksWalks,
} from "../../../public/world/red-rocks-layout.js";
import { STAGE } from "../../../public/world/ground.js";

function heightAt(side: number, depth: number) {
  const { x, z } = redRocksPoint(side, depth);
  return redRocksHeight(x, z);
}

describe("Red Rocks playable terrain", () => {
  it("keeps its stage at the shared world anchor and transforms points with optional outputs", () => {
    expect(redRocksPoint(0, 0)).toEqual({ x: STAGE[0], z: STAGE[1] });
    const target = { x: 0, z: 0 }, local = { side: 0, depth: 0 };
    expect(redRocksPoint(-32, 75, target)).toBe(target);
    expect(redRocksCoordinates(target.x, target.z, local)).toBe(local);
    expect(local.side).toBeCloseTo(-32);
    expect(local.depth).toBeCloseTo(75);
  });

  it("leaves flat treads and a level apron, with aisle ramps rising to the same overlook", () => {
    const { floorY, rowStart, rowCount, rowDepth, rowRise, aisleInside } = RED_ROCKS;
    expect(heightAt(0, 0)).toBe(floorY);
    expect(heightAt(0, rowStart + 0.5)).toBeCloseTo(floorY);
    expect(heightAt(0, rowStart + rowDepth - 0.1)).toBeCloseTo(floorY + rowRise / 2);
    expect(heightAt(0, rowStart + rowDepth)).toBeCloseTo(floorY + rowRise);
    const aisleRise = floorY + rowRise / 2;
    expect(heightAt(aisleInside + 3, rowStart + rowDepth / 2)).toBeCloseTo(aisleRise);
    expect(heightAt(-aisleInside - 3, rowStart + rowDepth / 2)).toBeCloseTo(aisleRise);
    for (const x of [-36, 0, 36]) expect(heightAt(x, rowStart + rowDepth * rowCount + 4)).toBeCloseTo(floorY + rowRise * rowCount);
  });

  it("projects walks to the bounded terrace while preserving the pose's other properties", () => {
    const point = { ...redRocksPoint(49, 98), heading: 0.6 };
    expect(redRocksWalks(point.x, point.z)).toBe(false);
    expect(confineRedRocks(point)).toBe(point);
    expect(point.heading).toBe(0.6);
    const local = redRocksCoordinates(point.x, point.z);
    expect(local.side).toBeCloseTo(RED_ROCKS.walkHalfWidth);
    expect(local.depth).toBeCloseTo(RED_ROCKS.walkBack);
    expect(redRocksWalks(point.x, point.z)).toBe(true);
    expect(redRocksWalks(point.x, point.z, 0.5)).toBe(false);
    expect(redRocksWalks(RED_ROCKS_ENTRY.x, RED_ROCKS_ENTRY.z, 3)).toBe(true);
  });

  it("fits the complete closed spline through both aisles and the apron", () => {
    const curve = new THREE.CatmullRomCurve3(RED_ROCKS_LOOP.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, "catmullrom", 0.5);
    let left = false, right = false, apron = false;
    for (const point of curve.getPoints(2200)) {
      const { side, depth } = redRocksCoordinates(point.x, point.z);
      expect(redRocksWalks(point.x, point.z, 2)).toBe(true);
      expect(Math.hypot(side, depth)).toBeGreaterThan(20);
      if (depth > 27 && depth < 68) {
        if (side >= RED_ROCKS.aisleInside) right = true;
        if (side <= -RED_ROCKS.aisleInside) left = true;
        expect(Math.abs(side)).toBeGreaterThanOrEqual(RED_ROCKS.aisleInside);
      }
      if (depth < 24 && Math.abs(side) < 3) apron = true;
    }
    expect([left, right, apron]).toEqual([true, true, true]);
    const [set2, drums, space] = RED_ROCKS_PINS;
    expect(set2).toBeGreaterThan(0);
    expect(drums).toBeGreaterThan(set2);
    expect(space).toBeGreaterThan(drums);
    expect(space).toBeLessThan(RED_ROCKS_LOOP.length);
  });
});
