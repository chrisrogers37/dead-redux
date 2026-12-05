import { describe, expect, it, vi } from "vitest";
// @ts-expect-error -- three does not ship declarations.
import * as THREE from "three";
import {
  RED_ROCKS, redRocksCoordinates, redRocksHeight, redRocksPoint,
} from "../../../public/world/red-rocks-layout.js";
import setlist from "../../../public/maps/1979-08-12.json";
import { buildPath, layout } from "../../../public/world/path.js";
import { buildMarkers, pathOptions } from "../../../public/world/red-rocks-world.js";
import { buildRedRocksTerrain } from "../../../public/world/red-rocks-terrain.js";

const { floorY, walkHalfWidth, walkFront, walkBack, rowStart, rowCount, rowDepth, riserDepth } = RED_ROCKS;

describe("Red Rocks terrain", () => {
  it("keeps plaques above the rendered treads and aisle ramps in one mesh", () => {
    vi.stubGlobal("document", { createElement: () => ({ getContext: () => ({
      fillRect() {}, strokeRect() {}, fillText() {},
    }) }) });
    const scene = new THREE.Scene();
    buildRedRocksTerrain(scene);
    const tracks = setlist.tracks.map(({ title, playingDuration }) => ({ title, duration: playingDuration }));
    const path = buildPath(pathOptions);
    try {
      buildMarkers(scene, path, layout(tracks, null, path), tracks);
    } finally {
      vi.unstubAllGlobals();
    }
    const terrain = scene.getObjectByName("red-rocks-walk");
    const plaques = scene.getObjectByName("red-rocks-setlist");
    expect(scene.children).toHaveLength(8);
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    const origin = new THREE.Vector3();
    const positions = plaques.geometry.getAttribute("position");
    expect(positions.count).toBe(tracks.length * 4);
    for (const [tile, { title }] of tracks.entries()) {
      const [a, b, c, d] = Array.from({ length: 4 }, (_, i) => new THREE.Vector3().fromBufferAttribute(positions, tile * 4 + i));
      for (let i = 1; i < 10; i++) {
        for (let j = 1; j < 10; j++) {
          origin.copy(a).lerp(b, i / 10).lerp(d.clone().lerp(c, i / 10), j / 10);
          ray.set(origin, down);
          const hit = ray.intersectObject(terrain)[0];
          expect(origin.y - hit?.point.y, title).toBeCloseTo(0.13, 3);
        }
      }
    }
  });

  it("renders the foot surface through the terraces, both aisles and the landings", () => {
    const scene = new THREE.Scene();
    buildRedRocksTerrain(scene);
    const terrain = scene.getObjectByName("red-rocks-walk");
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    const origin = new THREE.Vector3();
    const depths = [walkFront, -0.3, 11, rowStart, walkBack];
    for (let row = 0; row < rowCount; row++) {
      const start = rowStart + row * rowDepth;
      const riserStart = start + rowDepth - riserDepth;
      depths.push(start + 0.41, riserStart - 0.002, riserStart + 0.002, riserStart + riserDepth * 0.25, start + rowDepth - 0.002);
    }

    let worst = 0;
    for (const side of [-walkHalfWidth, -35, -31.75, -30.45, -28.25, -28, -12.5, 0, 16.7, 28, 28.25, 30.45, 31.75, 35, walkHalfWidth]) {
      for (const depth of depths) {
        const { x, z } = redRocksPoint(side, depth);
        ray.set(origin.set(x, 100, z), down);
        const hit = ray.intersectObject(terrain)[0];
        if (!hit) throw new Error(`Missing terrain at side ${side}, depth ${depth}`);
        worst = Math.max(worst, Math.abs(hit.point.y - redRocksHeight(x, z)));
      }
    }
    expect(worst).toBeLessThan(0.013);
  });

  it.each([["desktop", 9000], ["phone", 6500], ["tv", 6500]])(
    "frames the %s venue inside the scenery budget",
    (tier, triangleBudget) => {
      const scene = new THREE.Scene();
      const terrain = buildRedRocksTerrain(scene, { tier });
      expect(scene.children).toHaveLength(7);
      let triangles = 0;
      for (const mesh of scene.children) {
        const { geometry } = mesh;
        const positions = geometry.getAttribute("position");
        triangles += (geometry.index?.count ?? positions.count) / 3;
      }
      expect(triangles).toBeLessThan(triangleBudget);

      function bounds(name: string, clearSide = 0) {
        const positions = scene.getObjectByName(name).geometry.getAttribute("position");
        let nearestSide = Infinity, low = Infinity, high = -Infinity;
        let front = Infinity, back = -Infinity, nearWalk = 0;
        for (let i = 0; i < positions.count; i++) {
          const { side, depth } = redRocksCoordinates(positions.getX(i), positions.getZ(i));
          low = Math.min(low, positions.getY(i));
          high = Math.max(high, positions.getY(i));
          front = Math.min(front, depth);
          back = Math.max(back, depth);
          if (depth >= walkFront && depth <= walkBack && clearSide) {
            nearestSide = Math.min(nearestSide, clearSide * side);
            nearWalk++;
          }
        }
        return { nearestSide, low, high, front, back, nearWalk };
      }

      const creation = bounds("red-rocks-creation", -1);
      const ship = bounds("red-rocks-ship", 1);
      for (const flank of [creation, ship]) {
        expect(flank.nearWalk).toBeGreaterThan(100);
        expect(flank.nearestSide).toBeGreaterThanOrEqual(41);
        expect(flank.low).toBeLessThan(floorY);
        expect(flank.front).toBeLessThan(walkFront);
        expect(flank.back).toBeGreaterThan(walkBack);
      }
      expect(creation.high).toBeGreaterThan(ship.high + 10);
      expect(creation.back - creation.front).toBeGreaterThan(ship.back - ship.front);
      const stageRock = bounds("red-rocks-stage-rock");
      expect(stageRock.back).toBeLessThan(-15);
      expect(stageRock.high).toBeLessThan(ship.high);

      const lamp = scene.getObjectByName("red-rocks-aisle-lamps").material.color;
      terrain.shade({ dark: 0 });
      const dusk = lamp.r;
      terrain.shade({ dark: 1 });
      expect(lamp.r).toBeGreaterThan(dusk);
    },
  );
});
