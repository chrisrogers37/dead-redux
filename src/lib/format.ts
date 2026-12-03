/**
 * Format seconds into a human-readable duration string.
 * Examples: 342 → "5:42", 3661 → "1:01:01"
 */
export function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return "";

  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

// Built once: constructing a formatter on every call is slow.
const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

/**
 * Format an ISO date string into a readable date.
 * "1977-05-08" → "May 8, 1977"; a partial date like "1977-XX-XX" stays as written.
 */
export function formatDate(dateStr: string): string {
  const date = new Date(dateStr + "T00:00:00Z");
  return isNaN(date.getTime()) ? dateStr : dateFormat.format(date);
}

// Built once, like dateFormat.
const monthDayFormat = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", timeZone: "UTC" });

/**
 * Format an ISO date string as its month and day, for a day the reader knows the year of, joined by a no-break space so that a
 * wrapped line never parts them: "2026-10-27" → "October 27"; a partial date stays as written.
 */
export function formatMonthDay(dateStr: string): string {
  const date = new Date(dateStr + "T00:00:00Z");
  return isNaN(date.getTime()) ? dateStr : monthDayFormat.format(date).replace(" ", "\u00a0");
}

// Built once, like dateFormat.
const monthFormat = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

/**
 * Format a month key as its name and year. "2026-10" → "October 2026"; anything that is not a month ("2026-XX", "2026-9",
 * "2026-13") stays as written.
 */
export function formatMonth(monthKey: string): string {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) return monthKey;
  const date = new Date(monthKey + "-01T00:00:00Z");
  return isNaN(date.getTime()) ? monthKey : monthFormat.format(date);
}

/**
 * Drop a leading track number from a track title. "01 Tuning", "1. Tuning", "8) Tuning",
 * "12 - Tuning", "12- Tuning", "12 -Tuning" and "01-Tuning" all become "Tuning";
 * "4th Of July", "1977 Jam" and a file name such as "4-26-69d1t01.mp3" stay as written.
 */
export function stripTrackNumber(title: string): string {
  return title.replace(/^\d{1,3}(?:[.)]\s+|\s*-\s+|\s*-(?=[A-Za-z])|\s+)/, "");
}

// The extensions are listed because song titles such as "C.C.Rider", "U.S.Blues" and
// "Johnny B.Goode" also end in a dot and a word.
const PLACEHOLDER_TITLE = /\.(?:mp3|flac|shn|wav|ogg|m4a|aiff?)$|^track \d+$/i;

/**
 * Whether a track title is a placeholder rather than a song title. Some Relisten sources list
 * their files' names ("4-26-69d1t01.mp3") or bare numbers ("Track 7") as track titles.
 */
export function isPlaceholderTitle(title: string): boolean {
  const trimmed = title.trim();
  return trimmed.length === 0 || PLACEHOLDER_TITLE.test(trimmed);
}

// The named entities source text uses; numeric ones are decoded by code point.
const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  nbsp: " ",
};

/**
 * Replace each match of a tag pattern, a pattern whose matches end at a ">". No match can lie after the last ">", so the pattern
 * runs only on the text up to and including it, where each tag start fails at once or ends at the first ">" after it: the time
 * is linear in the text's length. On the whole text, each tag start with no ">" after it would scan to the end before failing.
 */
function replaceTags(text: string, tag: RegExp, replacement: string): string {
  const end = text.lastIndexOf(">") + 1;
  return text.slice(0, end).replace(tag, replacement) + text.slice(end);
}

/**
 * Turn source text that may hold HTML into plain text: tags are dropped, then
 * entities are decoded, and each run of whitespace becomes one space. Only a "<"
 * followed by a letter, "/" or "!" starts a tag, so "configuration< (mic stand) >"
 * stays as written. "<b>flac16</b> SBD&gt; Master" → "flac16 SBD> Master".
 */
export function toPlainText(html: string): string {
  return replaceTags(html, /<[a-z!/][^>]*>/gi, "")
    .replace(/&(?:#(\d+)|#x([0-9a-f]+)|(amp|lt|gt|quot|nbsp));/gi, (entity, dec, hex, name) => {
      if (name) return NAMED_ENTITIES[name.toLowerCase()];
      const code = dec ? Number(dec) : parseInt(hex, 16);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : entity;
    })
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Split source notes into plain-text lines. A `<br>` tag, with or without
 * attributes, or a newline ends a line; each line goes through toPlainText, and
 * blank lines are left out.
 */
export function notesToLines(notes: string): string[] {
  return replaceTags(notes, /<br\b[^>]*>/gi, "\n")
    .split("\n")
    .map(toPlainText)
    .filter(Boolean);
}

/**
 * Format a rating to one decimal place.
 * 9.570934 → "9.6"
 */
export function formatRating(rating: number): string {
  return rating.toFixed(1);
}
