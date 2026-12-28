"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from "react";
import type { DerivedSets, Track } from "@/lib/types";
import { formatDate } from "@/lib/format";
import { corsAfterError, stateAfterError } from "@/lib/fallback";
import { makeMoment, momentPath } from "@/lib/moments";
import { SITE_URL } from "@/lib/site";
import { nextIndex, prevIndex, setName } from "@/lib/queue";
import { Setlist } from "./Setlist";
import { FeaturedDayLinks } from "./FeaturedDays";
import { MomentActions } from "./MomentActions";
import { Transport } from "./Transport";
import { cueQueue } from "./cue";
import { claimJoin, joinMoves, notAllowed, refusalOf, showRefused, type JoinView } from "./join";
import { keyBelongsToControl, lettersActive } from "./keys";
import { useEventListener } from "./useEventListener";
import { useFirstMove } from "./useFirstMove";
import { SKIP_S, updateMediaPosition, useMediaSession } from "./useMediaSession";
import { clearResume, fits, readResume, useResume, type ResumePoint } from "./useResume";
import { useWakeLock } from "./useWakeLock";

export type PlayerState = "idle" | "loading" | "playing" | "paused" | "stalled" | "error";
export type Routing = "pending" | "webaudio" | "plain";

/** Two elements: the idle one loads the next track ahead, so a track change is quick. False plays every track on one element by a src swap. */
const TWO_ELEMENTS = true;
/** The idle element starts loading the next track this long before the active one ends. */
const PRELOAD_LEAD_S = 30;
/** Waiting longer than this shows "Reconnecting…". */
const STALL_MS = 2000;
/** A failed track reloads after this pause, up to RETRIES times. */
const RETRY_MS = 2000;
const RETRIES = 3;
/** How long "Resumed at …" shows. */
const NOTE_MS = 4000;
const MEDIA_EVENTS = ["loadedmetadata", "durationchange", "playing", "pause", "waiting", "stalled", "timeupdate", "seeked", "ended", "error"] as const;
/** The letter keys the player answers to: K plays and pauses, J and L seek, N and P change track. */
const PLAYER_LETTERS = new Set(["KeyK", "KeyJ", "KeyL", "KeyN", "KeyP"]);

declare global {
  interface Window {
    /** Render and playback stats the CI shoot script logs after every shot and every control a recording holds. */
    __hill?: Record<string, unknown>;
  }
}

/** Safari 17+ names the audio session; "playback" keeps the sound through the silent switch and in the background. */
type AudioSessionNavigator = Navigator & { audioSession?: { type: string } };

type Slot = 0 | 1;

/** What the player keeps between renders: which element plays and where the queue is. */
interface Engine {
  /** The element that plays. */
  active: Slot;
  /** The track the queue is on: the one the active element holds. */
  index: number;
  /** The track each element holds, or -1. */
  held: [number, number];
  /** Each element has fired loadedmetadata since its source was set, so its CORS check passed. */
  metadata: [boolean, boolean];
  /** The show has started (the first move happened). */
  joined: boolean;
  /** Playback should continue across reloads, track changes, a failed track and the re-mount. */
  wantPlay: boolean;
  /** The last track ended. */
  over: boolean;
  /** Where the active element starts after it re-mounts. */
  restartAt: number;
  /** A moment seek survives media failures until the active element has reached it. */
  pendingMoment: number | null;
  /** A playing event arrived before the active seek completed. */
  deferredPlaying: boolean;
  /** The element each slot was set up with, so a re-mount of one leaves the other alone. */
  els: [HTMLAudioElement | null, HTMLAudioElement | null];
  /** Removes each element's listeners. */
  off: [(() => void) | null, (() => void) | null];
  retries: number;
  stallTimer: number;
  retryTimer: number;
  noteTimer: number;
  /** performance.now() when the last track ended, until the next one plays; 0 when none is pending. */
  endedAt: number;
}

