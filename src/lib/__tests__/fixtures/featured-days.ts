import type { PickSchedule } from "../../pick-schedule";
import type { ShowSummary } from "../../types";

function show(date: string, venue: string, sourceCount = 1): ShowSummary {
  return { date, venue, sourceCount, location: "Example City", hasSoundboard: false, avgRating: 0 };
}

export const catalog = [
  show("1976-02-24", "Juniper Hall"),
  show("1976-02-24", "Juniper Hall"),
  show("1976-XX-XX", "Unknown Day"),
  show("1981-02-24", "Empty Hall", 0),
  show("1982-02-24", "Skipped Hall"),
  show("1984-02-29", "Leap Pavilion"),
  show("1985-02-29", "Impossible Day"),
  show("1985-02-24", "North Stage"),
  show("1986-02-24", "South Stage"),
  show("1987-02-24", "Future Pick"),
  show("1991-02-24", "Pine & Oak"),
];

export const schedule: PickSchedule = {
  openingPicks: {
    "2026-02-16": "1976-02-24",
    "2026-02-17": "1984-02-29",
    "2026-02-18": "1976-02-24",
    "2026-02-19": "1976-XX-XX",
    "2026-02-20": "1981-02-24",
    "2026-02-21": "1982-02-24",
    "2026-02-22": "1985-02-24",
    "2026-02-23": "1986-02-24",
    "2026-02-24": "1986-02-24",
  },
  skipped: [{ show: "1982-02-24", reason: "Withdrawn" }],
  rotationStart: "2026-02-25",
  rotation: ["1987-02-24", "1991-02-24"],
};
