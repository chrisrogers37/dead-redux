import type { Metadata } from "next";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { randomPastPick } from "@/lib/archive";
import { featuredNeighbors } from "@/lib/featured-days";
import { FeaturedDays } from "@/components/player/FeaturedDays";
import { describeDay, getDailyShow } from "@/lib/daily-show";
import { lookUpShow, pickBestSource } from "@/lib/relisten";
import { alternatesFor } from "@/lib/site";
import { getTodayDateStr, readSiteDay } from "@/lib/site-day";
import { forcedLookup, testHooksEnabled } from "@/lib/test-hooks";
import { SHELVES_COOKIE, shelvesFromCookie } from "@/components/world/shelves";
import { WorldHome } from "@/components/world/WorldHome";

/** The title names today's show, as the day's own page does. */
export function generateMetadata(): Metadata {
  return { title: `${describeDay(getTodayDateStr()).title} | Dead Redux`, alternates: alternatesFor("/") };
}

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // Today's show depends on the date, so the page renders on every visit.
  // The Relisten fetch keeps its own 24-hour cache.
  await connection();
  const { day: today, at: renderedAt } = readSiteDay();
  const show = getDailyShow(today);
  // A show Relisten has no record of renders without a recording; one it fails to answer for says so. A preview may force either.
  const lookup = forcedLookup((await searchParams).lookup) ?? (await lookUpShow(show.date));
  const details = lookup.kind === "found" ? lookup.details : null;
  const bestSource = details ? pickBestSource(details.sources) : null;
  const pastPick = randomPastPick(today, today);
  // The shelves the visitor put away, from their cookie, so the HTML has each where they left it.
  const shelves = shelvesFromCookie((await cookies()).get(SHELVES_COOKIE)?.value);
  const page = (
    <WorldHome
      show={show}
      featuredDate={today}
      today={today}
      renderedAt={renderedAt}
      pastPick={pastPick ? { featuredDate: pastPick.featuredDate, showDate: pastPick.show.date, venue: pastPick.show.venue } : null}
      bestSource={bestSource}
      isToday
      tourName={details?.tour?.name ?? null}
      testHooks={testHooksEnabled()}
      lookupFailed={lookup.kind === "failed"}
      shelves={shelves}
    />
  );
  return <FeaturedDays neighbors={featuredNeighbors(today, today)} hasPlayer={!!bestSource}>{page}</FeaturedDays>;
}
