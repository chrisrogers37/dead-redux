import type { Metadata } from "next";
import { ArchiveCredits, ArchiveHeader } from "@/components/Archive";
import { DISCOVERY_PATH, LOVELIGHT_PATH } from "@/lib/archive-discovery";
import { CONCERT_EDITIONS } from "@/lib/concert-editions";
import { formatDate, formatDuration } from "@/lib/format";
import { momentPath } from "@/lib/moments";
import { alternatesFor } from "@/lib/site";

export const metadata: Metadata = {
  title: "Lovelight trail | Dead Redux",
  description: "Follow three concert recordings of Turn On Your Lovelight from 1969 to 1991",
  alternates: alternatesFor(LOVELIGHT_PATH),
};

export default function LovelightPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8">
      <ArchiveHeader />
      <a href={DISCOVERY_PATH} className="t-body mt-4 inline-flex min-h-11 items-center text-accent underline">
        Search past shows
      </a>
      <h1 className="t-date mt-4">Turn On Your Lovelight</h1>
      <p className="t-body mt-4 text-muted">
        Three shows, three versions of the same song. The 1969 track stretches past nineteen
        minutes, the 1986 version wraps up in under five, and the 1991 performance gives it
        more than nine. Each link takes you to the opening of that recording&rsquo;s track.
      </p>

      <ol className="mt-7 divide-y divide-line">
        {CONCERT_EDITIONS.map(({ featuredDate, showDate, venue, description, moment }) => (
          <li key={featuredDate} className="py-5">
            <p className="t-row text-muted">
              <time dateTime={showDate}>{formatDate(showDate)}</time> · {formatDuration(moment.duration)}
            </p>
            <h2 className="t-now mt-1">{venue}</h2>
            <p className="t-body mt-3 text-muted">{description}</p>
            <a href={momentPath(featuredDate, moment)} className="t-body mt-2 inline-flex min-h-11 items-center text-accent underline">
              Hear {moment.title} at {venue}
            </a>
          </li>
        ))}
      </ol>
      <ArchiveCredits />
    </main>
  );
}