interface Props {
  /** The queue, never empty: a show without a recording gets no player. */
  tracks: Track[];
  sets: DerivedSets;
  featuredDate: string;
  showDate: string;
  venue: string;
  archiveUrl: string;
  /** A settled ride (ride.ts) shows the big title, the line and the seek band only. */
  settled: boolean;
  /** Where the first move starts, ahead of the saved point. */
  startAt?: ResumePoint | null;
  /** The verified track and time requested by a public moment link. */
  momentStart?: ResumePoint | null;
  recordingResumeKey?: string;
  sourceIdentifier?: string;
  /** Whether the card is open where a phone folds it into its strip, and what opens or folds it (Transport.tsx). */
  cardOpen?: boolean | null;
  onCard?: (open: boolean) => void;
  /** What Details holds. */
  children?: ReactNode | ((listeningDetails: ReactNode) => ReactNode);
}

const finiteOr = (n: number, fallback: number) => (Number.isFinite(n) && n > 0 ? n : fallback);

export function Player({ tracks, sets, featuredDate, showDate, venue, archiveUrl, settled, startAt, momentStart, recordingResumeKey, sourceIdentifier, cardOpen, onCard, children }: Props) {
  const resumeKey = recordingResumeKey ?? featuredDate;
  const initialIndex = momentStart?.index ?? 0;
  const aRef = useRef<HTMLAudioElement>(null);
  const bRef = useRef<HTMLAudioElement>(null);
  const eng = useRef<Engine>({
    active: 0,
    index: initialIndex,
    held: [-1, -1],
    metadata: [false, false],
    joined: false,
    wantPlay: false,
    over: false,
    restartAt: 0,
    pendingMoment: null,
    deferredPlaying: false,
    els: [null, null],
    off: [null, null],
    retries: 0,
    stallTimer: 0,
    retryTimer: 0,
    noteTimer: 0,
    endedAt: 0,
  });
  const [view, setView] = useState({ index: initialIndex, position: momentStart?.seconds ?? 0, duration: tracks[initialIndex].duration });
  const [state, setState] = useState<PlayerState>("idle");
  const [joined, setJoined] = useState(false);
  const [over, setOver] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  /** Whether Details is open. It is kept here, which a ride that settles and wakes leaves alone: the controls are drawn anew then. */
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [setlistOpen, setSetlistOpen] = useState(false);
  /** Whether each element still loads with crossOrigin; one turns false when its load fails the CORS check, and only that element re-mounts. */
  const [cors, setCors] = useState<[boolean, boolean]>([true, true]);
  const [corsA, corsB] = cors;
  /** How each element sounds, as the world reports it (world:routing): through its graph, or plain stereo. One it has not reported is pending. */
  const [routes, setRoutes] = useState<ReadonlyMap<HTMLAudioElement, Routing>>(() => new Map());

  function slotEl(slot: Slot) {
    return slot === 0 ? aRef.current : bRef.current;
  }

  function activeEl() {
    return slotEl(eng.current.active);
  }

  function idleSlot(): Slot {
    return eng.current.active === 0 ? 1 : 0;
  }

  /** The active track's length: the element's once it knows it, else the catalogue's. */
  function durationOf(el: HTMLAudioElement) {
    return finiteOr(el.duration, tracks[eng.current.index].duration);
  }

  /** Points an element at a track and a position; a different track sets its source. */
  function cue(slot: Slot, index: number, seconds: number) {
    const el = slotEl(slot);
    if (!el) return;
    const g = eng.current;
    if (g.held[slot] !== index) {
      el.src = tracks[index].mp3Url;
      g.held[slot] = index;
      g.metadata[slot] = false;
    }
    if (seconds > 0 || el.currentTime !== 0) el.currentTime = seconds;
  }

  /** The view as a refused play() sets it (join.ts). */
  const joinView: JoinView = {
    setState,
    setJoined,
    clearNote: () => {
      window.clearTimeout(eng.current.noteTimer);
      setNote(null);
    },
  };

  /** A refusal without user activation shows as paused; an interrupted or unplayable play is followed by an element event that says what happened. */
  function refused(err: unknown) {
    if (notAllowed(err)) showRefused(eng.current, joinView);
  }

  /** Plays the active element, and hands back play()'s promise for the caller to catch, never to await. */
  function playActive() {
    const el = activeEl();
    if (!el) return;
    eng.current.wantPlay = true;
    return el.play();
  }

  /** Plays the active element. Its promise is caught, never awaited. */
  function play() {
    playActive()?.catch(refused);
  }

  function pause() {
    const el = activeEl();
    if (el && !el.paused) {
      eng.current.wantPlay = false;
      el.pause();
    }
  }

  function showTrack(index: number, position: number) {
    setView({ index, position, duration: tracks[index].duration });
  }

  function showNote(text: string) {
    const g = eng.current;
    window.clearTimeout(g.noteTimer);
    setNote(text);
    g.noteTimer = window.setTimeout(() => setNote(null), NOTE_MS);
  }

  function playbackSession() {
    const nav = navigator as AudioSessionNavigator;
    if (nav.audioSession) nav.audioSession.type = "playback";
  }

  /** Lets the idle element play later without a fresh gesture (iOS asks for one per element): it is played and paused inside the join. */
  function unlockIdle() {
    const g = eng.current;
    const next = nextIndex(g.index, tracks.length);
    const slot = idleSlot();
    const el = slotEl(slot);
    if (!el || next === null) return;
    cue(slot, next, 0);
    el.play().catch(() => {});
    el.pause();
  }

  function clearStall() {
    const g = eng.current;
    window.clearTimeout(g.stallTimer);
    g.stallTimer = 0;
  }

  function clearRetry() {
    window.clearTimeout(eng.current.retryTimer);
  }

  /** Moves to a track and a position; keeps playing if it was playing, else only cues. */
  function goTo(index: number, seconds = 0, pendingMoment: number | null = null) {
    const g = eng.current;
    if (momentStart && !g.joined) return;
    g.pendingMoment = pendingMoment;
    g.deferredPlaying = false;
    const i = Math.min(Math.max(0, index), tracks.length - 1);
    clearRetry();
    g.retries = 0;
    g.over = false;
    setOver(false);
    cue(g.active, i, seconds);
    cueQueue(g, i, seconds);
    showTrack(i, seconds);
    if (g.wantPlay) {
      setState("loading");
      play();
    }
  }

  /** The show is over: stop, forget the saved point, and say so. */
  function finish() {
    const g = eng.current;
    g.over = true;
    g.wantPlay = false;
    activeEl()?.pause();
    g.pendingMoment = null;
    g.deferredPlaying = false;
    clearResume(resumeKey);
    setOver(true);
    setState("idle");
  }

  /**
   * Starts the show, synchronously inside the activating event's handler. Its first moves are joinMoves', in the order a phone's audio
   * needs. Nothing here awaits. A refused play() undoes a join the first move made, and leaves any other paused (refusalOf).
   */
  function join(byFirstMove = false) {
    const g = eng.current;
    if (!claimJoin(g)) return;
    /* A source that failed before the join loads again, with its retries to come. A working one keeps any position set before the
       join (the seek slider, J or L). */
    const failed = !!activeEl()?.error;
    if (failed) { clearRetry(); g.held[g.active] = -1; g.retries = 0; }
    playbackSession();
    const at = momentStart ?? (startAt && fits(startAt, tracks.length) ? startAt : null);
    const from = at ?? readResume(resumeKey, tracks.length);
    joinMoves(from, failed, {
      goTo: (index, seconds) => goTo(index, seconds, momentStart && seconds > 0 ? seconds : null),
      recue: () => cue(g.active, g.index, 0),
      play: playActive,
      refused: refusalOf(byFirstMove, g, joinView),
    });
    if (TWO_ELEMENTS) unlockIdle();
    setJoined(true);
    setState("loading");
    if (!at && from) showNote(`Resumed at ${from.index + 1} of ${tracks.length}`);
  }

  /** A failed track loads again from where it stopped, with its reloads to come: Try again, and the play button after an error. */
  function tryAgain() {
    const g = eng.current;
    const el = activeEl();
    if (!el) return;
    g.wantPlay = true;
    g.held[g.active] = -1;
    goTo(g.index, g.pendingMoment ?? el.currentTime, g.pendingMoment);
  }

  /** The play button, Space and K: the first press starts the show, then each press pauses or plays. */
  function toggle() {
    const g = eng.current;
    if (!g.joined) {
      join();
      return;
    }
    const el = activeEl();
    if (!el) return;
    if (g.over) {
      g.wantPlay = true;
      goTo(0);
      return;
    }
    if (state === "error") {
      tryAgain();
      return;
    }
    if (el.paused) play();
    else pause();
  }

  function seekTo(seconds: number) {
    const el = activeEl();
    if (!el) return;
    const g = eng.current;
    if (momentStart && !g.joined) return;
    g.pendingMoment = null;
    g.deferredPlaying = false;
    const s = Math.min(Math.max(0, seconds), durationOf(el));
    el.currentTime = s;
    setView((v) => ({ ...v, position: s }));
  }

  function seekBy(delta: number) {
    const el = activeEl();
    if (el) seekTo(el.currentTime + delta);
  }

  function next() {
    if (momentStart && !eng.current.joined) return;
    const i = nextIndex(eng.current.index, tracks.length);
    if (i === null) finish();
    else goTo(i);
  }

  function previous() {
    goTo(prevIndex(eng.current.index, tracks.length, activeEl()?.currentTime ?? 0));
  }

  /** Tells the world and the lock screen where playback is. */
  function announce(el: HTMLAudioElement) {
    const duration = durationOf(el);
    document.dispatchEvent(
      new CustomEvent("player:now", { detail: { index: eng.current.index, position: el.currentTime, duration, at: performance.now() } }),
    );
    updateMediaPosition(el.currentTime, duration);
  }

  /** Thirty seconds before the end, the idle element loads the next track in full. */
  function prepareNext(el: HTMLAudioElement) {
    if (!TWO_ELEMENTS) return;
    const g = eng.current;
    const next = nextIndex(g.index, tracks.length);
    if (next === null || durationOf(el) - el.currentTime > PRELOAD_LEAD_S) return;
    const slot = idleSlot();
    const idle = slotEl(slot);
    if (!idle || (g.held[slot] === next && idle.preload === "auto")) return;
    idle.preload = "auto";
    cue(slot, next, 0);
  }

  /** On ended: the next track plays at once, from the idle element when it holds it; the gap is logged for CI. */
  function advance() {
    const g = eng.current;
    const next = nextIndex(g.index, tracks.length);
    if (next === null) {
      finish();
      return;
    }
    g.endedAt = performance.now();
    g.deferredPlaying = false;
    const slot = idleSlot();
    if (TWO_ELEMENTS && slotEl(slot) && g.held[slot] === next) g.active = slot;
    else cue(g.active, next, 0);
    play();
    cueQueue(g, next, 0);
    showTrack(next, 0);
  }

  /** Waiting longer than 2 s shows Reconnecting… */
  function watchStall(el: HTMLAudioElement) {
    const g = eng.current;
    if (g.stallTimer) return;
    g.stallTimer = window.setTimeout(() => {
      g.stallTimer = 0;
      if (el === activeEl() && !el.paused && el.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) {
        setState((s) => (s === "playing" ? "stalled" : s));
      }
    }, STALL_MS);
  }

  /**
   * A failed track reloads from where it stopped, three times, then says it could not play. Playback stays wanted, so Next goes on
   * with the show. Before the join the now-plate stays idle through all of it: the show has not started.
   */
  function retry(el: HTMLAudioElement) {
    const g = eng.current;
    g.deferredPlaying = false;
    clearStall();
    setState(stateAfterError(g.joined, g.retries, RETRIES));
    if (g.retries >= RETRIES) return;
    g.retries += 1;
    const at = Math.floor(el.currentTime);
    const index = g.index;
    g.retryTimer = window.setTimeout(() => {
      if (el !== activeEl() || g.index !== index) return;
      if (g.pendingMoment !== null) {
        g.held[g.active] = -1;
        cue(g.active, index, g.pendingMoment);
      } else {
        el.src = `${tracks[index].mp3Url}#t=${at}`;
      }
      if (g.wantPlay) play();
    }, RETRY_MS);
  }

  /**
   * With crossOrigin set, a hop that fails the CORS check fails the load outright, before metadata. An element routed into a Web Audio
   * graph sounds only through it, so the fallback never retries that element: it re-mounts it alone without crossOrigin. A failed
   * preload leaves the playing element untouched; a failed playing element picks up on the new one from where it was.
   */
  function fallBack(slot: Slot) {
    const g = eng.current;
    const el = slotEl(slot);
    /* The stats name the error that sent the element to plain stereo. */
    (window.__hill ??= {}).corsFallback = { element: el?.id ?? null, code: el?.error?.code ?? null, message: el?.error?.message ?? "" };
    if (slot === g.active) {
      g.deferredPlaying = false;
      g.restartAt = g.pendingMoment ?? activeEl()?.currentTime ?? 0;
      clearStall();
      clearRetry();
    }
    // A functional update, so two failures before the next render both land.
    setCors((c) => corsAfterError(c, slot, false) ?? c);
  }

  function restartUnreachableMoment(el: HTMLAudioElement) {
    eng.current.pendingMoment = null;
    if (el.currentTime !== 0) el.currentTime = 0;
    setView((v) => ({ ...v, position: 0 }));
    showNote("The linked time is unavailable. Playing from the start of this track.");
  }

  /** Only a completed seek or actual playback can confirm the cue. A premetadata currentTime assignment reports its own value. */
  function reachedMoment(el: HTMLAudioElement) {
    const g = eng.current;
    if (g.pendingMoment === null) return true;
    if (!g.metadata[g.active] || el.seeking || el.readyState < HTMLMediaElement.HAVE_METADATA) return false;
    if (Math.abs(el.currentTime - g.pendingMoment) > 0.15) {
      restartUnreachableMoment(el);
      return !el.seeking && el.currentTime === 0;
    }
    g.pendingMoment = null;
    return true;
  }

  function startedPlaying(el: HTMLAudioElement) {
    const g = eng.current;
    g.deferredPlaying = false;
    clearStall();
    g.retries = 0;
    if (g.endedAt) {
      (window.__hill ??= {}).lastGapMs = Math.round(performance.now() - g.endedAt);
      g.endedAt = 0;
    }
    announce(el);
    setState("playing");
  }

  const onMedia = useEffectEvent((slot: Slot, ev: Event) => {
    const el = slotEl(slot);
    if (!el) return;
    const g = eng.current;
    const isActive = slot === g.active;
    switch (ev.type) {
      case "loadedmetadata":
      case "durationchange":
        if (ev.type === "loadedmetadata") {
          g.metadata[slot] = true;
          if (isActive && g.pendingMoment !== null) {
            if (Number.isFinite(el.duration) && g.pendingMoment >= el.duration) {
              restartUnreachableMoment(el);
            } else if (Math.abs(el.currentTime - g.pendingMoment) > 0.15) {
              el.currentTime = g.pendingMoment;
            }
          }
        }
        if (isActive) setView((v) => ({ ...v, duration: finiteOr(el.duration, v.duration) }));
        break;
      case "playing":
        if (!isActive || el.paused) return;
        if (el.seeking || !reachedMoment(el)) {
          g.deferredPlaying = true;
          return;
        }
        startedPlaying(el);
        break;
      case "pause":
        if (!isActive || el.ended || g.over) return;
        g.deferredPlaying = false;
        if (g.pendingMoment !== null) {
          if (!g.wantPlay) setState("paused");
          return;
        }
        g.wantPlay = false;
        announce(el);
        setState("paused");
        break;
      case "waiting":
      case "stalled":
        if (isActive) watchStall(el);
        break;
      case "timeupdate": {
        if (!isActive || g.pendingMoment !== null) return;
        const position = el.currentTime;
        setView((v) => ({ ...v, position }));
        announce(el);
        prepareNext(el);
        break;
      }
      case "seeked":
        if (isActive && reachedMoment(el)) {
          if (g.deferredPlaying && !el.seeking && !el.paused && el.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) {
            startedPlaying(el);
          } else {
            announce(el);
          }
        }
        break;
      case "ended":
        if (isActive && g.pendingMoment === null) advance();
        break;
      case "error":
        if (corsAfterError(cors, slot, g.metadata[slot])) {
          fallBack(slot);
          return;
        }
        if (!isActive) {
          g.held[slot] = -1;
          return;
        }
        retry(el);
        break;
    }
  });

  /** Sets up an element after it mounts: the world hears about it, and the active one is cued where the queue is. */
  const mount = useEffectEvent((slot: Slot, el: HTMLAudioElement) => {
    const g = eng.current;
    g.held[slot] = -1;
    g.metadata[slot] = false;
    document.dispatchEvent(new CustomEvent("player:element", { detail: { el, cors: cors[slot] } }));
    if (slot !== g.active || (momentStart && !g.joined)) return;
    cue(slot, g.index, g.pendingMoment ?? g.restartAt);
    if (g.wantPlay) play();
  });

  /* Each element gets its listeners when it mounts; a re-mount of one leaves the other, and whatever it is playing, alone. */
  useEffect(() => {
    const g = eng.current;
    ([0, 1] as const).forEach((slot) => {
      const el = slotEl(slot);
      if (!el || el === g.els[slot]) return;
      g.off[slot]?.();
      const listener = (ev: Event) => onMedia(slot, ev);
      for (const type of MEDIA_EVENTS) el.addEventListener(type, listener);
      g.off[slot] = () => {
        for (const type of MEDIA_EVENTS) el.removeEventListener(type, listener);
      };
      g.els[slot] = el;
      mount(slot, el);
    });
  }, [corsA, corsB]);

  /**
   * Keys on window while nothing text-like has focus: Space or K play and pause (the first press starts the show), J and L seek
   * 10 s, N and P change track. Letters act only while single-key shortcuts are on or the world has focus.
   */
  useEventListener<KeyboardEvent>("window", "keydown", (e) => {
    if (keyBelongsToControl(e)) return;
    if (e.code === "Space") {
      e.preventDefault();
      if (!e.repeat) toggle();
      return;
    }
    if (!PLAYER_LETTERS.has(e.code) || !lettersActive(e)) return;
    switch (e.code) {
      case "KeyJ":
        seekBy(-SKIP_S);
        break;
      case "KeyL":
        seekBy(SKIP_S);
        break;
      case "KeyK":
        if (!e.repeat) toggle();
        break;
      case "KeyN":
        if (!e.repeat) next();
        break;
      case "KeyP":
        if (!e.repeat) previous();
        break;
    }
  });

  useEventListener<CustomEvent<{ index: number }>>("document", "world:seek", (e) => {
    if (Number.isInteger(e.detail?.index)) goTo(e.detail.index);
  });

  /* Another control can start the show: a player:join dispatched synchronously inside its own activating handler joins, as the play
     button does. It is no first move, so a refused play() shows paused and the show stays joined (refusalOf). */
  useEventListener("document", "player:join", () => join());

  /* The ride's sleep timer stops the show. */
  useEventListener("document", "player:pause", () => pause());

  /* The world says how each element sounds. */
  useEventListener<CustomEvent<{ el: HTMLAudioElement; routing: Routing }>>("document", "world:routing", (e) => {
    const { el, routing } = e.detail;
    setRoutes((m) => (m.get(el) === routing ? m : new Map(m).set(el, routing)));
  });

  /* Tells the world and the HUD the state, and whether the last track has ended, and how the active element sounds: pending until the
     world reports it. A track change can make the other element the active one. */
  const publishState = useEffectEvent(() => {
    const el = activeEl();
    const routing = (el ? routes.get(el) : undefined) ?? "pending";
    document.dispatchEvent(new CustomEvent("player:state", { detail: { state, routing, over } }));
  });
  useEffect(() => {
    publishState();
  }, [state, routes, view.index, over]);

  useEffect(() => {
    const g = eng.current;
    return () => {
      g.off.forEach((f) => f?.());
      g.off = [null, null];
      g.els = [null, null];
      window.clearTimeout(g.stallTimer);
      window.clearTimeout(g.retryTimer);
      window.clearTimeout(g.noteTimer);
    };
  }, []);

  /* The first move's join, the only one a refused play() undoes (refusalOf). */
  useFirstMove(() => join(true), !joined);
  const playing = state === "playing";
  useWakeLock(playing || state === "stalled");
  useResume(resumeKey, playing, () => {
    const g = eng.current;
    const el = activeEl();
    return g.joined && !g.over && g.pendingMoment === null && el ? { index: g.index, seconds: el.currentTime } : null;
  });
  useMediaSession(tracks[view.index].title, `${formatDate(showDate)} · ${venue}`, playing, {
    play: () => {
      if (!eng.current.joined || activeEl()?.paused) toggle();
    },
    pause,
    previous,
    next,
    seekTo,
    seekBy,
  });

  const shareTrack = useMemo(
    () => sourceIdentifier ? makeMoment(sourceIdentifier, tracks, view.index, 0) : null,
    [sourceIdentifier, tracks, view.index],
  );

  function currentMomentUrl() {
    const g = eng.current;
    const el = activeEl();
    if (!shareTrack || g.index !== shareTrack.index || !el || !g.metadata[g.active] || g.held[g.active] !== g.index
      || !g.joined || g.over || g.pendingMoment !== null || el.error || el.ended || el.seeking
      || !Number.isFinite(el.duration) || el.currentTime >= Math.min(el.duration, shareTrack.duration)) return null;
    const moment = makeMoment(shareTrack.source, tracks, g.index, el.currentTime);
    return moment ? `${SITE_URL}${momentPath(featuredDate, moment)}` : null;
  }

  const listeningDetails = (
    <>
      {shareTrack && (
        <MomentActions disabled={!joined || over || (state !== "playing" && state !== "paused") || view.position >= view.duration} currentUrl={currentMomentUrl} />
      )}
      <Setlist tracks={tracks} sets={sets} current={view.index} open={setlistOpen} onOpen={setSetlistOpen} />
      <FeaturedDayLinks />
    </>
  );

  const status = note ?? (state === "loading" ? "Starting…" : state === "stalled" ? "Reconnecting…" : over ? `Show over · ${formatDate(showDate)}` : null);
  return (
    <>
      <audio id="show-audio-a" key={corsA ? "a-cors" : "a"} ref={aRef} preload="metadata" playsInline crossOrigin={corsA ? "anonymous" : undefined} />
      <audio id="show-audio-b" key={corsB ? "b-cors" : "b"} ref={bRef} preload="metadata" playsInline crossOrigin={corsB ? "anonymous" : undefined} />
      <Transport
        settled={settled}
        title={tracks[view.index].title}
        index={view.index}
        count={tracks.length}
        set={setName(view.index, sets)}
        position={view.position}
        duration={view.duration}
        status={status}
        failed={state === "error"}
        archiveUrl={archiveUrl}
        playing={playing || state === "loading" || state === "stalled"}
        waitingForMoment={Boolean(momentStart && !joined)}
        onPrevious={previous}
        onPlay={() => toggle()}
        onNext={next}
        onSeek={seekTo}
        onRetry={tryAgain}
        detailsOpen={detailsOpen}
        onDetails={setDetailsOpen}
        cardOpen={cardOpen}
        onCard={onCard}
      >
        {typeof children === "function" ? children(listeningDetails) : <>{children}{listeningDetails}</>}
      </Transport>
    </>
  );
}
