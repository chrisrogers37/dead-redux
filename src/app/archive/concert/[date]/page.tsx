import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArchiveCredits, ArchiveHeader } from "@/components/Archive";
import { discoveryPath, ON_THIS_DAY_PATH } from "@/lib/archive-discovery";
import { catalogConcert } from "@/lib/daily-show";
import { featuredByConcert } from "@/lib/featured-days";
import { formatDate } from "@/lib/format";
import { alternatesFor } from "@/lib/site";
import { getTodayDateStr } from "@/lib/site-day";

interface Props {
  params: Promise<{ date: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const show = catalogConcert((await params).date);
  if (!show) return {};
  return {
    title: `${show.venue} — ${formatDate(show.date)} | Dead Redux`,
    alternates: alternatesFor(`/archive/concert/${show.date}`),
  };
}

/** A bookmark made before a concert was featured can lead to its pick later. */
export default async function ConcertPage({ params }: Props) {
  await connection();
  const show = catalogConcert((await params).date);
  if (!show) notFound();
  const day = featuredByConcert(getTodayDateStr()).get(show.date);
  const venuePath = discoveryPath({ venue: show.venue, era: "", song: "", page: 1 }, 1);
  const link = "t-body inline-flex min-h-11 items-center text-accent underline";
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8 wrap-anywhere">
      <ArchiveHeader />
      <a href={ON_THIS_DAY_PATH} className={link + " mt-4"}>On this day</a>
      <p className="t-label mt-5 text-muted">Concert date</p>
      <h1 className="t-date mt-1"><time dateTime={show.date}>{formatDate(show.date)}</time></h1>
      <p className="t-now mt-3">{show.venue}</p>
      <p className="t-body text-muted">{show.location}</p>
      <div className="mt-6 border-t border-line pt-4">
        {day ? <a className={link} href={`/${day}`}>Featured {formatDate(day)}</a>
          : <p className="t-body">Catalog entry only. No recording is available here.</p>}
      </div>
      <a className={link} href={venuePath}>Search past picks at this venue</a>
      <ArchiveCredits />
    </main>
  );
}
