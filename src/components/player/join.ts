import type { ResumePoint } from "./useResume";

/** A play() the browser refused for want of user activation. Any other refusal is followed by an element event that says what happened. */
export function notAllowed(err: unknown): boolean {
  return err instanceof DOMException && err.name === "NotAllowedError";
}

/** The player's own moves, as the join makes them. */
export interface JoinMoves {
  /** Moves to a track and a position (the player's goTo). */
  goTo(index: number, seconds: number): void;
  /** Cues the active track again from its start, so a source that failed before the join loads afresh. */
  recue(): void;
  /** Plays the active element, and hands back play()'s promise (none without an element) for the join to catch, never to await. */
  play(): Promise<void> | undefined;
  /** Undoes the join, so that the next activating event joins again. */
  undo(): void;
}

/**
 * The join's first moves, synchronously inside the activating event's handler: the point it starts from (or, after a failure,
 * the active track cued again), then play(), then player:start, whose listener in the world creates and resumes the AudioContext
 * under the same user activation. Nothing here awaits: a reordered or awaited play() silences a phone, while a desktop browser
 * still plays. A play() the browser refuses for want of user activation undoes the join once the refusal comes back, before the next
 * event: a phone's browser refuses some of the touches a page hears (iOS Safari the lift of a touch that dragged or was held, Chrome
 * the start of any touch), and lets in another.
 */
export function joinMoves(from: ResumePoint | null, failed: boolean, moves: JoinMoves): void {
  if (from) moves.goTo(from.index, from.seconds);
  else if (failed) moves.recue();
  moves.play()?.catch((err: unknown) => {
    if (notAllowed(err)) moves.undo();
  });
  document.dispatchEvent(new Event("player:start"));
}
