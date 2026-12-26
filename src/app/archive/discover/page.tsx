import type { Metadata } from "next";
import Link from "next/link";
import { ArchiveCredits, ArchiveHeader } from "@/components/Archive";
import { getArchivePicks } from "@/lib/archive";
import {
  archiveEras, discoverPicks, discoveryFilters, discoveryPath,
  DISCOVERY_PATH, DISCOVERY_PAGE_SIZE, LOVELIGHT_PATH, ON_THIS_DAY_PATH,
} from "@/lib/archive-discovery";
import { formatDate } from "@/lib/format";
import { alternatesFor } from "@/lib/site";
import { DiscoverForm } from "./DiscoverForm";
import { getMapIndex } from "./map-index";

export const metadata: Metadata = {
  title: "Search past shows | Dead Redux",
  description: "Search featured Grateful Dead concerts by song, venue, and era",
  alternates: alternatesFor(DISCOVERY_PATH),
};

const linkClass = "t-body inline-flex min-h-11 items-center text-accent underline";

export default async function DiscoverPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const picks = getArchivePicks();
  const eras = archiveEras(picks);
  const filters = discoveryFilters(params, eras);
  const maps = filters.song ? await getMapIndex() : new Map();
  const { total, page, pages, entries } = discoverPicks(picks, filters, maps);
  const coverage = filters.song ? picks.filter(({ show }) => maps.has(show.date)).length : null;

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8">
      <ArchiveHeader />
      <div className="mt-4 flex flex-wrap gap-x-6">
        <Link href="/archive" className={linkClass}>Browse by month</Link>
        <a href={ON_THIS_DAY_PATH} className={linkClass}>On this day</a>
      </div>
      <h1 className="t-date mt-4">Search past shows</h1>
      <a href={LOVELIGHT_PATH} className={linkClass}>Follow the Lovelight trail</a>

      <DiscoverForm filters={filters} eras={eras} />
      <p id="song-coverage" className="t-row mt-3 text-muted">
        Song search covers recordings with local maps.
        {coverage !== null && <> {coverage} of {picks.length} archived picks have indexed track titles.</>}
      </p>

      <section aria-labelledby="results" className="mt-8">
        <h2 id="results" className="t-now">
          {total} {total === 1 ? "show" : "shows"}
        </h2>
        {total === 0 && <p className="t-body mt-3 text-muted">No shows match these filters.</p>}
        {total > 0 && (
          <>
            <ul className="mt-2 divide-y divide-line">
              {entries.map(({ pick, titles }) => (
                <li key={pick.featuredDate} className="py-1">
                  <a href={`/${pick.featuredDate}`} className="block rounded px-3 py-3 hover:bg-line">
                    <p className="t-now">{pick.show.venue}</p>
                    <p className="t-row text-muted">
                      <time dateTime={pick.show.date}>{formatDate(pick.show.date)}</time>
                      {" · Featured "}<time dateTime={pick.featuredDate}>{formatDate(pick.featuredDate)}</time>
                    </p>
                    {titles.length > 0 && <p className="t-body mt-1 text-accent">{titles.join(" · ")}</p>}
                  </a>
                </li>
              ))}
            </ul>
            {pages > 1 && (
              <nav aria-label="Search result pages" className="mt-4 flex flex-wrap items-center gap-x-4">
                {page > 1 && <a href={discoveryPath(filters, page - 1)} rel="prev" className={linkClass}>Previous page</a>}
                <p className="t-row text-muted">
                  Page {page} of {pages} · {1 + (page - 1) * DISCOVERY_PAGE_SIZE}–{(page - 1) * DISCOVERY_PAGE_SIZE + entries.length} of {total}
                </p>
                {page < pages && <a href={discoveryPath(filters, page + 1)} rel="next" className={linkClass}>Next page</a>}
              </nav>
            )}
          </>
        )}
      </section>
      <ArchiveCredits />
    </main>
  );
}
