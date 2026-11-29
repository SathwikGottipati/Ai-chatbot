import { useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import {
  keepOnScreen,
  resizeFromCorner,
  widgetSize,
  type Point,
} from "./widgetPosition";

const storageKey = "august-widget-position";
const viewportSize = () => ({
  width: window.innerWidth,
  height: window.innerHeight,
});

export function useFloatingWidget(expanded: boolean) {
  const [layout, setLayout] = useState(() => {
    const viewport = viewportSize();
    const size = widgetSize(viewport, expanded);
    let point = {
      x: viewport.width - size.width - 24,
      y: viewport.height - size.height - 22,
    };
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
      if (
        saved &&
        Number.isFinite(saved.right) &&
        Number.isFinite(saved.bottom)
      )
        point = { x: saved.right - size.width, y: saved.bottom - size.height };
    } catch {
      /* Position persistence is optional in restricted embeds. */
    }
    return { size, point: keepOnScreen(point, size, viewport) };
  });
  const current = useRef(layout);
  current.current = layout;
  const drag = useRef<{
    id: number;
    start: Point;
    origin: Point;
    moved: boolean;
  } | null>(null);
  const suppressClick = useRef(false);
  const [dragging, setDragging] = useState(false);

  function save(point: Point) {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          right: point.x + current.current.size.width,
          bottom: point.y + current.current.size.height,
        }),
      );
    } catch {
      /* Keep the current position in memory when storage is unavailable. */
    }
  }

  function move(point: Point, persist = false) {
    const next = {
      ...current.current,
      point: keepOnScreen(point, current.current.size, viewportSize()),
    };
    current.current = next;
    setLayout(next);
    if (persist) save(next.point);
  }

  useLayoutEffect(() => {
    function resize() {
      const viewport = viewportSize();
      const before = current.current;
      const size = widgetSize(viewport, expanded);
      const point = keepOnScreen(
        resizeFromCorner(before.point, before.size, size),
        size,
        viewport,
      );
      current.current = { size, point };
      setLayout(current.current);
      save(point);
      drag.current = null;
      setDragging(false);
    }
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [expanded]);

  function onPointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0 || !event.isPrimary) return;
    suppressClick.current = false;
    drag.current = {
      id: event.pointerId,
      start: { x: event.clientX, y: event.clientY },
      origin: current.current.point,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: PointerEvent<HTMLButtonElement>) {
    const active = drag.current;
    if (!active || active.id !== event.pointerId) return;
    const dx = event.clientX - active.start.x;
    const dy = event.clientY - active.start.y;
    if (!active.moved && Math.hypot(dx, dy) < 5) return;
    active.moved = true;
    suppressClick.current = true;
    setDragging(true);
    move({ x: active.origin.x + dx, y: active.origin.y + dy });
  }

  function finishDrag(event: PointerEvent<HTMLButtonElement>) {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
    save(current.current.point);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const step = event.shiftKey ? 40 : 16;
    const offsets: Record<string, Point> = {
      ArrowLeft: { x: -step, y: 0 },
      ArrowRight: { x: step, y: 0 },
      ArrowUp: { x: 0, y: -step },
      ArrowDown: { x: 0, y: step },
    };
    if (event.key === "Home") {
      event.preventDefault();
      const viewport = viewportSize();
      move(
        {
          x: viewport.width - current.current.size.width - 24,
          y: viewport.height - current.current.size.height - 22,
        },
        true,
      );
    } else if (offsets[event.key]) {
      event.preventDefault();
      const point = current.current.point;
      move(
        {
          x: point.x + offsets[event.key].x,
          y: point.y + offsets[event.key].y,
        },
        true,
      );
    }
  }

  function wasDragged() {
    const moved = suppressClick.current;
    suppressClick.current = false;
    return moved;
  }

  return {
    style: { left: layout.point.x, top: layout.point.y, ...layout.size },
    dragging,
    wasDragged,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: finishDrag,
      onPointerCancel: finishDrag,
      onLostPointerCapture: finishDrag,
      onKeyDown,
    },
  };
}
