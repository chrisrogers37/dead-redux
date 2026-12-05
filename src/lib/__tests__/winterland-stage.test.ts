import { describe, expect, it } from "vitest";
// @ts-expect-error -- three does not ship declarations; this test uses its geometry directly.
import * as THREE from "three";
import { FLOOR, PANEL, stageOn } from "../../../public/world/stage.js";
import { buildWinterlandStage } from "../../../public/world/winterland-stage.js";

const down = new THREE.Vector3(0, -1, 0);

function setup(era: string) {
  const stage = new THREE.Group();
  buildWinterlandStage(stage, { era });
  stage.updateMatrixWorld(true);
  return stage;
}

describe("the Winterland stage", () => {
  it("holds the band on the usual floor across the whole deck", () => {
    const stage = setup("ballroom");
    const deck = stage.getObjectByName("winterland-deck");
    expect(deck).toBeDefined();
    for (const [x, z] of [[0, 0], [9, -2], [-9, 6]]) {
      const ray = new THREE.Raycaster(new THREE.Vector3(x, 14, z), down);
      expect(ray.intersectObject(deck)[0].point.y).toBeCloseTo(FLOOR);
    }
    let meshes = 0;
    stage.traverse((part: { isMesh?: boolean }) => { if (part.isMesh) meshes++; });
    expect(meshes).toBe(4);
    const bounds = new THREE.Box3().setFromObject(stage);
    expect(bounds.min.x).toBeGreaterThan(-14);
    expect(bounds.max.x).toBeLessThan(14);
    expect(bounds.max.y).toBeLessThan(13);
  });

  it("keeps the proscenium and panel sightline across era-specific speaker stacks", () => {
    const early = setup("ballroom"), late = setup("arena");
    expect(early.getObjectByName("winterland-proscenium")).toBeDefined();
    expect(late.getObjectByName("winterland-proscenium")).toBeDefined();
    const height = (stage: InstanceType<typeof THREE.Group>) =>
      new THREE.Box3().setFromObject(stage.getObjectByName("winterland-pa")).max.y;
    expect(height(late)).toBeGreaterThan(height(early) + 1.5);
    const end = new THREE.Vector3(0, PANEL.y, PANEL.z + 0.02);
    for (const start of [new THREE.Vector3(0, 4, 41), new THREE.Vector3(13, 12, 67)]) {
      const direction = end.clone().sub(start);
      const ray = new THREE.Raycaster(start, direction.clone().normalize(), 0, direction.length());
      expect(ray.intersectObject(late, true)).toHaveLength(0);
    }
  });

  it("puts the October 1974 speaker wall over the stage panel without blocking it", () => {
    const october = setup(stageOn("1974-10-20").stage);
    const june = setup(stageOn("1977-06-09").stage);
    const from = new THREE.Vector3(0, 7.3, 18);
    const straight = new THREE.Vector3(0, 0, -1);
    const speakers = new THREE.Raycaster(from, straight, 0, 24);
    const hit = speakers.intersectObject(october, true)[0];
    expect(hit).toBeDefined();
    expect(hit.point.z).toBeLessThan(PANEL.z);
    expect(speakers.intersectObject(june, true)).toHaveLength(0);

    const panel = new THREE.Raycaster(new THREE.Vector3(0, PANEL.y, 18), straight, 0, 18 - PANEL.z);
    expect(panel.intersectObject(october, true)).toHaveLength(0);
  });
});
