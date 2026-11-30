import type { ResumePoint } from "./useResume";

/** A play() the browser refused for want of user activation. Any other refusal is followed by an element event that says what happened. */
export function notAllowed(err: unknown): boolean {
  return err instanceof DOMException && err.name === "NotAllowedError";
}

/** What the join changes in the player's engine: whether the show has started, and whether playback is wanted. */
export interface JoinState {
  joined: boolean;
  wantPlay: boolean;
}

/** The player's view, as a refused play() sets it. */
export interface JoinView {
  setState(state: "idle" | "paused"): void;
  setJoined(joined: boolean): void;
  /** Takes down the "Resumed at" note, if it shows. */
  clearNote(): void;
}

/** Takes the join for its caller, once: false when the show has already joined, so that every later call passes over it. */
export function claimJoin(g: JoinState): boolean {
  if (g.joined) return false;
  g.joined = true;
  return true;
}

/** A play() refused for want of user activation shows paused, and the show stays joined: so it is for every play() but a first move's join. */
export function showRefused(g: JoinState, view: JoinView): void {
  g.wantPlay = false;
  view.setState("paused");
}

/**
 * Undoes a join the first move made, whose play() the browser refused: the show has not started, so the player is idle and not joined,
 * the note goes, and the first move listens on for the next activating event to join. player:refused tells the page, which brings
 * back its hint.
 */
export function unjoin(g: JoinState, view: JoinView): void {
  g.joined = false;
  g.wantPlay = false;
  view.clearNote();
  view.setJoined(false);
  view.setState("idle");
  document.dispatchEvent(new Event("player:refused"));
}

/**
 * What follows a join's refused play(), by who made the join. The first move's is undone (unjoin), since a phone's browser refuses some
 * of the touches a page hears and lets in another: iOS Safari the lift of a touch that dragged or was held, Chrome the start of any
 * touch. Any other join, the play button's, a key's, the ride's, the carry's on arrival, the lock screen's, shows paused and stays
 * joined (showRefused), as every refused play() does.
 */
export function refusalOf(byFirstMove: boolean, g: JoinState, view: JoinView): () => void {
  return byFirstMove ? () => unjoin(g, view) : () => showRefused(g, view);
}

/** The player's own moves, as the join makes them. */
export interface JoinMoves {
  /** Moves to a track and a position (the player's goTo). */
  goTo(index: number, seconds: number): void;
  /** Cues the active track again from its start, so a source that failed before the join loads afresh. */
  recue(): void;
  /** Plays the active element, and hands back play()'s promise (none without an element) for the join to catch, never to await. */
  play(): Promise<void> | undefined;
  /** What follows a refusal of that play() for want of user activation (refusalOf). */
  refused(): void;
}

/**
 * The join's first moves, synchronously inside the activating event's handler: the point it starts from (or, after a failure,
 * the active track cued again), then play(), then player:start, whose listener in the world creates and resumes the AudioContext
 * under the same user activation. Nothing here awaits: a reordered or awaited play() silences a phone, while a desktop browser
 * still plays. A play() the browser refuses for want of user activation goes to `refused` once the refusal comes back, before the
 * browser's next event.
 */
export function joinMoves(from: ResumePoint | null, failed: boolean, moves: JoinMoves): void {
  if (from) moves.goTo(from.index, from.seconds);
  else if (failed) moves.recue();
  moves.play()?.catch((err: unknown) => {
    if (notAllowed(err)) moves.refused();
  });
  document.dispatchEvent(new Event("player:start"));
}
