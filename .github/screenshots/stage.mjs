// The stage's stills (public/world/stage.js STAGES): those of a day of the Wall of Sound, and on a phone, each era's stage whole.
//
// The Wall's day. Of the era table's other stages, the arena's stands on two of the shoot's days, which are shot elsewhere in shoot.mjs:
// the fixed day, whose show is 1986-07-04, in its stills of the stage, the crowd and the band; and 2026-05-10, whose show is the
// catalog's 1977-XX-XX, a 1977 recording from various venues. Of the shoot's other days, 2026-03-01, whose show is 1992-06-29, stands on
// the stadium's stage, which its own stills, taken where the walk starts, do not show; 2026-09-29, whose show is 1973-11-17, on the hall's,
// as 2026-11-27's, 1973-03-30, does, which the band's stills show from the front of the crowd (band.mjs); and 2026-11-24, whose show is
// 1969-04-17, on the ballroom's, which the band's stills show likewise. The Wall is taken from the back of the crowd (?pose=crowd) and
// from among it (?pose=among), as the fixed day's stage is, and from the front of the crowd, where the band's stills stand (band.mjs),
// in first person with the HUD's shelves put away, so the Wall is seen whole at the size a visitor at the front sees it; on a desktop
// and on a phone. These pages only load and shoot: none plays, so the world stands at the hour it opens on. Each era's stage, the
// Wall's among them, is also shot whole on a phone (below), on 2026-03-01 and the band's days too.
// scripts/__tests__/stage-still.test.ts holds the day to its show and the show to the Wall.
//
// Each era's stage whole on a phone (STAGE_DAYS, stageWholePages). From the front of the crowd a phone's narrow view holds the band and
// cuts the stage's posts, its wings and its PA at both sides, so on a phone the band's stills show no stage whole. These stand the
// visitor further up the aisle, on the stage's axis, where the phone's view takes in the whole column the stage stands in (ground.js
// STAGE_COLUMN) with a tenth of the frame to spare at either side, over the heads of the crowd before it; in first person, with the
// shelves away. Each era's stage is shot on one day of the shoot whose show stands on it, at dusk, as the page opens, then at night: the
// show joined at or near the deepest of its night (night.js DEEP) with the map driving the world where there is one (?drive=map), shot
// as it starts, while the world's hour is still on its way to the show's, and again 8 s on, once it is there. Where a show has no map
// the world has no drive, and the stage's lights stand as they do between songs. The roof, the stage of a show with no date, stands on no day: every day has a show, and every show a date.
// scripts/__tests__/stage-still.test.ts holds each day to its stage and the pose to the stage, the crowd, the trees and the landmarks.
import { bandPose } from "./band.mjs";
import { FIXED_DAY } from "./near.mjs";

// The days, each with its show (data/pick-schedule.json) and the stills' name. 2027-06-13's show is 1974-07-19, at Selland Arena in
// Fresno, the six of 1972 to 1974 with the piano and the singer (public/world/lineup.js), on the Wall: the schedule's first day whose
// show is in the Wall's row and in North America. The one before it, 2027-02-16's, is of the European tour of September 1974, of
// which the source of the Wall's dates says nothing.
export const WALL_DAYS = [{ day: "2027-06-13", show: "1974-07-19", shot: "1974-07-19-wall" }];

// The shoot's pages for the stills: from the back of the crowd and from among it, then from the front, each device from its own place.
export const stagePages = () => WALL_DAYS.flatMap(({ day, shot }) => [
  { path: `/${day}?pose=crowd`, devices: ["desktop", "phone"], shots: [`${shot}-crowd`] },
  { path: `/${day}?pose=among`, devices: ["desktop", "phone"], shots: [`${shot}-among`] },
  ...["desktop", "phone"].map((device) => {
    const { x, z, heading, pitch } = bandPose(device);
    return { path: `/${day}?pose=${x},${z},${heading},${pitch}`, devices: [device], whole: true, shots: [`${shot}-front`] };
  }),
]);

