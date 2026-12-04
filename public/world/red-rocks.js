import * as THREE from "three";
import { hull, prism } from "./collide.js";
import { FACING } from "./ground.js";

const OUTLINE = [[-0.94, -0.4], [-0.63, -0.91], [0.27, -1], [0.83, -0.56], [1, 0.28], [0.62, 0.88], [-0.39, 0.95], [-1, 0.44]];
const LEDGES = [[-0.48, 1.04], [0.12, 1], [0.31, 0.92], [0.38, 0.86], [0.65, 0.75], [0.83, 0.56], [1, 0.31]];
const STRATA = [0x67372c, 0x945239, 0xb4724b, 0x9d533b, 0xad6448, 0x854634];

// Creation and Ship Rock, scaled to the island. Their skirts flare at the shoreline
// and their tilted sandstone bands have enough height to read on the small view.
export function redRocks() {
  const positions = [], colors = [], indices = [], columns = [];
  const turn = FACING + Math.PI, sin = Math.sin(turn), cos = Math.cos(turn);
  const tone = new THREE.Color();
  const sides = OUTLINE.length;

  function face(points, color) {
    tone.setHex(color);
    const start = positions.length / 3;
    for (const point of points) {
      positions.push(...point);
      colors.push(tone.r, tone.g, tone.b);
    }
    for (let i = 1; i + 1 < points.length; i++) indices.push(start, start + i, start + i + 1);
  }

  function outcrop(across, depth, width, thickness, height, lean, ridge) {
    const rings = LEDGES.map(([level, taper]) => OUTLINE.map(([dx, dz], i) => {
      const rise = Math.max(0, level);
      const skirt = 0.16 * Math.max(0, 1 - 3 * rise);
      const x = across + width * (taper + skirt) * dx + rise * lean;
      const z = depth + thickness * taper * dz - 9 * rise;
      return [x * cos + z * sin, height * (level + ridge[i] * rise), z * cos - x * sin];
    }));

    face(rings[0], STRATA[0]);
    for (let k = 0; k < STRATA.length; k++) {
      const low = rings[k], high = rings[k + 1];
      for (let i = 0; i < sides; i++) {
        const next = (i + 1) % sides;
        face([low[i], high[i], high[next], low[next]], STRATA[k]);
      }
    }
    face([...rings.at(-1)].reverse(), STRATA.at(-1));

    const points = rings.flat();
    const outline = hull(points.map(([x, , z]) => [x, z]));
    columns.push(prism(across * cos + depth * sin, depth * cos - across * sin, outline, Math.max(...points.map(p => p[1]))));
  }

  outcrop(29, 132, 15, 14, 45, 2, [-0.07, -0.03, 0.04, 0.08, 0.03, -0.08, -0.14, -0.13]);
  outcrop(-29, 131, 14, 14, 32, -5, [-0.09, -0.06, -0.02, 0.08, 0.06, -0.01, -0.11, -0.16]);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  const rock = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  rock.name = "red-rocks";
  rock.userData.cameraColumns = columns;
  return rock;
}
