import { describe, expect, it } from "vitest";
// @ts-expect-error -- three ships no types
import { Mesh, Object3D, Raycaster, Scene, Vector3 } from "three";
import { buildWinterlandInterior } from "../../../public/world/winterland-interior.js";
import { winterlandPoint } from "../../../public/world/winterland-layout.js";

function local(side: number, y: number, depth: number) {
  const { x, z } = winterlandPoint(side, depth);
  return new Vector3(x, y, z);
}

function room(phone = false) {
  const scene = new Scene();
  const shade = buildWinterlandInterior(scene, { phone, tier: phone ? "phone" : "desktop" });
  shade({ dark: 0.85 });
  scene.updateMatrixWorld(true);
  return scene;
}

function trace(scene: Scene, from: Vector3, to: Vector3) {
  const ray = to.clone().sub(from);
  return new Raycaster(from, ray.clone().normalize(), 0, ray.length())
    .intersectObjects(scene.children, true);
}

describe("Winterland's drawn room", () => {
  it("meets the walk surface on the floor, both ramps, their joins and the gallery", () => {
    const scene = room();
    const contacts = [[0, -5.8, 2.5], [0, 40, 2.5], [16.8, 52.8, 2.5], [0, 63, 11.3], [28.8, 72.8, 11.3]];
    for (const side of [-28.8, -20.2, 20.2, 28.8]) {
      contacts.push([side, 42.99, 2.5], [side, 43.01, 2.504889], [side, 52, 6.9],
        [side, 60.99, 11.295111], [side, 61.01, 11.3]);
    }
    for (const [side, depth, y] of contacts) {
      const hits = trace(scene, local(side, y + 1.8, depth), local(side, y - 0.1, depth));
      expect(hits[0]?.point.y, `surface at ${side}, ${depth}`).toBeCloseTo(y, 3);
    }
  });

  it("leaves head room along both approaches and a clear gallery view of the stage", () => {
    const scene = room();
    for (const side of [-28.8, -24.5, 24.5, 28.8]) {
      expect(trace(scene, local(side, 4.45, 43), local(side, 13.25, 61))).toHaveLength(0);
      expect(trace(scene, local(side, 13.25, 61), local(side, 13.25, 72.8))).toHaveLength(0);
    }
    for (const side of [-21, 0, 21]) {
      expect(trace(scene, local(side, 13.25, 63), local(0, 4, 0))).toHaveLength(0);
    }
    expect(trace(scene, local(0, 4.45, 40), local(0, 4, 0))).toHaveLength(0);
    expect(trace(scene, local(1.3, 4.45, 40), local(1.3, 23.9, 40))).toHaveLength(0);
    expect(trace(scene, local(1.3, 4.45, 40), local(1.3, 24.1, 40))[0]?.point.y).toBeCloseTo(24);
  });

  it("sets the venue plaque into the upper stage-end wall", () => {
    const [hit] = trace(room(), local(0, 15.4, -10), local(0, 15.4, -12.1));
    expect(hit?.distance).toBeCloseTo(1.82, 1);
  });

  it.each([[false, 10_000], [true, 7_000]])("fits the scenery budget (phone=%s)", (phone, limit) => {
    let triangles = 0;
    let calls = 0;
    room(phone).traverse((object: Object3D) => {
      if (!(object instanceof Mesh)) return;
      calls += Array.isArray(object.material) ? object.geometry.groups.length : 1;
      const geometry = object.geometry;
      const instances = "count" in object && typeof object.count === "number" ? object.count : 1;
      triangles += instances * (geometry.index?.count ?? geometry.getAttribute("position").count) / 3;
    });
    expect(calls).toBeGreaterThan(0);
    expect(calls).toBeLessThanOrEqual(8);
    expect(triangles).toBeLessThanOrEqual(limit);
  });
});
