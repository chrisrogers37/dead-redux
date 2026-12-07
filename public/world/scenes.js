/* Versioned recipes for the existing turf buffer and the species of already placed trees.
   The features are several metres wide so the coarser phone grid still draws them. */
const ease = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const toLine = (position, period) => Math.abs(position - period * Math.round(position / period));

/** @type {Map<string, { rocks?: boolean, coliseum?: boolean, hall?: boolean, stands?: boolean, arena?: boolean, interior?: string, terrain?: string, low?: number, high?: number,
 * summit?: number, accent?: number, pattern?: (x: number, z: number) => number, groves?: (x: number, z: number) => number }>} */
const SCENES = new Map([
  ["red-rocks-v1", { rocks: true }],
  ["red-rocks-v2", { terrain: "red-rocks" }],
  ["oakland-auditorium-v1", { interior: "oakland" }],
  ["oakland-coliseum-arena-v1", { interior: "coliseum" }],
  ["shoreline-v1", { terrain: "shoreline" }],
  ["winterland-interior-v1", { interior: "winterland" }],
  ["charlotte-coliseum-v1", { coliseum: true }],
  ["quadrangle-v1", {
    hall: true,
    low: 0x436446,
    high: 0x698354,
    summit: 0x7b885e,
    accent: 0xb9b29a,
    pattern: (x, z) => {
      const walks = Math.min(toLine(x + 6, 36), toLine(z - 3, 36));
      return 0.88 * (1 - ease(2, 5, walks));
    },
    groves: (x, z) => Math.hypot(x, z) > 92 ? 0.55 : 0.1,
  }],
  ["summer-stadium-v1", {
    stands: true,
    low: 0x526a31,
    high: 0x788745,
    summit: 0x9b9656,
    accent: 0x9ca14f,
    pattern: (x, z) => 0.43 * (0.5 + 0.5 * Math.cos((z + x * 0.25) * Math.PI / 10)),
    groves: (x, z) => x + z > 25 ? 0.75 : 0.96,
  }],
  ["msg-interior-v1", { interior: "garden" }],
  ["arena-arrival-v1", {
    arena: true,
    low: 0x596069,
    high: 0x757c86,
    summit: 0x848b93,
    accent: 0x9da1a5,
    pattern: (x, z) => {
      const along = z + x * 0.55, across = x - z * 0.55;
      const edge = toLine(across + 4, 28);
      const slabs = 0.18 * (0.5 + 0.5 * Math.cos(along * Math.PI / 13));
      return slabs + 0.64 * (1 - ease(2, 5, edge));
    },
    groves: (x, z) => x - z * 0.55 > 26 ? 0.7 : 0.28,
  }],
]);

export function worldScene(id) {
  return SCENES.get(id);
}
