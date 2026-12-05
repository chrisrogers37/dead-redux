/* eslint-disable */
import { BODY_REACH, keepOut, keepOutside, outside } from "./collide.js";
import { BOUND, PLATFORM_REACH } from "./ground.js";

/* Where a walk starts, with no three import so that vitest can load it. A walk is the visitor's own: their bear stands where the
   walker does. Every other camera (the descent, attract, and the ride's two, follow and drift) walks the bear in its place in the
   bears' line, so leaving one would leave the bear there; instead a walk starts where the bear last stood in a walk. A spot is
   { x, z, heading }.
   `limits` is what a walk's frame keeps the walker to (walkLimits): within `bound` of the island's centre, out of the stage's reach
   `stage`, a convex outline seen from above (collide.js), out of the reach `treeReach` round each tree's foot, and out of the reach
   `bearReach` round each of the bears' spots, `bears` (collide.js). `trees(x, z, r)` is the trees a walker at (x, z) could stand
   within `r` of, each with its foot's `x` and `z`: the few near it, so a frame does not try every tree on the island. */

/* The limits of the world's walk: within BOUND of the island's centre, out of the stage's reach `stage`, the outline round the
   show's stage that keeps every part of the visitor's bear out of it (stage.js reachRound), out of `treeReach` round each tree that
   `trees` finds near the walker (trees.js), and out of BODY_REACH round each of `bears` (collide.js). `bears` is held, not copied: it
   is the bears' live spots, which a walk reads when it begins and which the downgrade truncates in place. With no stage's reach given,
   the walk keeps to the platform's own (ground.js PLATFORM_REACH), which every era's takes in. */
/** @typedef {{ fits: (x: number, z: number) => boolean, confine: (p: { x: number, z: number }) => void }} WalkBoundary */
export function walkLimits(bears, trees = () => [], treeReach = 0, stage = PLATFORM_REACH, boundary = /** @type {WalkBoundary | undefined} */ (undefined)) {
  return { bound: BOUND, boundary, stage, trees, treeReach, bears, bearReach: BODY_REACH };
}

/* Whether a walker may stand at `p`. */
export function fits(p, { bound, boundary = /** @type {WalkBoundary | undefined} */ (undefined), stage, trees, treeReach, bears, bearReach }) {
  const inside = boundary ? boundary.fits(p.x, p.z) : Math.hypot(p.x, p.z) <= bound + 1e-9;
  return inside && outside(stage, p.x, p.z) >= -1e-9 &&
    trees(p.x, p.z, treeReach).every((t) => Math.hypot(p.x - t.x, p.z - t.z) >= treeReach - 1e-9) && bears.every((b) => Math.hypot(p.x - b.x, p.z - b.z) >= bearReach - 1e-9);
}

/* Moves `p` where each frame of a walk keeps the walker (main.js): back within the bound on the same bearing, then out of the stage's
   reach to the nearest point of its edge, then out of the trees', then out of the bears', so the bears have the last word. No tree
   stands near enough to the stage, to the bound, to the bears' line or to another tree for one of those to push a walker back into a
   trunk (trees.js), so the trees near where the walker stands then are all it is tried against. keepOut reads `p.heading` to break a
   tie on a centre (collide.js). */
export function confine(p, { bound, boundary = /** @type {WalkBoundary | undefined} */ (undefined), stage, trees, treeReach, bears, bearReach }) {
  if (boundary) boundary.confine(p);
  else {
    const d = Math.hypot(p.x, p.z);
    if (d > bound) { p.x *= bound / d; p.z *= bound / d; }
  }
  keepOutside(p, stage);
  keepOut(p, trees(p.x, p.z, treeReach), treeReach);
  keepOut(p, bears, bearReach);
  boundary?.confine(p);
}

/* Where a walk starts: where the bear last stood in a walk, `stood`, if a walker may still stand there. Else the nearest spot where one
   may, which is where a walk's frame would move it (`confine`). Else, as with no walk before it (the first after the descent), its
   place in the line, `slot`. Returns the spot, and in `from` which of the three it is: "stood", "nearest" or "slot". */
export function walkFrom(stood, slot, limits) {
  if (stood) {
    const p = { x: stood.x, z: stood.z, heading: stood.heading };
    if (fits(p, limits)) return { ...p, from: "stood" };
    confine(p, limits);
    if (fits(p, limits)) return { ...p, from: "nearest" };
  }
  return { x: slot.x, z: slot.z, heading: slot.heading, from: "slot" };
}

/* The walker's spot across the modes. `stand()` keeps it in each frame of a walk, once the bear has stepped there; `walk()` puts the
   walker where walkFrom says when a walk begins, reading `slot()` and the limits' bears then, and returns which spot it chose. */
