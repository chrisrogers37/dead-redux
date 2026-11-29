/* eslint-disable */

/* The bears are solid to the walker. A walker nearer a bear's centre than `reach`, on the ground, goes back out to `reach` along
   the line from the bear, so a held walk slides along the column instead of passing through it. `spots` are the bears' positions.
   Where two bears' reaches overlap, a walker inside or at the edge of both goes to where their edges cross, on its side of the line
   between them; the check repeats, at most four times, until the walker stands outside every reach. */
export function keepOut(walker, spots, reach) {
  const dist = (s) => Math.hypot(walker.x - s.x, walker.z - s.z);
  for (let pass = 0; pass < 4; pass++) {
    const near = spots.filter((s) => dist(s) < reach + 1e-9).sort((p, q) => dist(p) - dist(q));
    if (!near.some((s) => dist(s) < reach - 1e-9)) return;
    const [a, b] = near;
    if (!b) {
      const d = dist(a);
      /* Right on a bear's centre there is no line from it, so the walker steps back against its heading. */
      const ux = d > 1e-9 ? (walker.x - a.x) / d : Math.sin(walker.heading), uz = d > 1e-9 ? (walker.z - a.z) / d : Math.cos(walker.heading);
      walker.x = a.x + ux * reach; walker.z = a.z + uz * reach;
    } else {
      const ex = b.x - a.x, ez = b.z - a.z, e = Math.hypot(ex, ez), nx = -ez / e, nz = ex / e;
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, half = Math.sqrt(Math.max(0, reach * reach - (e * e) / 4));
      let side = (walker.x - mx) * nx + (walker.z - mz) * nz;
      /* Right on the line between the two, the walker steps out to its left. */
      if (Math.abs(side) < 1e-9) side = -Math.cos(walker.heading) * nx + Math.sin(walker.heading) * nz || 1;
      walker.x = mx + Math.sign(side) * nx * half; walker.z = mz + Math.sign(side) * nz * half;
    }
  }
}

/* How near a walk comes to a bear's centre, in either view (main.js): one bear's snout tip meets another's flank 1.5 m from its centre,
   and a snout tip ends 2.4 m ahead of it. In first person the camera stands where the visitor's bear would, so a bear's snout tip stays
   1.5 m from the eye, clear of the camera's 0.5 m near plane at any pitch and through the walking bob. Neighbours stay at least 5.9 m
   apart on the line's tightest bend, so the reaches overlap there. */
export const BODY_REACH = 3.9;

/* The stage is solid to the third-person camera as well: it stands for a column, a vertical cylinder `r` round (x, z) from the ground
   up to `top`. How far the line from `o` along the unit direction `d` goes before it enters one, through its side or, falling from
   above, through its top; Infinity if it never does, or if the column stands around `o`. From outside, the side's two crossings lie
   both ahead or both behind, and straight up meets neither. */
export function enterColumn(o, d, { x, z, r, top }) {
  const ox = o.x - x, oz = o.z - z, c = ox * ox + oz * oz - r * r;
  const a = d.x * d.x + d.z * d.z, b = ox * d.x + oz * d.z, q = b * b - a * c;
  if (a < 1e-9 || c < 0 || q < 0) return Infinity;
  const w = Math.sqrt(q), t0 = (-b - w) / a, t1 = (-b + w) / a;
  if (t0 < 0) return Infinity;
  if (o.y + d.y * t0 <= top) return t0;
  return o.y + d.y * t1 <= top ? (top - o.y) / d.y : Infinity;
}

/* The same for a prism, the stage's column as the camera keeps out of it (ground.js stageColumn): `poly`, a convex outline seen from
   above, counter-clockwise as `hull` gives one, standing from the ground up to `top`. The line enters the outline where it has
   crossed in past every edge it crosses in by, and leaves it where it first crosses out by one; Infinity if it never does, if it
   runs level outside an edge, or if the outline stands around `o`, as for enterColumn: from inside, the line has crossed in by
   every edge it crosses in by behind `o`. Where the prism says how far its corners stand from (x, z) (`prism`), a line is not
   tried against its edges if, seen from above, it misses the circle `r` round (x, z), or starts outside that circle heading away
   from (x, z): it meets no corner's circle ahead. A prism that does not say is taken to reach every line, and is tried. Nothing
   is made: the frame's camera calls it (boom.js). */
