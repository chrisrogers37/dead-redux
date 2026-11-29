/* eslint-disable */
import { hull, inset, ring } from "./collide.js";

/* The island's ground and the stage's place on it, as plain numbers: no three import, so the unit tests load it beside collide.js and
   boom.js. */

export const G = (gx, gy) => [(gx - 100) * 1.2, (gy - 100) * 1.2]; // the mark's 200 grid to metres
export const CAVES = [G(66, 108), G(134, 108)];
/* Where the loop starts and ends, at the hill's south foot (path.js). */
export const TRAILHEAD = G(100, 186);
/* The stage's place, on the flat ground at the island's north-east edge, its platform 5.5 m inside the ring road, and the height of its
   shelf: the ground's own height there, which the shelf holds flat within 8 m of the stage, blending back into it by 14 m. */
export const STAGE = G(161, 47), SHELF_Y = 2.5;
/* The stage faces the island's middle, so the hill rises before it as an amphitheatre's seating does, and its back looks out over the
   shore. A group's local +z points along its facing, the repo's convention (the bears face along their line so). */
export const FACING = Math.atan2(-STAGE[0], -STAGE[1]);
/* How near a walk comes to the stage's centre past the platform, whose side leans from its floor, 1.2 m over the shelf and 9 m out, to
   its foot, 1.5 m under it and 9.5 m out (stage.js). From 11 m the visitor's bear's paws, up to 0.75 m over its feet, reach in to 9.42
   m (avatar.js BEAR_REACH), where the side stands 1.07 m under the shelf and the ground the bear stands on 0.22 m under it at the
   lowest; its belly, to 1.8 m over its feet, stays outside the platform's foot; and its chest and nose, higher, pass over the floor.
   The walk's reach round the stage is this, as PLATFORM_REACH draws it, and each of its era's parts' (stage.js reachRound): where the
   parts stand back from the platform's edge, as at its front, the walk comes this near. */
export const STAGE_REACH = 11;
/* A column round the stage: every solid of the stage stands inside it, the PA stacks' outer corners, the ends of the arena's truss and
   the outer front standards of the stadium's wings 10.9 m from the centre and the roof's and the truss's tops 8.45 m above the
   floor, and no walk does. The crowd keeps out of it (crowd.js), and the camera's column (stageColumn) takes it in. */
export const STAGE_COLUMN = { x: STAGE[0], z: STAGE[1], r: 10.95, top: SHELF_Y + 8.45 };
/* STAGE_REACH round the stage's centre as an outline the walk keeps out of (modes.js): 64 edges, each touching the circle at its
   middle, one of them square to the stage's axis at its front (collide.js ring), so a walk straight up the axis stops STAGE_REACH from
   the centre. */
export const PLATFORM_REACH = ring(STAGE[0], STAGE[1], STAGE_REACH, 64, FACING);
/* The column the third-person camera keeps out of (avatar.js), for the walk's reach round the stage `reach` (stage.js reachRound): a
   prism, the reach's outline brought in all round as far as STAGE_COLUMN stands inside STAGE_REACH, 5 cm, and STAGE_COLUMN's top
   (boom.js). So it hugs the walk's stop wherever that is, as STAGE_COLUMN hugged the platform's: a bear at its stop stands 5 cm
   from the column, and the boom goes straight up over it there. Kept to STAGE_COLUMN where a walk stops further out, up to 2.7 m
   past it at the ballroom's PA, the boom met the column's face and the camera went round it, at a quarter to a half of the
   stands where the bear turns round at the stage's edge (camera-stage.test.ts). Every reach takes in PLATFORM_REACH, so the
   prism takes in STAGE_COLUMN. */
export const stageColumn = (reach) => ({ x: STAGE[0], z: STAGE[1], top: STAGE_COLUMN.top, poly: hull(inset(reach, STAGE_REACH - STAGE_COLUMN.r)) });
/* The test hook ?pose=stage: on the slope in front of the stage, on its axis 34 m from its centre and 8 m above its floor, facing it and
   looking a little down. In third person the look down raises the boom, so the stage stands over the bear's head. */
export const STAGE_POSE = { x: 47.5, z: -41.3, heading: -0.855, pitch: -0.2 };
/* The test hook ?pose=slope: higher up the slope on the stage's axis, 55 m from its centre and 18 m above its floor, facing it and
   looking down over the slope between, as its seating sees it. */
export const SLOPE_POSE = { x: 31.7, z: -27.5, heading: -0.855, pitch: -0.3 };
/* The test hook ?pose=crowd: on the stage's axis 61 m from its centre, just behind the crowd's ground and so behind any day's last
   people (seats.js), facing the stage and looking down over the crowd to it. */
export const CROWD_POSE = { x: 27.16, z: -23.6, heading: -0.855, pitch: -0.3 };
/* The test hook ?pose=among: in the crowd's middle, 33 m from the stage's centre and 0.24 rad off its axis, clear of any day's aisle,
   facing the stage and looking down over the figures that step aside round the visitor's bear (crowd.js). */
export const AMONG_POSE = { x: 54.15, z: -36.66, heading: -0.615, pitch: -0.3 };
/* The test hook ?pose=path: on the loop at the summit's north-east shoulder, heading along it, with the stage's front in the frame below,
   about 80 m off down the slope, and the boom its full length behind the bear. */
export const PATH_POSE = { x: 18.6, z: -6.4, heading: -1.053, pitch: 0 };
/* How far over the ground the first-person view's eye stands (main.js placeWalker). */
export const FIRST_EYE = 3.2;
/* The test hooks' poses by the name ?pose= gives each (main.js); the CI shoot's sweep opens with them. */
export const TEST_POSES = { stage: STAGE_POSE, slope: SLOPE_POSE, path: PATH_POSE, crowd: CROWD_POSE, among: AMONG_POSE };
/* The walk keeps within this distance of the island's centre: past the bears' line, which reaches 112.4 m out, by more than a reach,
   so stepping back from a bear never carries a walker past it. */
export const BOUND = 117;

/* The island's own height, before the stage's shelf. Its distances are square roots rather than Math.hypot, which allocates on every
   call, as height is read for each figure the crowd moves in a frame (seats.js). */
export function slope(x, z) {
  const d = Math.sqrt(x * x + z * z);
  let h = 2.5 + 0.6 * Math.sin(x * 0.3) * Math.cos(z * 0.27);
  const t = Math.max(0, 1 - (d / 84) * (d / 84));
  h += 28 * t * Math.sqrt(t);
  for (let k = 0; k < CAVES.length; k++) {
    const cx = x - CAVES[k][0], cz = z - CAVES[k][1], dc = Math.sqrt(cx * cx + cz * cz);
    if (dc < 13) h -= 6 * (1 - (dc / 13) * (dc / 13));
  }
  const nz = z - 26, nose = Math.sqrt(x * x + nz * nz);
  if (nose < 9) h -= 2.5 * (1 - nose / 9);
  if (d > 118) h -= ((d - 118) / 10) * 5.5;
  return h;
}

/* The ground's height: the island's own, with the stage's shelf. */
export function height(x, z) {
  let h = slope(x, z);
  const sx = x - STAGE[0], sz = z - STAGE[1], ds = Math.sqrt(sx * sx + sz * sz);
  if (ds < 14) {
    const s = Math.min(1, (14 - ds) / 6);
    h += (SHELF_Y - h) * s * s * (3 - 2 * s);
  }
  return h;
}
