// The stage's stills on a day of the Wall of Sound (public/world/stage.js STAGES). This file shoots only the Wall's day. Of the era
// table's other stages, the arena's stands on two of the shoot's days, which are shot elsewhere in shoot.mjs: the fixed day, whose show
// is 1986-07-04, in its stills of the stage, the crowd and the band; and 2026-05-10, whose show is the catalog's 1977-XX-XX, a 1977
// recording from various venues. Of the shoot's other days, 2026-03-01, whose show is 1992-06-29, stands on the stadium's stage, which
// its stills, taken where the walk starts, do not show; 2026-09-29, whose show is 1973-11-17, on the hall's, as 2026-11-27's,
// 1973-03-30, does, which the band's stills show from the front of the crowd (band.mjs); and 2026-11-24, whose show is 1969-04-17,
// on the ballroom's, which the band's stills show likewise. The Wall is taken
// from the back of the crowd (?pose=crowd) and from among it (?pose=among), as the fixed day's stage is, and from the front of the
// crowd, where the band's stills stand (band.mjs), in first person with the HUD's shelves put away, so the Wall is seen whole at the
// size a visitor at the front sees it; on a desktop and on a phone. The pages only load and shoot: no 1974 show has a map yet
// (public/maps), so none plays, and the world stands at the hour it opens on. scripts/__tests__/stage-still.test.ts holds the day to
// its show and the show to the Wall.
import { bandPose } from "./band.mjs";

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
