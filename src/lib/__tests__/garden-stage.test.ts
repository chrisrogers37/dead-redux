import { expect, it, vi } from "vitest";
// @ts-expect-error -- three ships no types
import * as THREE from "three";
import { buildGardenInterior, gardenRoofHeight } from "../../../public/world/garden-interior.js";
import { GARDEN, gardenHeight } from "../../../public/world/garden-layout.js";

import { FACING, SHELF_Y, STAGE } from "../../../public/world/ground.js";
import { lineupOn } from "../../../public/world/lineup.js";
import { buildStage, FLOOR } from "../../../public/world/stage.js";

it.each(["1987-09-18", "1991-09-10"])("builds a suspended Garden stage for %s with its original band", (date) => {
  const ground = vi.fn(() => SHELF_Y), ceiling = vi.fn(() => 37.5);
  const colors = { uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() } };
  const build = (options?: { indoor: boolean; ground: typeof ground; ceiling: typeof ceiling }) =>
    buildStage(new THREE.Scene(), new THREE.DirectionalLight(), false, new THREE.MeshBasicMaterial(), colors, date, options);
  const garden = build({ indoor: true, ground, ceiling });
  const outdoor = build();
  expect(ground).toHaveBeenCalled();
  expect(ceiling).toHaveBeenCalledTimes(2);
  expect(garden.group.position.toArray()).toEqual([STAGE[0], SHELF_Y, STAGE[1]]);
  expect(garden.group.rotation.y).toBe(FACING);
  const roles = (stage: typeof garden) => stage.band.players.map((p: { role: string }) => p.role);
  expect(roles(garden)).toEqual(roles(outdoor));
  expect(roles(garden).sort()).toEqual([...lineupOn(date).roles].sort());
  expect(garden.panel.position.toArray()).toEqual(outdoor.panel.position.toArray());
  expect(garden.light.position.toArray()).toEqual(outdoor.light.position.toArray());

  garden.group.updateMatrixWorld(true);
  const still = garden.group.children[0].children[0];
  const hit = (x: number, y: number, z: number) => {
    const origin = garden.group.localToWorld(new THREE.Vector3(x, y, z));
    const ray = new THREE.Raycaster(origin, new THREE.Vector3(0, -1, 0));
    return ray.intersectObject(still)[0];
  };
  expect(garden.group.children[0].children).toHaveLength(1);
  // The straight apron carries the deck at its front corner. The rig leaves open air above center stage.
  expect(hit(8.5, 4, 7)?.point.y).toBeCloseTo(SHELF_Y + FLOOR);
  expect(hit(0, 12, 0)?.point.y).toBeCloseTo(SHELF_Y + FLOOR);
  expect(hit(0, 12, 4.46)?.point.y).toBeCloseTo(SHELF_Y + 8.45);
  expect(hit(9.32, 38, 4)?.point.y).toBeCloseTo(37.55);

  const lamp = new THREE.Matrix4();
  garden.rig.mesh.getMatrixAt(0, lamp);
  const scale = new THREE.Vector3().setFromMatrixScale(lamp);
  const { height, radiusBottom } = garden.rig.mesh.geometry.parameters;
  expect(SHELF_Y + lamp.elements[13] + height * scale.z + radiusBottom * scale.y).toBeLessThan(35);
  expect(garden.reach).not.toEqual(outdoor.reach);
});

it("joins the two suspension cables to the Garden roof and keeps the deck on the walkable floor", () => {
  const scene = new THREE.Scene();
  const colors = { uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() } };
  buildGardenInterior(scene, { phone: true, tier: "phone" });
  const stage = buildStage(scene, new THREE.DirectionalLight(), false, new THREE.MeshBasicMaterial(), colors, "1991-09-10", {
    indoor: true, ground: gardenHeight, ceiling: gardenRoofHeight,
  });
  scene.updateMatrixWorld(true);
  const still = stage.group.children[0].children[0];
  const roof = scene.getObjectByName("garden-roof");
  for (const side of [-1, 1]) {
    const origin = stage.group.localToWorld(new THREE.Vector3(side * 9.32, 42, 4));
    const ray = new THREE.Raycaster(origin, new THREE.Vector3(0, -1, 0));
    const roofY = ray.intersectObject(roof)[0]?.point.y;
    const cableY = ray.intersectObject(still)[0]?.point.y;
    expect(cableY).toBeGreaterThanOrEqual(roofY);
    expect(cableY - roofY).toBeLessThan(0.13);
  }
  for (const [x, z] of stage.reach) {
    expect(Math.hypot(x - GARDEN.center.x, z - GARDEN.center.z)).toBeLessThan(GARDEN.floorRadius);
  }
});
