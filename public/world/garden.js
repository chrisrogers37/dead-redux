import * as THREE from "three";
import { hull, prism } from "./collide.js";
import { FACING } from "./ground.js";
import { mesh, mergeStill } from "./landmarks.js";

// A scale interpretation of the Garden's 1968 concrete drum and four escalator towers.
// Its entrance faces the island, with the stage in front and to one side.
export function gardenArena() {
  const arena = new THREE.Group();
  arena.name = "garden-arena";
  const facing = FACING + 0.18;
  arena.rotation.y = facing;
  arena.position.set(-152 * Math.sin(facing), 0, -152 * Math.cos(facing));
  arena.updateMatrixWorld();
  const columns = [];
  const limestone = new THREE.MeshLambertMaterial({ color: 0xb9ad97 });
  const concrete = new THREE.MeshLambertMaterial({ color: 0x8c8173 });
  const windows = new THREE.MeshLambertMaterial({ color: 0x446072 });
  const metal = new THREE.MeshLambertMaterial({ color: 0x65727a });

  function drum(topRadius, baseRadius, bottom, top, material) {
    arena.add(mesh(new THREE.CylinderGeometry(topRadius, baseRadius, top - bottom, 48),
      material, 0, (bottom + top) / 2, 0));
  }
  // Slender fins sit inside the upper drum's lip. Its simple round clearance covers them all.
  function box(x, z, bottom, top, width, depth, yaw, material, protectsCamera = true) {
    const part = mesh(new THREE.BoxGeometry(width, top - bottom, depth), material, x, (top + bottom) / 2, z);
    part.rotation.y = yaw;
    arena.add(part);
    if (!protectsCamera) return;
    const corners = [-width / 2, width / 2].flatMap(dx => [-depth / 2, depth / 2].map(dz => {
      const p = part.localToWorld(new THREE.Vector3(dx, 0, dz));
      return [p.x, p.z];
    }));
    const centre = part.getWorldPosition(new THREE.Vector3());
    columns.push(prism(centre.x, centre.z, hull(corners), top));
  }

  // The plaza meets dry paving across its full width on the coarsest terrain grid.
  // The drum's foundation and the plaza skirt both extend below the waterline.
  // The inland edge stays outside the walk radius, where the camera can approach its prism.
  box(0, 14.75, -9, 0.4, 58, 39.5, 0, concrete);
  drum(27.4, 27.4, -9, 1.3, concrete);
  drum(23.8, 23.8, 0.9, 7.2, windows);
  drum(26.2, 24.0, 6.6, 8.4, limestone);
  drum(26.1, 26.1, 8.4, 18.5, windows);
  for (const sill of [11.8, 15.2]) drum(26.2, 26.2, sill, sill + 0.22, metal);
  for (let i = 0; i < 48; i++) {
    const yaw = i * Math.PI / 24;
    box(26.05 * Math.sin(yaw), 26.05 * Math.cos(yaw), 8.35, 18.6, 1.78, 0.85, yaw, limestone, false);
  }
  drum(26.7, 26.7, 18.5, 19.4, limestone);
  drum(25.8, 26.4, 19.4, 20.1, metal);
  for (const [r, top] of [[27.4, 1.3], [26.7, 20.1]]) {
    columns.push({ x: arena.position.x, z: arena.position.z, r, top });
  }

  // The four solid stair towers interrupt the repeating bays. A low canopy between
  // the front pair shelters the dark entrance at the end of the slate approach.
  for (let i = 0; i < 4; i++) {
    const yaw = (i + 0.5) * Math.PI / 2;
    const dx = Math.sin(yaw), dz = Math.cos(yaw);
    box(25.2 * dx, 25.2 * dz, -4, 18.3, 4.3, 5.8, yaw, concrete);
    box(28.13 * dx, 28.13 * dz, 4.2, 16.8, 1.45, 0.12, yaw, windows);
  }
  box(0, 24.3, 5, 5.85, 22, 8, 0, limestone);
  // The straight bank of glazed doors projects from the curved lower wall. Crossbars,
  // mullions and a shallow step separate the entrance from its shaded recess at walk height.
  box(0, 22.1, 1.3, 4.9, 18, 4.2, 0, windows, false);
  for (const y of [2.35, 4.05]) box(0, 24.27, y, y + 0.14, 18, 0.16, 0, limestone, false);
  for (let x = -9; x <= 9; x += 2.25) box(x, 24.30, 1.3, 4.9, 0.16, 0.16, 0, metal, false);
  box(0, 25.7, 0.4, 0.95, 18.5, 4.8, 0, concrete);
  for (const x of [-9.6, -3.2, 3.2, 9.6]) {
    box(x, 26.8, 0.4, 5, 0.7, 0.7, 0, metal);
  }
  mergeStill(arena);
  arena.userData.cameraColumns = columns;
  return arena;
}