// Where a phone stands to see the stage whole, in the world's own frame (?pose=X,Z,HEADING,PITCH, main.js): on the stage's axis
// STAGE_WHOLE_ALONG m out from its centre, 3 m higher up the aisle than ?pose=stage, facing the stage and looking a little down, so the
// stage stands in the middle of the frame with the crowd below it and the sky and the beams above. There the stage's column reaches 0.88
// of the way from the frame's middle to either side. The aisle up the crowd's middle (seats.js AISLE) bows off the axis from ?pose=stage
// up the hill, by as much as each day's seed says; on each of these days it still takes in the pose, the axis 0.77 m or more inside it.
// So the figures nearest the visitor stand beside and behind them, where the crowd parts round them (crowd.js partingOptions) out of
// the frame, and those before them stand low enough down the hill that the tallest hides nothing of the stage over a player's head.
export const STAGE_WHOLE_ALONG = 37;
export const STAGE_POSE_PHONE = { x: 45.27, z: -39.33, heading: -0.855, pitch: -0.27 };

// Each era's day: a day of the shoot whose show stands on that era's stage (public/world/stage.js STAGES), the show, the stage, and the
// song the night's still joins it at, with the seconds into it: its index, its title and its length in seconds in the show as the page
// lists it (Relisten, read 2026-11-29; a map of the page's recording repeats both, scripts/analyse-show.mjs), at or near the deepest of
// its night, where night.js's hour is DEEP: Drums and Space where the show plays them, else the instant set 2 is 0.6 of its way to the
// encore. The fixed day's show and 1992-06-29 are joined a minute into Space, at hour 1; 1969-04-17 770 s into Turn On Your Love Light,
// 7 s before its deepest, at 0.999; 1973-03-30 40 s into Greatest Story Ever Told, 2 s before, at 1.000. 1974-07-19's deepest is 869 s
// into He's Gone, 21 s before it ends, so it is joined at 780 s, at 0.993, with 110 s of it left. Each song has a minute and a half
// or more left at the join: the night's still comes some 12 s on, on CI, and on a slow runner well inside 30 s, with a minute of the
// song still to play, so the next song has not begun and the hour has not moved on from the night's. Then the stills' name: the fixed
// day's are named for it, as the fixed day's other stills are.
export const STAGE_DAYS = [
  { day: "2026-11-24", show: "1969-04-17", stage: "ballroom", index: 8, seconds: 770, title: "Turn On Your Love Light", length: 1154, shot: "1969-04-17-ballroom-whole" },
  { day: "2026-11-27", show: "1973-03-30", stage: "hall", index: 19, seconds: 40, title: "Greatest Story Ever Told", length: 307, shot: "1973-03-30-hall-whole" },
  { day: "2027-06-13", show: "1974-07-19", stage: "wall", index: 22, seconds: 780, title: "He's Gone", length: 890, shot: "1974-07-19-wall-whole" },
  { day: FIXED_DAY, show: "1986-07-04", stage: "arena", index: 14, seconds: 60, title: "Space ->", length: 232, shot: "fixed-arena-whole" },
  { day: "2026-03-01", show: "1992-06-29", stage: "stadium", index: 11, seconds: 60, title: "Space", length: 246, shot: "1992-06-29-stadium-whole" },
];

// A day's page: the pose, the map driving the world, joined at the night's song.
export const stageWholePath = ({ day, index, seconds }) => {
  const { x, z, heading, pitch } = STAGE_POSE_PHONE;
  return `/${day}?pose=${x},${z},${heading},${pitch}&drive=map&at=${index}&t=${seconds}`;
};

// The shoot's pages for them, on a phone and shot whole: the dusk as the page opens, then K starts the show, which is shot as it starts
// and, `night`, again once the world's hour has reached the show's. A play step waits `waitMs` for the player to settle (shoot.mjs).
export const stageWholePages = (waitMs) => STAGE_DAYS.map((stage) => ({
  path: stageWholePath(stage),
  devices: ["phone"],
  whole: true,
  shots: [`${stage.shot}-dusk`],
  steps: [
    {
      focus: "#world",
      press: "KeyK",
      waitFor: "[data-state='playing'], [data-state='stalled'], [data-state='error']",
      waitMs,
      player: true,
      playing: true,
      shot: `${stage.shot}-start`,
      later: { ms: 8000, shot: `${stage.shot}-night`, night: true },
    },
  ],
}));
