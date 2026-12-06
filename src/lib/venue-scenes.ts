import type { ShowSummary } from "./types";

export const MSG_INTERIOR_SCENE = "msg-interior-v1";

export const WINTERLAND_INTERIOR_SCENE = "winterland-interior-v1";
export const RED_ROCKS_FULL_SCENE = "red-rocks-v2";
export const OAKLAND_SCENE = "oakland-auditorium-v1";
export const SHORELINE_SCENE = "shoreline-v1";

type VenueScene = Pick<ShowSummary, "venue" | "location"> & { scene: string; aliases?: readonly string[]; from?: string; through?: string };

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
  { venue: "Winterland Arena", location: "San Francisco, CA, USA", scene: WINTERLAND_INTERIOR_SCENE, through: "1978-12-31" },
  // The Tyvola Road arena opened in August 1988. Earlier Charlotte Coliseum shows played at the Independence Boulevard building.
  { venue: "Charlotte Coliseum", location: "Charlotte, NC, USA", scene: "charlotte-coliseum-v1", from: "1988-08-01" },
];

export function venueScene({ venue, location, date }: Pick<ShowSummary, "venue" | "location" | "date">) {
  return VENUE_SCENES.find((entry) =>
    (entry.venue === venue || entry.aliases?.includes(venue)) && entry.location === location &&
    (!entry.from || date >= entry.from) && (!entry.through || date <= entry.through)
  )?.scene;
}