export function enterPrism(o, d, { x = 0, z = 0, r = Infinity, poly, top }) {
  const a = d.x * d.x + d.z * d.z;
  if (a < 1e-9) return Infinity;
  const ox = o.x - x, oz = o.z - z, b = ox * d.x + oz * d.z, c = ox * ox + oz * oz - r * r;
  if (b * b < a * c || (c > 0 && b >= 0)) return Infinity;
  let t0 = -Infinity, t1 = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], nx = b[1] - a[1], nz = a[0] - b[0];
    const from = (o.x - a[0]) * nx + (o.z - a[1]) * nz, way = d.x * nx + d.z * nz;
    if (way === 0) { if (from > 0) return Infinity; continue; }
    const t = -from / way;
    if (way < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
  }
  if (t0 > t1 || t0 < 0) return Infinity;
  if (o.y + d.y * t0 <= top) return t0;
  return o.y + d.y * t1 <= top ? (top - o.y) / d.y : Infinity;
}

/* A prism as the walk's camera keeps out of one (boom.js): the convex outline `poly` round (x, z), counter-clockwise as `hull` gives
   one, standing from the ground up to `top`; and `r`, how far from (x, z) its furthest corner stands, so that a line that misses
   the circle `r` round (x, z) (enterPrism), or a place further from (x, z) than that and the camera's room more (boom.js), is
   not tried against its edges. */
export function prism(x, z, poly, top) {
  let r = 0;
  for (const [px, pz] of poly) r = Math.max(r, Math.hypot(px - x, pz - z));
  return { x, z, r, top, poly };
}

/* A convex outline `by` m in from `poly` all round, or out from it where `by` is less than 0: each edge moved in along its own square,
   each corner to where its two edges, moved, meet; counter-clockwise, as `poly` is. An edge shorter than its two corners' turns
   take up comes out turned back, its two corners crossed, as a few centimetres' edge of a stage's reach does (stage.js
   reachRound); the hull of what this gives leaves it out (ground.js stageColumn). */
export function inset(poly, by) {
  const n = poly.length, out = [];
  for (let i = 0; i < n; i++) {
    const p = poly[(i + n - 1) % n], a = poly[i], b = poly[(i + 1) % n];
    const e0x = a[0] - p[0], e0z = a[1] - p[1], l0 = Math.hypot(e0x, e0z), e1x = b[0] - a[0], e1z = b[1] - a[1], l1 = Math.hypot(e1x, e1z);
    /* The two edges' inward squares, and the way in along their middle to where the moved edges meet. */
    const n0x = -e0z / l0, n0z = e0x / l0, n1x = -e1z / l1, n1z = e1x / l1, mx = n0x + n1x, mz = n0z + n1z, m = mx * n1x + mz * n1z || 1;
    out.push([a[0] + (mx * by) / m, a[1] + (mz * by) / m]);
  }
  return out;
}

/* A landmark stands clear of the bears' line when, seen from above, every point of the line keeps CLEAR from all of it: a bear's
   half-width, 1.5 m (bears.js), and a quarter metre more. */
export const CLEAR = 1.75;

/* The convex hull of points [x, z], counter-clockwise: a landmark's outline seen from above (path.js). */
export function hull(points) {
  const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  /* One side of the hull, along `list`: a point where the outline would not turn left is dropped. */
  const side = (list) => {
    const h = [];
    for (const q of list) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); }
    return h.slice(0, -1);
  };
  return side(p).concat(side(p.reverse()));
}

