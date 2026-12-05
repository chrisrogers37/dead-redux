import { describe, expect, it } from "vitest";
// @ts-expect-error -- three ships no types; the world's modules load the pinned dependency
import * as THREE from "three";
import { buildGardenInterior } from "../../../public/world/garden-interior.js";
import { GARDEN, gardenHeight, gardenPoint } from "../../../public/world/garden-layout.js";
import { confineCamera, frameCrane, pathOptions } from "../../../public/world/garden-world.js";
import { buildAvatar } from "../../../public/world/avatar.js";
import { BEAR_GAP, slotAt, slotDistance } from "../../../public/world/modes.js";
import { buildPath, buildWalkLine } from "../../../public/world/path.js";
import { cranePose, postPose, ridePose } from "../../../public/world/pose.js";

function probe(angle: number, radius: number) {
  return gardenPoint(Math.sin(angle) * radius, Math.cos(angle) * radius);
}

function yHit(object: InstanceType<typeof THREE.Object3D>, angle: number, radius: number, y: number, up = false) {
  const { x, z } = probe(angle, radius);
  const ray = new THREE.Raycaster(new THREE.Vector3(x, y, z), new THREE.Vector3(0, up ? 1 : -1, 0));
  return ray.intersectObject(object, true)[0]?.point.y;
}

