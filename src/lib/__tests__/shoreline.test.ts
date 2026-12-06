import { describe, expect, it } from "vitest";
// @ts-expect-error -- three does not ship declarations.
import * as THREE from "three";
import { buildAvatar } from "../../../public/world/avatar.js";
import { STAGE } from "../../../public/world/ground.js";
import { buildPath, buildWalkLine } from "../../../public/world/path.js";
import { cranePose, postPose, ridePose } from "../../../public/world/pose.js";
import { buildShorelineRoom } from "../../../public/world/shoreline-scenery.js";
import { confineShoreline, facingShoreline, shorelineCoordinates, shorelineHeight, shorelinePolar, shorelineWalks } from "../../../public/world/shoreline-layout.js";
import { ceiling, confineCamera, pathOptions, placeCrowd } from "../../../public/world/shoreline-world.js";

const above = (point: { x: number; z: number }) => shorelineHeight(point.x, point.z);

describe("Shoreline's playable bowl", () => {
  it("connects the lawn to the apron on a descending central aisle, and protects the fixed chairs", () => {
    const center = [24, 34, 45, 54, 65, 90, 118].map((radius) => shorelinePolar(radius, 0));
    for (let i = 0; i < center.length; i++) {
      const { x, z } = center[i];
      expect(shorelineWalks(x, z)).toBe(true);
      if (i > 0) expect(above(center[i])).toBeGreaterThan(above(center[i - 1]));
    }
    const betweenAisles = shorelinePolar(36, 0.29);
    expect(shorelineWalks(betweenAisles.x, betweenAisles.z)).toBe(false);
    confineShoreline(betweenAisles);
    expect(shorelineWalks(betweenAisles.x, betweenAisles.z)).toBe(true);
  });

  it("keeps the full setlist loop inside the corridors and in front of the stage", () => {
    const path = buildPath(pathOptions);
    for (let i = 0; i < 800; i++) {
      const { x, z } = path.at(i / 800);
      expect(shorelineWalks(x, z, 0.4), `at ${i}/800`).toBe(true);
      expect(Math.hypot(x - STAGE[0], z - STAGE[1])).toBeGreaterThan(11);
    }
  });

  it("resolves approaches to the boundary and seating banks without moving valid poses", () => {
    for (let radius = 20; radius <= 134; radius += 2) {
      for (let angle = -1.4; angle <= 1.4; angle += 0.1) {
        const point = shorelinePolar(radius, angle);
        const inside = shorelineWalks(point.x, point.z);
        const moved = { ...point, heading: angle };
        confineShoreline(moved);
        expect(shorelineWalks(moved.x, moved.z), `from ${radius} at ${angle}`).toBe(true);
        expect(moved.heading).toBe(angle);
        if (inside) expect(Math.hypot(moved.x - point.x, moved.z - point.z)).toBeLessThan(1e-7);
      }
    }
  });

  it("holds drawn ground against walking height and leaves headroom below the canopy", () => {
    const scene = new THREE.Scene();
    buildShorelineRoom(scene, { tier: "phone" });
    scene.updateMatrixWorld(true);
    const terrain = scene.getObjectByName("shoreline-lawn-and-concourses");
    const roof = scene.getObjectByName("shoreline-twin-sail-canopy");
    for (const radius of [25.8, 37.8, 45.8, 60.8, 75.8, 100.8, 118.8]) {
      for (const angle of [-0.57, 0, 0.57]) {
        const point = shorelinePolar(radius, angle);
        const ray = new THREE.Raycaster(new THREE.Vector3(point.x, 100, point.z), new THREE.Vector3(0, -1, 0));
        const floor = ray.intersectObject(terrain)[0].point.y;
        expect(Math.abs(floor - above(point))).toBeLessThan(0.06);
        const cloth = ray.intersectObject(roof)[0];
        if (cloth) expect(cloth.point.y - floor).toBeGreaterThan(10.2);
      }
    }
  });

  it("keeps the ride cameras beneath the fabric along the full setlist loop", () => {
    const scene = new THREE.Scene();
    buildShorelineRoom(scene, { tier: "desktop" });
    scene.updateMatrixWorld(true);
    const roof = scene.getObjectByName("shoreline-twin-sail-canopy");
    const line = buildWalkLine(buildPath(pathOptions), 0, 4.5, 0);
    const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
    for (const phone of [false, true]) {
      for (const third of [false, true]) {
        for (let bearD = 0; bearD < line.length; bearD += 3) {
          const deps = {
            third, phone, bearD, count: phone ? 3 : 5, gap: 7, line,
            height: shorelineHeight, confineCamera, keepInView: () => 0,
          };
          const post = postPose(deps, 0, 0);
          for (const sway of [7.5, 22.5]) {
            const crane = cranePose(deps, sway);
            for (const { pos } of [post, crane, ridePose(post, crane, 0.25), ridePose(post, crane, 0.75)]) {
              ray.ray.origin.set(pos.x, 100, pos.z);
              const cloth = ray.intersectObject(roof)[0];
              if (cloth) expect(cloth.point.y - pos.y).toBeGreaterThan(1.5);
            }
          }
        }
      }
    }
  });

  it("keeps the walking boom under the roof even at full look-down pitch", () => {
    const scene = new THREE.Scene();
    buildShorelineRoom(scene, { tier: "desktop" });
    scene.updateMatrixWorld(true);
    const roof = scene.getObjectByName("shoreline-twin-sail-canopy");
    const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
    let underRoof = 0;
    for (const phone of [false, true]) {
      const avatar = buildAvatar(scene, [], { phone, reduced: false, height: shorelineHeight, ceiling });
      const camera = new THREE.PerspectiveCamera(phone ? 75 : 60, phone ? 390 / 844 : 16 / 10, 0.5, 900);
      for (const radius of [29, 35, 44, 50, 57, 65, 71]) {
        for (const angle of [-0.57, 0, 0.57]) {
          for (const pitch of [-0.8, 0, 0.8]) {
            const pose = facingShoreline(radius, angle, pitch);
            if (!shorelineWalks(pose.x, pose.z)) continue;
            avatar.step(pose.x, pose.z, pose.heading, 0);
            avatar.boom(camera, pose, 0, true);
            confineCamera(camera.position);
            ray.ray.origin.set(camera.position.x, 100, camera.position.z);
            const cloth = ray.intersectObject(roof)[0];
            if (cloth) {
              underRoof++;
              expect(cloth.point.y - camera.position.y).toBeGreaterThan(1);
            }
          }
        }
      }
    }
    expect(underRoof).toBeGreaterThan(10);
  });

  it("populates both seats and lawn on the phone while leaving the ride clear", () => {
    const path = buildPath(pathOptions);
    const samples: number[][] = [];
    for (let i = 0; i < 160; i++) {
      const p = path.at(i / 160);
      samples.push([p.x, p.z]);
    }
    const around = { path: samples, line: samples, landmarks: [] };
    const crowd = placeCrowd(around, 133, 150);
    expect(crowd).toHaveLength(150);
    const regions = crowd.map(({ x, z }) => shorelineCoordinates(x, z).radius);
    expect(regions.filter((radius) => radius > 70).length).toBeGreaterThan(35);
    expect(regions.filter((radius) => radius < 62).length).toBeGreaterThan(35);
    expect(crowd.every(({ x, z }) => samples.every(([a, b]) => Math.hypot(x - a, z - b) >= 4))).toBe(true);
  });
});
