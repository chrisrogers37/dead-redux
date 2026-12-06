import { describe, expect, it } from "vitest";
// @ts-expect-error -- three ships no types
import * as THREE from "three";
import { mergeStill } from "../../../public/world/landmarks.js";
import { buildRedRocksStage } from "../../../public/world/red-rocks-stage.js";
import { confine, fits, walkLimits } from "../../../public/world/modes.js";
import { redRocksCoordinates, redRocksPoint } from "../../../public/world/red-rocks-layout.js";
import { boundary, stageOptions } from "../../../public/world/red-rocks-world.js";
import { buildStage, FLOOR, PANEL } from "../../../public/world/stage.js";

function stage(era?: string) {
  const still = new THREE.Group();
  buildRedRocksStage(still, { era });
  still.updateMatrixWorld(true);
  return still;
}

const down = new THREE.Vector3(0, -1, 0);
function ray(still: THREE.Group, point: number[], direction: THREE.Vector3, far = Infinity) {
  return new THREE.Raycaster(new THREE.Vector3(...point), direction, 0, far).intersectObjects(still.children);
}

describe("Red Rocks stage", () => {
  it("leaves legal ground to walk around the stage's rear reach", () => {
    const scene = new THREE.Scene();
    const { reach } = buildStage(scene, null, false, new THREE.MeshBasicMaterial(),
      { uC0: { value: null }, uC1: { value: null } }, "1979-08-12", stageOptions);
    const limits = walkLimits([], undefined, 0, reach, boundary);
    // Walk in from the wing, following the rear edge with small lateral steps.
    const origin = redRocksPoint(0, 0);
    for (const sign of [-1, 1]) {
      const next = redRocksPoint(-sign * 0.2, 0);
      const walker = { ...redRocksPoint(sign * 15, -6), heading: 0 };
      for (let step = 0; step < 150; step++) {
        walker.x += next.x - origin.x;
        walker.z += next.z - origin.z;
        confine(walker, limits);
        expect(fits(walker, limits)).toBe(true);
      }
      expect(sign * redRocksCoordinates(walker.x, walker.z).side).toBeLessThan(0);
    }
  });

  it("supports the band and leaves the apron open", () => {
    const still = stage("arena");
    for (const x of [-12.3, -4, 0, 4, 12.3]) {
      for (const z of [-5.9, 0, 7.95]) {
        const hits = ray(still, [x, FLOOR + 0.01, z], down);
        expect(hits[0]?.point.y).toBeCloseTo(FLOOR, 4);
      }
    }
    expect(ray(still, [0, 12, 8.1], down)).toHaveLength(0);
    for (const x of [-16, 16]) expect(ray(still, [x, 12, 1], down)).toHaveLength(0);
  });

  it("leaves the panel visible from the floor and terrace, with open sky above the band", () => {
    const still = stage("arena");
    for (const from of [[0, 3.2, 15], [24, 26, 69], [-24, 26, 69], [0, 34, 87]]) {
      for (const x of [-7.2, 0, 7.2]) {
        for (const y of [PANEL.y - 1.8, PANEL.y, PANEL.y + 1.8]) {
          const to = new THREE.Vector3(x, y, PANEL.z).sub(new THREE.Vector3(...from));
          expect(ray(still, from, to.clone().normalize(), to.length())).toHaveLength(0);
        }
      }
    }
    for (const x of [-6, 0, 6]) {
      expect(ray(still, [x, FLOOR + 0.01, 0], new THREE.Vector3(0, 1, 0))).toHaveLength(0);
    }
    expect(ray(still, [0, 7, PANEL.z - 0.15], down)[0]?.point.y).toBeGreaterThan(6);
  });

  it("batches the period stage and PA into one inexpensive mesh", () => {
    for (const era of ["roof", "arena", "stadium"]) {
      const still = stage(era);
      expect(still.children.every((part: THREE.Object3D) => part.type === "Mesh")).toBe(true);
      mergeStill(still);
      expect(still.children).toHaveLength(1);
      const geometry = still.children[0].geometry;
      expect((geometry.index?.count ?? geometry.attributes.position.count) / 3).toBeLessThan(1200);
    }
  });
});
