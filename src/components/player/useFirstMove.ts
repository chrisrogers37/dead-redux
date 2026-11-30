import { useEffect, useEffectEvent } from "react";
import { keyBelongsToControl, lettersActive } from "./keys";

const ARROWS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
const LETTERS = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "KeyQ", "KeyE"]);

function onWorldOrStick(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest("#world, [data-stick]") !== null;
}

/**
 * The first move's listeners, in the capture phase on window, until the function it returns removes them: the walking keys, a mouse's
 * press on the world or the stick, and a touch on either at its start and at its lift. Each calls `onMove` synchronously, inside the
 * event's own handler, and stays: the player's join takes the first and passes over the rest, unless the browser refused the first's
 * play(), which undoes the join (unjoin, in join.ts) so that a later one tries again.
 *
 * A touch is tried at both ends because phones let in different ends of it. iOS Safari refuses the lift of a touch that has dragged or
 * been held, and lets in only a tap's (WebKit bug 212117), so a touch that walks or looks can start the show there only as it starts
 * (touchstart). Chrome counts a touch only at its lift (pointerup, then touchend), and refuses its start. Space joins through the
 * player's play key. Mouse-look, the wheel and gamepads never count. Nothing stops the event, so the world still gets it: the first
 * key press also walks.
 */
export function listenForFirstMove(onMove: () => void): () => void {
  const off: (() => void)[] = [];
  const listen = <K extends "keydown" | "pointerdown" | "pointerup" | "touchstart" | "touchend">(type: K, handler: (e: WindowEventMap[K]) => void) => {
    window.addEventListener(type, handler, { capture: true });
    off.push(() => window.removeEventListener(type, handler, { capture: true }));
  };
  const onPointer = (e: PointerEvent) => {
    if (!onWorldOrStick(e.target)) return;
    if (e.type === "pointerdown" ? e.pointerType === "mouse" : e.pointerType !== "mouse") onMove();
  };
  const onTouch = (e: TouchEvent) => {
    if (onWorldOrStick(e.target)) onMove();
  };

  listen("keydown", (e) => {
    if (keyBelongsToControl(e)) return;
    if (ARROWS.has(e.code) || (LETTERS.has(e.code) && lettersActive(e))) onMove();
  });
  listen("pointerdown", onPointer);
  listen("pointerup", onPointer);
  listen("touchstart", onTouch);
  listen("touchend", onTouch);
  return () => off.forEach((f) => f());
}

/** The join: while `waiting`, the first move on the page starts the show (listenForFirstMove); once it has, the listeners go. */
export function useFirstMove(onMove: () => void, waiting: boolean): void {
  const fire = useEffectEvent(onMove);

  useEffect(() => {
    if (!waiting) return;
    return listenForFirstMove(() => fire());
  }, [waiting]);
}
