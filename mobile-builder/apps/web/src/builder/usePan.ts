"use client";

import { useEffect, useRef, type RefObject } from "react";

/** True while the space bar is held, as in Figma: then any drag moves the view. */
export function useSpaceHeld() {
  const held = useRef(false);
  useEffect(() => {
    // Space still types in fields and presses focused buttons.
    const typing = (t: EventTarget | null) =>
      t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON|A|SUMMARY)$/.test(t.tagName) || t.getAttribute("role") === "button");
    const down = (e: KeyboardEvent) => {
      if (e.code === "Space" && !typing(e.target)) {
        if (!held.current) document.body.classList.add("panning-ready");
        held.current = true;
        e.preventDefault();
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        held.current = false;
        document.body.classList.remove("panning-ready");
      }
    };
    const blur = () => {
      held.current = false;
      document.body.classList.remove("panning-ready");
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, []);
  return held;
}

/**
 * Drag to move around a scrolling area, like the hand tool in Figma: drag the empty background,
 * hold Space and drag anywhere, or drag with the middle mouse button.
 * Returns a ref that is true right after a drag, so the click that ends it can be ignored.
 */
export function useDragScroll(ref: RefObject<HTMLElement | null>, isBackground: (t: HTMLElement) => boolean) {
  const space = useSpaceHeld();
  const moved = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let start: { x: number; y: number; left: number; top: number; id: number } | null = null;
    const down = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      const ok = e.button === 1 || (e.button === 0 && (space.current || isBackground(t)));
      if (!ok) return;
      start = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop, id: e.pointerId };
      moved.current = false;
      if (e.button === 1 || space.current) e.preventDefault();
    };
    const move = (e: PointerEvent) => {
      if (!start || e.pointerId !== start.id) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (!moved.current && Math.hypot(dx, dy) < 4) return;
      if (!moved.current) {
        moved.current = true;
        el.setPointerCapture(e.pointerId);
        el.classList.add("panning");
      }
      el.scrollLeft = start.left - dx;
      el.scrollTop = start.top - dy;
    };
    const up = (e: PointerEvent) => {
      if (!start || e.pointerId !== start.id) return;
      start = null;
      el.classList.remove("panning");
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
      // The click that follows a drag must not select or deselect anything.
      if (moved.current) setTimeout(() => (moved.current = false), 0);
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
  }, [ref, isBackground, space]);
  return moved;
}
