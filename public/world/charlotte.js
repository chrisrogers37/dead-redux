import * as THREE from "three";
import { hull, prism } from "./collide.js";
import { FACING } from "./ground.js";
import { mergeStill, mesh } from "./landmarks.js";

const BAYS = 44;
const WIDTH = 40, DEPTH = 26;
const WALL = 0.94, EAVE = 1.015;
const angleAt = (bay) => bay * 2 * Math.PI / BAYS;
const at = (bay, scale) => [WIDTH * scale * Math.sin(angleAt(bay)), DEPTH * scale * Math.cos(angleAt(bay))];

// The Tyvola Road Coliseum's broad elliptical concourse and diamond windows.
// The shell stands on the shore behind the stage, outside the walking loop.
export function charlotteColiseum() {
  const arena = new THREE.Group();
  arena.name = "charlotte-coliseum";
  const facing = FACING - 0.12;
  arena.rotation.y = facing;
  arena.position.set(-146 * Math.sin(facing), 0, -146 * Math.cos(facing));
  arena.updateMatrixWorld();

  const stone = new THREE.MeshLambertMaterial({ color: 0xa58a6e, flatShading: true });
  const wall = new THREE.MeshLambertMaterial({ color: 0xc6a783, flatShading: true });
  const trim = new THREE.MeshLambertMaterial({ color: 0xd8bfa0, flatShading: true });
  const glass = new THREE.MeshLambertMaterial({ color: 0x4b6670 });
  const recess = new THREE.MeshLambertMaterial({ color: 0x56483e, flatShading: true });
  const roof = new THREE.MeshLambertMaterial({ color: 0x69767a, flatShading: true });

  function shell(upper, lower, bottom, top, material) {
    const geometry = new THREE.CylinderGeometry(upper, lower, top - bottom, BAYS).scale(WIDTH, 1, DEPTH);
    arena.add(mesh(geometry, material, 0, (bottom + top) / 2, 0));
  }

  shell(1, 1, -36, 1.8, stone);
  shell(0.9, 0.9, 1.55, 5.5, recess);
  shell(EAVE, EAVE, 5.35, 6.45, trim);
  shell(WALL, WALL, 6.3, 15.15, wall);
  shell(1, WALL, 14.95, 16.2, trim);
  shell(0.78, 0.986, 16.14, 19.35, roof);

  // Place each window on a wall facet, just ahead of it, and give every
  // second bay a pier under the continuous concourse lip.
  const frame = new THREE.BoxGeometry(1.84, 1.84, 0.18).rotateZ(Math.PI / 4);
  const pane = new THREE.BoxGeometry(1.43, 1.43, 0.08).rotateZ(Math.PI / 4);
  const pier = new THREE.BoxGeometry(1.26, 4, 1.85);
  for (let bay = 0; bay < BAYS; bay++) {
    const [ax, az] = at(bay, WALL), [bx, bz] = at(bay + 1, WALL);
    const x = (ax + bx) / 2, z = (az + bz) / 2;
    const yaw = Math.atan2(az - bz, bx - ax);
    const add = (geometry, material, y, inset) => {
      const part = mesh(geometry, material, x + inset * Math.sin(yaw), y, z + inset * Math.cos(yaw));
      part.rotation.y = yaw;
      arena.add(part);
    };
    add(frame, trim, 10.55, 0.06);
    add(pane, glass, 10.55, 0.15);
    if (bay % 2 === 0) add(pier, stone, 3.55, -0.12);
  }

  const outline = hull(Array.from({ length: BAYS }, (_, bay) => {
    const [x, z] = at(bay, EAVE);
    const world = arena.localToWorld(new THREE.Vector3(x, 0, z));
    return [world.x, world.z];
  }));
  mergeStill(arena);
  arena.userData.cameraColumns = [prism(arena.position.x, arena.position.z, outline, 19.35)];
  return arena;
}
