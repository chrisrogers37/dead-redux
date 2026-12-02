import * as THREE from "three";
import { hull, prism } from "./collide.js";
import { FACING } from "./ground.js";
import { mergeStill, mesh } from "./landmarks.js";

// A Collegiate Gothic hall on the far edge of the quadrangle. Local +z faces the lawn.
export function collegeHall() {
  const hall = new THREE.Group();
  const angle = FACING + 0.17, radius = 128;
  hall.rotation.y = angle;
  hall.position.set(-radius * Math.sin(angle), 0, -radius * Math.cos(angle));
  hall.updateMatrixWorld();

  const stone = new THREE.MeshLambertMaterial({ color: 0xa15849 });
  const trim = new THREE.MeshLambertMaterial({ color: 0xd8c49c });
  const slate = new THREE.MeshLambertMaterial({ color: 0x525965 });
  const glass = new THREE.MeshLambertMaterial({ color: 0x557185 });
  function box(x, y, z, width, height, depth, material) {
    hall.add(mesh(new THREE.BoxGeometry(width, height, depth), material, x, y, z));
  }
  function profile(points, depth, material, x, y, z, turn = 0) {
    const shape = new THREE.Shape(points.map(([px, py]) => new THREE.Vector2(px, py)));
    const part = mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }), material, x, y, z);
    part.rotation.y = turn;
    hall.add(part);
  }
  // The high window and its two ranks of smaller neighbours share the same pointed head.
  function windowBay(x, sill, face, width, height) {
    const rim = 0.28;
    const pointed = (w, h) => [[-w / 2, 0], [w / 2, 0], [w / 2, h * 0.70],
      [w * 0.34, h * 0.85], [0, h], [-w * 0.34, h * 0.85], [-w / 2, h * 0.70]];
    profile(pointed(width, height), 0.2, trim, x, sill, face);
    profile(pointed(width - 2 * rim, height - 2 * rim), 0.08, glass, x, sill + rim, face + 0.2);
    const divisions = width > 4 ? 4 : 2;
    for (let pane = 1; pane < divisions; pane++) {
      const offset = pane / divisions - 0.5;
      const bar = height * (0.97 - 0.48 * Math.abs(offset));
      box(x + width * offset, sill + bar / 2, face + 0.30, rim, bar, 0.10, trim);
    }
    box(x, sill + height * 0.66, face + 0.30, width - rim, rim, 0.10, trim);
  }

  // The granite skirt runs below the sloping bank. The ridge runs along the wings,
  // with a cross gable facing the concert lawn.
  // The wings stand on the shore. A low stone terrace runs from dry lawn to
  // the far wall so water never shows between the grass and the building.
  const terrace = new THREE.MeshLambertMaterial({ color: 0x968575 });
  box(0, -5.3, 1, 47, 11.5, 19, terrace);
  box(0, 0, 0, 41, 22, 10, stone);
  profile([[-5.3, 0], [5.3, 0], [0, 4.4]], 41.4, slate, -20.7, 11, 0, Math.PI / 2);
  box(0, 0, 1, 12, 28, 11, stone);
  profile([[-6, 0], [6, 0], [0, 6.2]], 11, stone, 0, 14, -4.5);
  profile([[-6.3, 0], [0, 6.6], [6.3, 0], [6.3, 0.65], [0, 7.25], [-6.3, 0.65]],
    11.5, slate, 0, 13.6, -4.7);
  windowBay(0, 7.0, 6.5, 8.2, 8.6);
  box(0, 3.3, 6.6, 3.8, 5.8, 0.35, trim);
  box(0, 3.15, 6.8, 3.2, 5.4, 0.15, slate);
  box(0, 3.15, 6.9, 0.14, 5.4, 0.15, trim);
  for (const side of [-1, 1]) {
    for (const bay of [8.3, 12.8, 17.3]) {
      windowBay(side * bay, 3.1, 5, 2.8, 3.1);
      windowBay(side * bay, 7.1, 5, 2.8, 3.1);
    }
    box(side * 13.25, 6.65, 5.05, 14.5, 0.32, 0.55, trim);
    box(side * 5.8, 3.8, 6.6, 1, 15, 1, stone);
    box(side * 5.8, 11.4, 6.6, 1.18, 0.45, 1.18, trim);
    box(side * 15.5, 14.25, -1.2, 1.65, 4.5, 2.15, stone);
    box(side * 15.5, 16.55, -1.2, 1.95, 0.5, 2.45, trim);
  }

  // The wings, their ridge and the projecting gable have different heights. Keep
  // the third-person boom out where it can reach the hall from the ring road.
  const columns = [];
  function column(left, right, back, front, top) {
    const corners = [left, right].flatMap(x => [back, front].map(z => {
      const p = hall.localToWorld(new THREE.Vector3(x, 0, z));
      return [p.x, p.z];
    }));
    const centre = hall.localToWorld(new THREE.Vector3((left + right) / 2, 0, (back + front) / 2));
    columns.push(prism(centre.x, centre.z, hull(corners), top));
  }
  column(-23.5, 23.5, -8.5, 10.5, 0.45);
  for (let step = 0; step < 4; step++) {
    const fraction = 1 - step / 4;
    column(-20.7, 20.7, -5.3 * fraction, 5.4 * fraction, 11 + 4.4 * (step + 1) / 4);
    column(-6.4 * fraction, 6.4 * fraction, -4.7, 6.8, 14.25 + 6.6 * (step + 1) / 4);
  }
  for (const x of [-5.8, 5.8]) column(x - 0.6, x + 0.6, 6, 7.2, 11.65);
  column(-4.1, 4.1, 6.5, 6.86, 15.6);
  column(-1.9, 1.9, 6.5, 7, 6.2);
  for (const x of [-15.5, 15.5]) column(x - 1, x + 1, -2.45, 0.05, 16.8);
  mergeStill(hall);
  hall.name = "college-hall";
  hall.userData.cameraColumns = columns;
  return hall;
}
