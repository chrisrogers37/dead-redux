import type { ListeningMoment } from "./moments";

export interface ConcertEdition {
  featuredDate: string;
  showDate: string;
  scene: "quadrangle-v1" | "summer-stadium-v1" | "arena-arrival-v1";
  venue: string;
  heading: string;
  description: string;
  moment: ListeningMoment;
}

export const CONCERT_EDITIONS: readonly ConcertEdition[] = [
  {
    featuredDate: "2026-11-24",
    showDate: "1969-04-17",
    scene: "quadrangle-v1",
    venue: "The Quadrangle, Washington U.",
    heading: "The Quadrangle",
    description: "Across the lawn, a red-stone college hall with pointed windows looks onto the stage. Listen from the opening of the long Lovelight that follows St. Stephen.",
    moment: {
      source: "gd1969-04-17.156586.sbd.bear.latvala.eaton.miller.flac16",
      index: 8,
      file: "09 Turn On Your Lovelight.mp3",
      title: "Turn On Your Love Light",
      duration: 1154,
      seconds: 0,
    },
  },
  {
    featuredDate: "2026-10-20",
    showDate: "1986-07-04",
    scene: "summer-stadium-v1",
    venue: "Rich Stadium",
    heading: "Fourth of July at Rich Stadium",
    description: "Two tiers of stands frame the stage across the summer grass at Rich Stadium. Hear the opening of the shorter Lovelight after Goin’ Down The Road Feeling Bad.",
    moment: {
      source: "gd1986-07-04.sbd.miller.118659.flac16",
      index: 17,
      file: "gd86-07-04d2t11.mp3",
      title: "Turn On Your Lovelight",
      duration: 272,
      seconds: 0,
    },
  },
  {
    featuredDate: "2026-11-23",
    showDate: "1991-09-10",
    scene: "arena-arrival-v1",
    venue: "Madison Square Garden",
    heading: "Arrival at the Garden",
    description: "Across the slate plaza, a low entrance canopy sits beneath the Garden’s round, ribbed arena. Listen for the change in feel as Standing On The Moon gives way to this Lovelight.",
    moment: {
      source: "gd91-09-10.sbd.sacks.511.sbeok.shnf",
      index: 15,
      file: "gd91-09-10d3t05.mp3",
      title: "Turn On Your Lovelight",
      duration: 566,
      seconds: 0,
    },
  },
];

export function concertEdition(featuredDate: string, showDate: string): ConcertEdition | undefined {
  return CONCERT_EDITIONS.find((edition) => edition.featuredDate === featuredDate && edition.showDate === showDate);
}

/** A dated scene can have its own scenery without a listening guide. */
export function concertScene(featuredDate: string, showDate: string) {
  if (featuredDate === "2026-11-09" && showDate === "1979-08-12") return "red-rocks-v1";
  if (featuredDate === "2026-12-04" && showDate === "1995-03-22") return "charlotte-coliseum-v1";
  return concertEdition(featuredDate, showDate)?.scene;
}
