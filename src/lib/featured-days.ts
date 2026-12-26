import { getDailyPicksRange, getLaunchDate, type DailyPick } from "./archive";
import { getDailyShow, hasRecording, isValidDateStr } from "./daily-show";
import { dateAfter } from "./site-day";

/** Only reverse dates the site has actually featured. The first match is the newest. */
export function featuredByConcert(today: string) {
  const days = new Map<string, string>();
  for (const { featuredDate, show } of getDailyPicksRange(getLaunchDate(), today)) {
    if (hasRecording(show) && !days.has(show.date)) days.set(show.date, featuredDate);
  }
  return days;
}

/** Preserve exact jumps even for repeat picks. Give each different concert one chance in the draw. */
export function archiveChoices(picks: DailyPick[], todaysConcert: string) {
  const repeats: string[] = [];
  const surprises: string[] = [];
  const seen = new Set([todaysConcert]);
  for (const { featuredDate, show } of picks) {
    if (!hasRecording(show) || !isValidDateStr(featuredDate)) continue;
    if (seen.has(show.date)) repeats.push(featuredDate);
    else {
      seen.add(show.date);
      surprises.push(featuredDate);
    }
  }
  return { repeats, surprises };
}

/** Keep both links distinct, even if the same concert surrounds this day in the opening picks. */
export function featuredNeighbors(day: string, today: string) {
  const launch = getLaunchDate();
  if (!isValidDateStr(day) || day < launch || day > today) return null;
  const seen = new Set([getDailyShow(day).date]);
  function neighbor(step: -1 | 1) {
    for (let date = dateAfter(day, step); date >= launch && date <= today; date = dateAfter(date, step)) {
      const show = getDailyShow(date);
      if (!seen.has(show.date) && hasRecording(show)) {
        seen.add(show.date);
        return date;
      }
    }
    return null;
  }
  return { previous: neighbor(-1), next: neighbor(1) };
}
