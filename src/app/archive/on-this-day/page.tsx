import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArchiveCredits, ArchiveHeader } from "@/components/Archive";
import { DISCOVERY_PATH, ON_THIS_DAY_PATH } from "@/lib/archive-discovery";
import { concertsOnThisDay } from "@/lib/daily-show";
import { featuredByConcert } from "@/lib/featured-days";
import { formatDate, formatMonthDay } from "@/lib/format";
import { alternatesFor } from "@/lib/site";
import { getTodayDateStr } from "@/lib/site-day";

export const metadata: Metadata = {
  title: "On this day | Dead Redux",
  description: "Grateful Dead concerts on this date in past years",
  alternates: alternatesFor(ON_THIS_DAY_PATH),
};

export default async function OnThisDayPage() {
  await connection();
  const today = getTodayDateStr();
  const concerts = concertsOnThisDay(today);
  const featured = featuredByConcert(today);
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8">
      <ArchiveHeader />
      <div className="t-body mt-4 flex flex-wrap gap-x-6 text-accent">
        <Link prefetch={false} href="/archive" className="inline-flex min-h-11 items-center underline">Archive</Link>
        <a href={DISCOVERY_PATH} className="inline-flex min-h-11 items-center underline">Search past shows</a>
      </div>
      <h1 className="t-date mt-4">On this day · {formatMonthDay(today)}</h1>
      <p className="t-body mt-2 text-muted">
        {concerts.length ? "Concerts played on this date in past years." : "No concerts in the catalog for this date."}
      </p>
      <ul className="mt-5 divide-y divide-line">
        {concerts.map((show) => {
          const day = featured.get(show.date);
          return (
            <li key={show.date}>
              <a href={day ? `/${day}` : `/archive/concert/${show.date}`}
                className="block rounded px-3 py-4 wrap-anywhere hover:bg-line">
                <time className="t-row text-accent" dateTime={show.date}>{formatDate(show.date)}</time>
                <h2 className="t-now mt-1">{show.venue}</h2>
                <p className="t-body text-muted">{show.location}</p>
                <p className="t-body mt-1 underline">
                  {day ? `Featured ${formatDate(day)}` : "Concert details only"}
                </p>
              </a>
            </li>
          );
        })}
      </ul>
      <ArchiveCredits />
    </main>
  );
}
