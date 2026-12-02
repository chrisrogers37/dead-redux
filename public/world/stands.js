import * as THREE from "three";
import { hull, prism } from "./collide.js";
import { FACING } from "./ground.js";

// Eight corners per block: inner face first, lower edge before upper, left before right.
const FACES = [
  0, 2, 3, 0, 3, 1,   2, 6, 7, 2, 7, 3,   1, 3, 7, 1, 7, 5,
  4, 5, 7, 4, 7, 6,   0, 4, 6, 0, 6, 2,   0, 1, 5, 0, 5, 4,
];

// Two wings of an open football bowl. The first row is beyond the walkable ring
// road, and the gap on the stage axis leaves the band silhouetted against the sky.
export function stadiumStands() {
  const positions = [], colours = [], indices = [], columns = [];
  const concrete = new THREE.Color(0x998e79), fascia = new THREE.Color(0xc2b7a2);
  const benches = new THREE.Color(0x476d8a), upperBenches = new THREE.Color(0x995d50);
  const sections = 5, span = 0.155;
  for (const wing of [-1, 1]) for (let section = 0; section < sections; section++) {
    const angle = FACING + Math.PI + wing * (0.078 + (section + 0.5) * span);
    const a = angle - span / 2, b = angle + span / 2;
    const x0 = Math.sin(a), x1 = Math.sin(b), z0 = Math.cos(a), z1 = Math.cos(b);
    // A section follows a chord. Fractions across it leave an aisle between
    // neighbouring blocks of benches while their concrete terraces meet.
    function block(left, right, inner, outer, bottom, top, colour) {
      const start = positions.length / 3;
      for (const radius of [inner, outer]) for (const y of [bottom, top]) for (const t of [left, right]) {
        positions.push(radius * THREE.MathUtils.lerp(x0, x1, t), y,
          radius * THREE.MathUtils.lerp(z0, z1, t));
        colours.push(colour.r, colour.g, colour.b);
      }
      for (const corner of FACES) indices.push(start + corner);
    }

    // Camera clearance follows the rake of the rows. An eye looking down over a
    // front bench can pass well below the back row and still see the bear.
    function cameraStep(inner, outer, top) {
      const footprint = hull([inner, outer].flatMap(r => [[r * x0, r * z0], [r * x1, r * z1]]));
      const middle = (inner + outer) / 2;
      columns.push(prism(middle * Math.sin(angle), middle * Math.cos(angle), footprint, top));
    }

    // Separate seat backs break up the long benches, especially along the skyline.
    function seats(front, level, colour) {
      block(0.07, 0.93, front + 0.42, front + 1.27, level, level + 0.4, colour);
      const count = 14, width = 0.86 / count;
      for (let seat = 0; seat < count; seat++) {
        const left = 0.07 + seat * width;
        block(left + 0.006, left + width - 0.006, front + 1.04, front + 1.27, level + 0.4, level + 0.95, colour);
      }
    }

    // Lower terraces rise directly from the bank. Their skirts reach beneath
    // the sloping shore, including the coarsest tier's triangles.
    for (let row = 0; row < 7; row++) {
      const front = 122 + 1.65 * row, level = 3.4 + 1.05 * row;
      block(0, 1, front, front + 1.65, -12, level, concrete);
      seats(front, level, benches);
      cameraStep(front, front + 1.65, level + 0.95);
    }

    // A recessed concourse under the overhanging upper deck. The openings
    // between piers and the stair aisles can be read from across the field.
    block(0.04, 0.12, 131.5, 134.1, 7, 12.9, concrete);
    block(0.88, 0.96, 131.5, 134.1, 7, 12.9, concrete);
    block(0, 1, 128.7, 139, 12.9, 13.9, fascia);
    cameraStep(128.7, 139, 13.9);
    for (let row = 0; row < 5; row++) {
      const front = 129.2 + 1.9 * row, level = 14 + 1.1 * row;
      block(0, 1, front, front + 1.9, 13.9, level, concrete);
      seats(front, level, upperBenches);
      cameraStep(front, front + 1.9, level + 0.95);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  geometry.setIndex(indices);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  mesh.userData.cameraColumns = columns;
  mesh.name = "stadium-stands";
  return mesh;
}