/* How far a point stands outside a convex outline given counter-clockwise, or, negative, how deep inside it. */
export function outside(poly, x, z) {
  let inside = poly.length > 2, d = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % poly.length], ex = bx - ax, ez = bz - az, wx = x - ax, wz = z - az;
    if (ex * wz - ez * wx < 0) inside = false;
    const t = Math.max(0, Math.min(1, (wx * ex + wz * ez) / (ex * ex + ez * ez || 1)));
    d = Math.min(d, Math.hypot(wx - ex * t, wz - ez * t));
  }
  return inside ? -d : d;
}

/* An outline of `sides` straight edges round (x, z), counter-clockwise as `hull` gives one: each edge touches the circle `r` m round
   it at its middle, and one edge's middle stands on the bearing `turn` (rad, the way (sin, cos) points), so a walk straight at the
   centre from there stops `r` m from it, square to that edge. */
export function ring(x, z, r, sides, turn = 0) {
  const out = r / Math.cos(Math.PI / sides);
  return hull(Array.from({ length: sides }, (_, k) => {
    const a = turn + ((k + 0.5) * 2 * Math.PI) / sides;
    return [x + out * Math.sin(a), z + out * Math.cos(a)];
  }));
}

/* Moves a walker inside a convex outline (`hull`'s) out to the nearest point of its edge, so a held walk slides along the edge instead
   of passing in; one on the edge or outside it stays where it is, and so does one that stands nowhere, with no finite x or z. */
export function keepOutside(walker, poly) {
  if (!Number.isFinite(walker.x) || !Number.isFinite(walker.z)) return;
  let d = Infinity, nx = 0, nz = 0;
  for (let i = 0; i < poly.length; i++) {
    const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % poly.length], ex = bx - ax, ez = bz - az, wx = walker.x - ax, wz = walker.z - az;
    if (ex * wz - ez * wx < 0) return;
    const t = Math.max(0, Math.min(1, (wx * ex + wz * ez) / (ex * ex + ez * ez || 1))), px = ax + ex * t, pz = az + ez * t;
    const far = Math.hypot(walker.x - px, walker.z - pz);
    if (far < d) { d = far; nx = px; nz = pz; }
  }
  if (poly.length > 2) { walker.x = nx; walker.z = nz; }
}

/* Where a landmark stands so the bears' line passes clear of it: at its song's point (x, z) if every point of the line `pts` ([x, z])
   keeps CLEAR outside its outline `poly`, given in its own frame and turned `rot` about the vertical as the landmark is; else at the
   nearest spot where they do, searched on rings 0.25 m apart in 32 directions, the roomiest spot of the first ring that has one. A
   landmark with no such spot within `within` metres stays at its point. */
export function standClear(x, z, rot, poly, pts, within = 20) {
  const c = Math.cos(rot), s = Math.sin(rot), reach = Math.max(0, ...poly.map(([px, pz]) => Math.hypot(px, pz)));
  const near = pts.filter(([px, pz]) => Math.hypot(px - x, pz - z) < reach + CLEAR + within)
    .sort((a, b) => Math.hypot(a[0] - x, a[1] - z) - Math.hypot(b[0] - x, b[1] - z));
  /* The least room the line leaves a landmark standing at (cx, cz), each point taken into the landmark's frame, the points nearest the
     song's point first. The search stops at the first point closer than CLEAR, since a caller only asks whether the room reaches CLEAR and
     then compares rooms that do. */
  const room = (cx, cz) => {
    let m = Infinity;
    for (const [px, pz] of near) {
      const dx = px - cx, dz = pz - cz;
      m = Math.min(m, outside(poly, dx * c - dz * s, dx * s + dz * c));
      if (m < CLEAR) return m;
    }
    return m;
  };
  if (room(x, z) >= CLEAR) return { x, z };
  for (let r = 0.25; r <= within; r += 0.25) {
    let best = null;
    for (let k = 0; k < 32; k++) {
      const cx = x + r * Math.cos((k * Math.PI) / 16), cz = z + r * Math.sin((k * Math.PI) / 16), m = room(cx, cz);
      if (m >= CLEAR && (!best || m > best.m)) best = { x: cx, z: cz, m };
    }
    if (best) return { x: best.x, z: best.z };
  }
  return { x, z };
}
