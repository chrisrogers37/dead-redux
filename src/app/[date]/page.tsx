import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { randomPastPick } from "@/lib/archive";
import { featuredNeighbors } from "@/lib/featured-days";
import { FeaturedDays } from "@/components/player/FeaturedDays";
import { describeDay, getDailyShow, isValidDateStr } from "@/lib/daily-show";
import { selectMomentSource } from "@/lib/moments";
import { lookUpShow } from "@/lib/relisten";
import { alternatesFor } from "@/lib/site";
import { readSiteDay } from "@/lib/site-day";
import { forcedLookup, testHooksEnabled } from "@/lib/test-hooks";
import { SHELVES_COOKIE, shelvesFromCookie } from "@/components/world/shelves";
import { WorldHome } from "@/components/world/WorldHome";

interface PageProps {
  params: Promise<{ date: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { date } = await params;
  if (!isValidDateStr(date)) return { title: "Dead Redux" };
  const { title, description } = describeDay(date);
  return { title: `${title} | Dead Redux`, description, alternates: alternatesFor(`/${date}`) };
}

export default async function DailyShowPage({ params, searchParams }: PageProps) {
  // The "Today's Show" label depends on the date, so the page renders on every visit.
  await connection();
  const { date } = await params;
  if (!isValidDateStr(date)) notFound();

  const show = getDailyShow(date);
  // A show Relisten has no record of renders without a recording; one it fails to answer for says so. A preview may force either.
  const query = await searchParams;
  const lookup = forcedLookup(query.lookup) ?? (await lookUpShow(show.date));
  const details = lookup.kind === "found" ? lookup.details : null;
  const { bestSource, momentStart, momentUnavailable, alternateSource } = selectMomentSource(details?.sources ?? [], query.moment);
  const { day: today, at: renderedAt } = readSiteDay();
  const pastPick = randomPastPick(today, date);
  // The shelves the visitor put away, from their cookie, so the HTML has each where they left it.
  const shelves = shelvesFromCookie((await cookies()).get(SHELVES_COOKIE)?.value);

  const page = (
    <WorldHome
      show={show}
      featuredDate={date}
      today={today}
      renderedAt={renderedAt}
      pastPick={pastPick ? { featuredDate: pastPick.featuredDate, showDate: pastPick.show.date, venue: pastPick.show.venue } : null}
      bestSource={bestSource}
      momentStart={momentStart}
      momentUnavailable={momentUnavailable}
      recordingResumeKey={alternateSource ? `${date}:recording:${alternateSource}` : undefined}
      isToday={date === today}
      tourName={details?.tour?.name ?? null}
      testHooks={testHooksEnabled()}
      lookupFailed={lookup.kind === "failed"}
      shelves={shelves}
    />
  );
  return <FeaturedDays neighbors={featuredNeighbors(date, today)} hasPlayer={!!bestSource}>{page}</FeaturedDays>;
}
