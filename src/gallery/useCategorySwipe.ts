import { useEffect, useRef, useState, type RefObject } from "react";

type Direction = "next" | "prev";

type Options = {
  enabled: boolean;
  rootRef: RefObject<HTMLElement | null>;
  canNext: boolean;
  canPrev: boolean;
  onNext: () => void;
  onPrev: () => void;
  /** Extra selector for elements whose own horizontal gestures must win. */
  ignoreSelector?: string;
};

const DEFAULT_IGNORE = [
  "input",
  "textarea",
  "select",
  "button",
  "a",
  "[role=tablist]",
  "[role=slider]",
  "[contenteditable=true]",
  "[data-no-category-swipe]",
  "[data-card-stage]",
].join(", ");

function insideHorizontalScroller(target: Element, root: HTMLElement) {
  let element: Element | null = target;
  while (element && element !== root) {
    const style = getComputedStyle(element);
    if (/(auto|scroll)/.test(style.overflowX) && element.scrollWidth > element.clientWidth + 4) return true;
    element = element.parentElement;
  }
  return false;
}

/**
 * Change category with a deliberate sideways swipe on phones. Vertical scrolling
 * always wins; controls, horizontal scrollers and live preview stages opt out.
 *
 * Touch events are used for fingers because the browser may cancel pointer
 * events as soon as it considers the gesture a scroll. Once the gesture is
 * clearly horizontal we take ownership with preventDefault().
 */
export function useCategorySwipe({ enabled, rootRef, canNext, canPrev, onNext, onPrev, ignoreSelector }: Options) {
  const [preview, setPreview] = useState<Direction | null>(null);
  const callbacks = useRef({ onNext, onPrev, canNext, canPrev });
  callbacks.current = { onNext, onPrev, canNext, canPrev };

  useEffect(() => {
    const root = rootRef.current;
    if (!enabled || !root) return;

    type Gesture = {
      key: number;
      x: number;
      y: number;
      lastX: number;
      lastTime: number;
      velocity: number;
      horizontal: boolean | null;
    };
    let gesture: Gesture | null = null;

    const targetAllowed = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return false;
      if (target.closest(ignoreSelector ? `${DEFAULT_IGNORE}, ${ignoreSelector}` : DEFAULT_IGNORE)) return false;
      return !insideHorizontalScroller(target, root);
    };

    const cancelGesture = () => {
      gesture = null;
      setPreview(null);
    };

    const begin = (key: number, x: number, y: number, time: number) => {
      gesture = { key, x, y, lastX: x, lastTime: time, velocity: 0, horizontal: null };
    };

    /** Returns true once a horizontal gesture has taken ownership (so touchmove can preventDefault). */
    const moveTo = (key: number, x: number, y: number, time: number) => {
      const current = gesture;
      if (!current || current.key !== key) return false;
      const dx = x - current.x;
      const dy = y - current.y;
      if (current.horizontal === null) {
        if (Math.hypot(dx, dy) < 10) return false;
        if (Math.abs(dx) > Math.abs(dy) * 1.15) {
          current.horizontal = true;
        } else {
          // A vertical scroll owns this gesture from now on.
          cancelGesture();
          return false;
        }
      }
      const dt = time - current.lastTime;
      if (dt > 0) current.velocity = (x - current.lastX) / dt;
      current.lastX = x;
      current.lastTime = time;
      const rtl = getComputedStyle(document.documentElement).direction === "rtl";
      const towardNext = rtl ? dx > 0 : dx < 0;
      const direction: Direction | null = Math.abs(dx) < 16 ? null : towardNext ? "next" : "prev";
      const allowed = direction === "next" ? callbacks.current.canNext : direction === "prev" ? callbacks.current.canPrev : false;
      setPreview(allowed ? direction : null);
      return true;
    };

    const finish = (key: number, x: number, time: number, cancelled: boolean) => {
      const current = gesture;
      if (!current || current.key !== key) return;
      gesture = null;
      setPreview(null);
      if (cancelled || !current.horizontal) return;
      const dx = x - current.x;
      const distance = Math.abs(dx);
      const recent = time - current.lastTime <= 140;
      const quick = distance >= 28 && recent && Math.abs(current.velocity) >= 0.35;
      if (distance < 56 && !quick) return;
      const rtl = getComputedStyle(document.documentElement).direction === "rtl";
      const towardNext = rtl ? dx > 0 : dx < 0;
      if (towardNext) {
        if (callbacks.current.canNext) callbacks.current.onNext();
      } else if (callbacks.current.canPrev) {
        callbacks.current.onPrev();
      }
    };

    // Fingers: touch events, non-passive move so a horizontal gesture can prevent browser scrolling.
    const touchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1 || !targetAllowed(event.target)) return;
      const touch = event.touches[0];
      if (touch) begin(touch.identifier, touch.clientX, touch.clientY, event.timeStamp);
    };
    const findTouch = (list: TouchList, key: number) => {
      for (let index = 0; index < list.length; index++) {
        const touch = list[index];
        if (touch && touch.identifier === key) return touch;
      }
      return null;
    };
    const touchMove = (event: TouchEvent) => {
      if (!gesture) return;
      const touch = findTouch(event.touches, gesture.key);
      if (!touch) return;
      if (moveTo(gesture.key, touch.clientX, touch.clientY, event.timeStamp) && event.cancelable) {
        event.preventDefault();
      }
    };
    const touchEnd = (event: TouchEvent) => {
      if (!gesture) return;
      const touch = findTouch(event.changedTouches, gesture.key);
      if (!touch) return;
      const wasHorizontal = Boolean(gesture.horizontal);
      finish(gesture.key, touch.clientX, event.timeStamp, false);
      if (wasHorizontal && event.cancelable) event.preventDefault();
    };
    const touchCancel = () => cancelGesture();

    // Mouse and pen: pointer events. Touch pointers are handled above.
    const pointerDown = (event: PointerEvent) => {
      if (event.pointerType === "touch" || !event.isPrimary) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      if (!targetAllowed(event.target)) return;
      begin(event.pointerId, event.clientX, event.clientY, event.timeStamp);
    };
    const pointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch" || !gesture || gesture.key !== event.pointerId) return;
      moveTo(event.pointerId, event.clientX, event.clientY, event.timeStamp);
    };
    const pointerUp = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      finish(event.pointerId, event.clientX, event.timeStamp, false);
    };
    const pointerCancel = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      if (gesture?.key === event.pointerId) cancelGesture();
    };

    root.addEventListener("touchstart", touchStart, { passive: true });
    root.addEventListener("touchmove", touchMove, { passive: false });
    window.addEventListener("touchend", touchEnd, { passive: false });
    window.addEventListener("touchcancel", touchCancel);
    root.addEventListener("pointerdown", pointerDown);
    window.addEventListener("pointermove", pointerMove);
    window.addEventListener("pointerup", pointerUp);
    window.addEventListener("pointercancel", pointerCancel);
    return () => {
      root.removeEventListener("touchstart", touchStart);
      root.removeEventListener("touchmove", touchMove);
      window.removeEventListener("touchend", touchEnd);
      window.removeEventListener("touchcancel", touchCancel);
      root.removeEventListener("pointerdown", pointerDown);
      window.removeEventListener("pointermove", pointerMove);
      window.removeEventListener("pointerup", pointerUp);
      window.removeEventListener("pointercancel", pointerCancel);
    };
  }, [enabled, rootRef, ignoreSelector]);

  return preview;
}
