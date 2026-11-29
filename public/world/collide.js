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
   of passing in; one on the edge or outside it stays where it is. */
export function keepOutside(walker, poly) {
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
