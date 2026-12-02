import { memo } from "react";
import { discoveryPath, discoverySong } from "@/lib/archive-discovery";
import { setName } from "@/lib/queue";
import type { DerivedSets, Track } from "@/lib/types";

export const Setlist = memo(function Setlist({ tracks, sets, current, open, onOpen }: {
  tracks: Track[];
  sets: DerivedSets;
  current: number;
  open: boolean;
  onOpen: (open: boolean) => void;
}) {
  return (
    <details data-setlist="" open={open} onToggle={(e) => onOpen(e.currentTarget.open)}
      onFocus={(e) => e.target.scrollIntoView({ block: "nearest" })}>
      <summary data-action="setlist" className="t-row text-ink cursor-pointer py-3">Setlist</summary>
      <p className="t-row text-muted">Choose a song to search past shows.</p>
      <ol className="t-row mt-2">
        {tracks.map((track, index) => {
          const set = setName(index, sets);
          const startsSet = set && (index === 0 || set !== setName(index - 1, sets));
          const song = discoverySong(track.title);
          const title = track.title.trim() || `Track ${track.trackPosition}`;
          return (
            <li key={index} aria-current={index === current ? "true" : undefined}>
              {startsSet && <p className="t-label mt-3 text-muted">{set}</p>}
              <div className="flex min-h-11 items-baseline gap-3">
                <span aria-hidden="true" className="w-6 shrink-0 text-right text-muted tabular-nums">{index + 1}</span>
                {song ? (
                  <a data-action={`setlist-track-${index}`} href={discoveryPath({ song, venue: "", era: "", page: 1 }, 1)}
                    aria-label={`Search past shows for ${song}`} className="py-3 text-ink underline hover:text-accent wrap-anywhere">
                    {title}
                  </a>
                ) : <span className="py-3 text-ink wrap-anywhere">{title}</span>}
                {index === current && <span className="ml-auto text-muted">Current</span>}
              </div>
            </li>
          );
        })}
      </ol>
    </details>
  );
});
