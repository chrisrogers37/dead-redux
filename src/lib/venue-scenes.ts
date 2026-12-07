import type { ShowSummary } from "./types";

export const MSG_INTERIOR_SCENE = "msg-interior-v1";

export const WINTERLAND_INTERIOR_SCENE = "winterland-interior-v1";
export const RED_ROCKS_FULL_SCENE = "red-rocks-v2";
export const OAKLAND_SCENE = "oakland-auditorium-v1";
export const COLISEUM_SCENE = "oakland-coliseum-arena-v1";
export const SHORELINE_SCENE = "shoreline-v1";

type VenueScene = Pick<ShowSummary, "venue" | "location"> & {
  scene: string;
  aliases?: readonly string[];
  from?: string;
  through?: string;
  dates?: ReadonlySet<string>;
};

// The catalog's shared Oakland-Alameda County Coliseum label also covers
// the June 8, 1974 stadium show. These are the archive's indoor concert dates.
const COLISEUM_CONCERTS = new Set([
  "1979-02-17",
  "1980-01-13",
  "1985-12-30", "1985-12-31",
  "1986-12-15", "1986-12-16", "1986-12-17",
  "1987-12-27", "1987-12-28", "1987-12-30", "1987-12-31",
  "1988-12-28", "1988-12-29", "1988-12-31",
  "1989-12-06", "1989-12-27", "1989-12-28", "1989-12-30", "1989-12-31",
  "1990-02-25", "1990-02-26", "1990-02-27", "1990-12-03", "1990-12-04", "1990-12-27", "1990-12-28", "1990-12-30", "1990-12-31",
  "1991-02-19", "1991-02-20", "1991-02-21", "1991-10-27", "1991-10-28", "1991-10-30", "1991-10-31", "1991-12-27", "1991-12-28", "1991-12-30", "1991-12-31",
  "1992-02-22", "1992-02-23", "1992-02-24", "1992-12-11", "1992-12-12", "1992-12-13", "1992-12-16", "1992-12-17",
  "1993-01-24", "1993-01-25", "1993-01-26", "1993-02-21", "1993-02-22", "1993-02-23", "1993-12-17", "1993-12-18", "1993-12-19",
  "1994-02-25", "1994-02-26", "1994-02-27", "1994-12-08", "1994-12-09", "1994-12-11", "1994-12-12",
  "1995-02-24", "1995-02-25", "1995-02-26",
]);

const VENUE_SCENES: readonly VenueScene[] = [
  { venue: "The Quadrangle, Washington U.", location: "St. Louis, MO, USA", scene: "quadrangle-v1" },
  { venue: "Rich Stadium", location: "Buffalo, NY, USA", scene: "summer-stadium-v1" },
  { venue: "Madison Square Garden", location: "New York, NY, USA", scene: MSG_INTERIOR_SCENE },
  { venue: "Red Rocks Amphitheatre", location: "Morrison, CO, USA", scene: RED_ROCKS_FULL_SCENE },
  {
    venue: "Shoreline Amphitheatre", aliases: ["Shoreline Amphitheater"],
    location: "Mountain View, CA, USA", scene: SHORELINE_SCENE, from: "1986-06-29",
  },
  {
    venue: "Oakland Auditorium Arena", location: "Oakland, CA, USA",
    scene: OAKLAND_SCENE, from: "1979-08-04", through: "1982-12-31",
  },
  {
    venue: "Henry J. Kaiser Convention Center", location: "Oakland, CA, USA",
    scene: OAKLAND_SCENE, from: "1985-02-18", through: "1989-02-07",
  },
  {
    venue: "Oakland-Alameda County Coliseum", aliases: ["Oakland Coliseum Arena"],
    location: "Oakland, CA, USA", scene: COLISEUM_SCENE, dates: COLISEUM_CONCERTS,
  },
  {
    venue: "Oakland County Coliseum*", location: "Oakland, CA",
    scene: COLISEUM_SCENE, dates: new Set(["1994-02-24"]),
  },
  { venue: "Winterland Arena", location: "San Francisco, CA, USA", scene: WINTERLAND_INTERIOR_SCENE, through: "1978-12-31" },
  // The Tyvola Road arena opened in August 1988. Earlier Charlotte Coliseum shows played at the Independence Boulevard building.
  { venue: "Charlotte Coliseum", location: "Charlotte, NC, USA", scene: "charlotte-coliseum-v1", from: "1988-08-01" },
];

export function venueScene({ venue, location, date }: Pick<ShowSummary, "venue" | "location" | "date">) {
  return VENUE_SCENES.find((entry) =>
    (entry.venue === venue || entry.aliases?.includes(venue)) && entry.location === location &&
    (!entry.from || date >= entry.from) && (!entry.through || date <= entry.through) &&
    (!entry.dates || entry.dates.has(date))
  )?.scene;
}