export function keepSpot(walker, slot, limits) {
  const stood = { x: 0, z: 0, heading: 0 };
  let walked = false;
  return {
    stand() { stood.x = walker.x; stood.z = walker.z; stood.heading = walker.heading; walked = true; },
    walk() {
      const s = walkFrom(walked ? stood : null, slot(), limits);
      walker.x = s.x; walker.z = s.z; walker.heading = s.heading;
      return s.from;
    },
  };
}

/* The bears walk their own line this far apart, by distance along it. */
export const BEAR_GAP = 7;

/* How far along the bears' line the visitor's bear stands: a sixth bear, one `gap` behind the last of the `count` bears shown, so
   `count` gaps behind the lead bear at `bearD`. */
export function slotDistance(bearD, count, gap) {
  return bearD - count * gap;
}

/* The visitor's place in the bears' line, `d` m along it: the line's point there, facing along the line. `line` is the bears' line
   (path.js), whose `at(d)` and `tangentAt(d)` give the point and the unit tangent at `d`. Heading 0 faces -z, so a tangent `t` is
   faced by atan2(-t.x, -t.z). It is the `slot` keepSpot reads. */
export function slotAt(line, d) {
  const p = line.at(d), t = line.tangentAt(d);
  return { x: p.x, z: p.z, heading: Math.atan2(-t.x, -t.z) };
}

/* The ride: the visitor is carried along the setlist with the bears, and the camera stands on one of two rigs. `follow` walks
   with the bears (pose.js postPose) and is the one the visitor can turn; `drift` is the crane (pose.js cranePose), which has the
   view once the page has settled, the visitor having left it alone. The camera eases from the one to the other (pose.js ridePose). */
export const RIDES = new Set(["follow", "drift"]);

/* What entering the mode `to` from the mode `from` asks of the camera, for main.js to carry out. Nothing happens when the mode is the
   same (`changed` is false). A walk starts where `spot` (keepSpot's) says and puts the walker there, so it is asked once for each
   entry to a walk and for no other mode; the camera `cut`s to the walk unless that is its place in the line, where the last camera
   already is, since easing from there to anywhere else would carry the view across the island without the bear in it. A ride
   entered from outside it (`rideEntered`) frames the bears again, level, on the rig it enters; between its two rigs the camera
   eases and the look the visitor turned it to is kept. */
export function enterMode(from, to, spot) {
  if (to === from) return { changed: false, cut: false, rideEntered: false };
  const cut = to === "walk" && spot.walk() !== "slot";
  return { changed: true, cut, rideEntered: RIDES.has(to) && !RIDES.has(from) };
}

/* The controls that only look around (bindInput's actions, input.js), so in a ride they keep riding. */
const LOOKS = new Set(["left", "right", "lookUp", "lookDown", "drag"]);

/* The descent's length, in seconds of world time. A frame adds at most 50 ms to the world's time, so a slow load stretches the
   descent rather than outrunning it. */
export const DESCENT_S = 6;

/* What changes the camera's mode, for main.js, which reads it with `mode()` and enters another with `setMode` (enterMode says what that
   asks of the camera). `input(action)` takes a control, bindInput's action: in a ride the controls that only look around keep it,
   and bring the camera back from the crane to the rig they turn; any other control walks, from either rig. `ride(on, settled)`
   takes what the page says of the ride (main.js reads it from <main>): whether the visitor rides, and whether the page has settled.
   The page's word acts when it changes, never while it stands: the ride begins as the page turns it on, on the crane if it is
   settled by then and else with the bears; it ends in a walk as the page turns it off; and the camera goes to the crane as the
   page settles. A page that wakes moves no camera, so a pointer that reaches for the page's controls does not swing the view, and
   a page that still says "riding" for a moment after a step has left the ride does not start it again.
   `frame(elapsed)` takes each frame, `elapsed` seconds of world time in: the descent ends with the bears (attract) at DESCENT_S.
   Nothing else changes the mode, so a walk lasts until the visitor leaves it, however long they go without a control. */
export function modeRules(mode, setMode) {
  /* What the page last said. */
  let rode = false, sat = false;
  return {
    input(action) {
      setMode(RIDES.has(mode()) && LOOKS.has(action) ? "follow" : "walk");
    },
    ride(on, settled) {
      if (on && !rode) setMode(settled ? "drift" : "follow");
      else if (!on && rode) { if (RIDES.has(mode())) setMode("walk"); }
      else if (on && settled && !sat && mode() === "follow") setMode("drift");
      rode = on; sat = on && settled;
    },
    frame(elapsed) {
      if (mode() === "descent" && elapsed >= DESCENT_S) setMode("attract");
    },
  };
}