describe("Garden interior scenery", () => {
  it("draws the same surface as the layout on the floor, both ramps and the rear concourse", () => {
    const scene = new THREE.Scene();
    buildGardenInterior(scene, { phone: false, tier: "desktop" });
    const grounds = scene.getObjectByName("garden-grounds");
    expect(grounds).toBeDefined();
    for (const [angle, radius] of [[0, 4], [0, 49.95], [-1.9, 54], [1.9, 58], [1.901, 63.95], [Math.PI, 68]]) {
      const { x, z } = probe(angle, radius);
      expect(yHit(grounds, angle, radius, 15)).toBeCloseTo(gardenHeight(x, z), 1);
    }
  });

  it("gives the ramps and concourse headroom and encloses them under a lower roof center", () => {
    const scene = new THREE.Scene();
    buildGardenInterior(scene, { phone: true, tier: "phone" });
    const roof = scene.getObjectByName("garden-roof");
    expect(roof).toBeDefined();
    const center = yHit(roof, 0, 0.5, 14, true);
    const cableSpan = yHit(roof, 1.2, 43, 14, true);
    expect(center).toBeGreaterThanOrEqual(GARDEN.ceilingY);
    expect(cableSpan).toBeGreaterThan(center);
    for (const [angle, radius] of [[-1.9, 54], [1.9, 60], [Math.PI, 68], [1.4, 43]]) {
      const { x, z } = probe(angle, radius);
      const above = yHit(scene, angle, radius, gardenHeight(x, z) + 0.25, true);
      expect(above).toBeGreaterThan(gardenHeight(x, z) + 10.5);
    }
  });

  it("eases under the gallery along the ride and between its two camera rigs", () => {
    const line = buildWalkLine(buildPath(pathOptions), 0, 4.5, 0);
    const samples = Math.ceil(line.length / 0.02);
    for (const [phone, count] of [[false, 5], [false, 3], [true, 3], [true, 1]] as const) {
      const deps = { third: true, phone, bearD: 0, count, gap: BEAR_GAP, line,
        height: gardenHeight, keepInView: () => 0, confineCamera };
      for (const lean of [0, 0.5, 1]) {
        let previous: number | undefined;
        let biggestStep = 0;
        for (let i = 0; i <= samples; i++) {
          deps.bearD = line.length * i / samples;
          const { pos } = ridePose(postPose(deps, 0, 0), cranePose(deps, deps.bearD / 2.5), lean);
          confineCamera(pos);
          if (previous !== undefined) biggestStep = Math.max(biggestStep, Math.abs(pos.y - previous));
          previous = pos.y;
        }
        expect(biggestStep, `phone=${phone}, count=${count}, lean=${lean}`).toBeLessThan(0.06);
      }
    }
    const pos = { ...probe(Math.PI, 68), y: 32 };
    confineCamera(pos);
    expect(pos.y).toBeLessThan(20);
  });

  it("keeps the visitor away from the edge of the portrait view during the tighter crane turns", () => {
    const line = buildWalkLine(buildPath(pathOptions), 0, 4.5, 0);
    const camera = new THREE.PerspectiveCamera(75, 360 / 844, 0.5, 200);
    const head = new THREE.Vector3();
    for (const count of [1, 3]) {
      const deps = { third: true, phone: true, bearD: 0, count, gap: BEAR_GAP, line,
        height: gardenHeight, keepInView: () => 0, confineCamera };
      let worst = 0;
      for (let d = 0; d < line.length; d += 0.25) {
        deps.bearD = d;
        const visitor = line.at(slotDistance(d, count, BEAR_GAP));
        head.set(visitor.x, visitor.y + 3.6, visitor.z);
        const crane = cranePose(deps, d / 2.5);
        camera.position.set(crane.pos.x, crane.pos.y, crane.pos.z);
        frameCrane(camera, crane.look, head);
        for (const lean of [0.75, 1]) {
          const { pos, look } = ridePose(postPose(deps, 0, 0), crane, lean);
          confineCamera(pos);
          camera.position.set(pos.x, pos.y, pos.z);
          camera.lookAt(look.x, look.y, look.z);
          camera.updateMatrixWorld();
          worst = Math.max(worst, Math.abs(head.clone().project(camera).x));
        }
      }
      expect(worst).toBeLessThan(0.83);
    }
  });

  it("keeps the visitor's feet in frame when the desktop crane crosses the steep turn", () => {
    const line = buildWalkLine(buildPath(pathOptions), 0, 4.5, 0);
    const deps = { third: true, phone: false, bearD: 83, count: 5, gap: BEAR_GAP, line,
      height: gardenHeight, keepInView: () => 0, confineCamera };
    const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 900);
    const avatar = buildAvatar(new THREE.Scene(), [], { phone: false, reduced: true, height: gardenHeight });
    const visitor = slotAt(line, slotDistance(deps.bearD, deps.count, deps.gap));
    avatar.step(visitor.x, visitor.z, visitor.heading, 1 / 60);
    const crane = cranePose(deps, 21, { pos: new THREE.Vector3(), look: new THREE.Vector3() });
    camera.position.copy(crane.pos);
    frameCrane(camera, crane.look, avatar.head);
    avatar.tilt(camera, crane.look, avatar.feet, -0.85, 0.45);
    camera.lookAt(crane.look);
    camera.updateMatrixWorld();
    expect(avatar.report(camera, null).clear).toBe(true);
  });

  it("settles without cutting the look a phone visitor turned away from the route", () => {
    const line = buildWalkLine(buildPath(pathOptions), 0, 4.5, 0);
    const deps = { third: true, phone: true, bearD: 100, count: 3, gap: BEAR_GAP, line,
      height: gardenHeight, keepInView: () => 0, confineCamera };
    const camera = new THREE.PerspectiveCamera(75, 360 / 844, 0.5, 200);
    const visitor = line.at(slotDistance(deps.bearD, deps.count, deps.gap));
    const crane = cranePose(deps, 0);
    camera.position.set(crane.pos.x, crane.pos.y, crane.pos.z);
    frameCrane(camera, crane.look, { x: visitor.x, z: visitor.z });

    const direction = (yaw: number, pitch: number, lean: number) => {
      const { pos, look } = ridePose(postPose(deps, yaw, pitch), crane, lean);
      confineCamera(pos);
      return new THREE.Vector3(look.x - pos.x, look.y - pos.y, look.z - pos.z).normalize();
    };
    expect(direction(0, 0.6, 0).angleTo(direction(0, 0.6, 0.000001))).toBeLessThan(0.001);
    expect(direction(2.964, 0, 0.247).angleTo(direction(2.964, 0, 0.248))).toBeLessThan(0.03);
  });

  it("keeps open sightlines through the concourse into the floor bowl", () => {
    const scene = new THREE.Scene();
    buildGardenInterior(scene, { phone: false, tier: "desktop" });
    const stage = gardenPoint(0, 39);
    for (const [side, depth] of [[-25, -63], [2, -68], [25, -63]]) {
      const start = gardenPoint(side, depth);
      for (const eye of [13, 17, 20.5]) {
        const aim = new THREE.Vector3(stage.x - start.x, 5 - eye, stage.z - start.z);
        const ray = new THREE.Raycaster(new THREE.Vector3(start.x, eye, start.z), aim.clone().normalize(), 0, aim.length());
        expect(ray.intersectObject(scene, true)).toHaveLength(0);
      }
    }
  });

  it("cuts a recessed portal into the rear fascia beside a closed wall bay", () => {
    const scene = new THREE.Scene();
    buildGardenInterior(scene, { phone: false, tier: "desktop" });
    const shell = scene.getObjectByName("garden-shell");
    function distanceToWall(angle: number) {
      const start = probe(angle, 70), end = probe(angle, 80);
      const ray = new THREE.Raycaster(new THREE.Vector3(start.x, 12, start.z),
        new THREE.Vector3(end.x - start.x, 0, end.z - start.z).normalize());
      return ray.intersectObject(shell)[0]?.distance;
    }
    expect(distanceToWall(Math.PI)).toBeCloseTo(6, 1);
    expect(distanceToWall(Math.PI + 0.2)).toBeCloseTo(4, 1);
  });

  it("batches architecture and reduces the detail of phone seating while preserving aisle lights", () => {
    const cost = (phone: boolean) => {
      const scene = new THREE.Scene();
      const room = buildGardenInterior(scene, { phone, tier: phone ? "phone" : "desktop" });
      const meshes = scene.children[0].children;
      expect(meshes.length).toBeLessThanOrEqual(8);
      const lamps = scene.getObjectByName("garden-aisle-lights");
      const appearance = lamps.material.color.getHex();
      room.shade({ dark: 1 });
      expect(lamps.material.color.getHex()).toBe(appearance);
      return meshes.reduce((total: number, mesh: InstanceType<typeof THREE.Mesh>) => {
        const { index, attributes } = mesh.geometry;
        return total + (index?.count ?? attributes.position.count) / 3 * (mesh.count ?? 1);
      }, 0);
    };
    const desktop = cost(false);
    expect(desktop).toBeLessThan(9000);
    const phone = cost(true);
    expect(phone).toBeLessThan(5500);
    expect(phone).toBeLessThan(desktop);
  });
});
