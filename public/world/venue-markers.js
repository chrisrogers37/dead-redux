import * as THREE from "three";

const COLUMNS = 4;
const TILE_WIDTH = 192;
const TILE_HEIGHT = 88;
const WIDTH = 3.4;
const DEPTH = 1.55;
const CORNERS = [[-1, 1], [-1, -1], [1, -1], [1, 1]];
const QUIET = [0.63, 0.58, 0.51];
const LIT = [1, 0.92, 0.76];

function paint(ctx, title, index, { base, rim }) {
  const x = (index % COLUMNS) * TILE_WIDTH;
  const y = Math.floor(index / COLUMNS) * TILE_HEIGHT;
  ctx.fillStyle = base;
  ctx.fillRect(x, y, TILE_WIDTH, TILE_HEIGHT);
  ctx.strokeStyle = rim;
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 6, y + 6, TILE_WIDTH - 12, TILE_HEIGHT - 12);
  ctx.fillStyle = rim;
  ctx.font = "bold 30px serif";
  ctx.textAlign = "center";
  const motif = /drums/i.test(title) ? "◉" : /space|star|moon/i.test(title) ? "✦" : /rose|sugar|scarlet/i.test(title) ? "✿" : /railroad|jack|train/i.test(title) ? "◇" : "☼";
  ctx.fillText(motif, x + TILE_WIDTH / 2, y + 42);
  ctx.fillStyle = "#fff1d5";
  ctx.font = "bold 17px sans-serif";
  ctx.fillText(title, x + TILE_WIDTH / 2, y + 67, TILE_WIDTH - 24);
}

// The world uses these floor-level anchors for its setlist and cue. One attributed mesh draws the entire atlas.
export function buildVenueMarkers(scene, path, landmarkU, tracks, { ground, fits, palette, name, place }) {
  const landmarks = [];
  if (!tracks.length) return { landmarks, cue() {} };
  const canvas = document.createElement("canvas");
  canvas.width = TILE_WIDTH * COLUMNS;
  const rows = Math.ceil(tracks.length / COLUMNS);
  canvas.height = rows * TILE_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return { landmarks, cue() {} };

  const positions = [], uvs = [], colors = [], indices = [];
  for (const [index, { title }] of tracks.entries()) {
    const u = landmarkU[index], p = path.at(u), t = path.tangentAt(u);
    const rightX = -t.z, rightZ = t.x;
    const side = [4, -4, 2, -2].find((offset) => fits(p.x + offset * rightX, p.z + offset * rightZ, WIDTH / 2)) ?? 0;
    const near = { x: p.x + side * rightX, z: p.z + side * rightZ };
    const { x, z, tangent } = place?.(near, WIDTH / 2, DEPTH / 2) ?? { ...near, tangent: t };
    const anchor = new THREE.Group();
    anchor.position.set(x, ground(x, z), z);
    anchor.userData.reach = WIDTH / 2;
    landmarks.push(anchor);
    paint(ctx, title, index, palette);
    for (const [across, along] of CORNERS) {
      const px = x + -across * tangent.z * WIDTH / 2 + along * tangent.x * DEPTH / 2;
      const pz = z + across * tangent.x * WIDTH / 2 + along * tangent.z * DEPTH / 2;
      positions.push(px, ground(px, pz) + 0.13, pz);
      uvs.push(((index % COLUMNS) + (across > 0 ? 1 : 0)) / COLUMNS,
        1 - (Math.floor(index / COLUMNS) + (along > 0 ? 0 : 1)) / rows);
      colors.push(...QUIET);
    }
    const v = 4 * index;
    indices.push(v, v + 1, v + 2, v, v + 2, v + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  const tint = new THREE.Float32BufferAttribute(colors, 3);
  tint.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("color", tint);
  geometry.setIndex(indices);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map, vertexColors: true, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  scene.add(mesh);

  let active = -1;
  function cue(index) {
    if (index === active) return;
    for (let k = 0; k < 4; k++) {
      if (active >= 0) tint.setXYZ(active * 4 + k, ...QUIET);
      tint.setXYZ(index * 4 + k, ...LIT);
    }
    tint.needsUpdate = true;
    active = index;
  }
  return { landmarks, cue };
}
