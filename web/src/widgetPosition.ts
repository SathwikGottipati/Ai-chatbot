export type Point = { x: number; y: number };
export type Size = { width: number; height: number };

export function widgetSize(viewport: Size, expanded: boolean): Size {
  return {
    width: expanded ? Math.min(460, Math.max(52, viewport.width - 24)) : 52,
    height: expanded ? Math.min(704, Math.max(52, viewport.height - 24)) : 52,
  };
}

export function keepOnScreen(point: Point, size: Size, viewport: Size): Point {
  const insetX = Math.min(12, Math.max(0, (viewport.width - size.width) / 2));
  const insetY = Math.min(12, Math.max(0, (viewport.height - size.height) / 2));
  return {
    x: Math.max(
      insetX,
      Math.min(point.x, viewport.width - size.width - insetX),
    ),
    y: Math.max(
      insetY,
      Math.min(point.y, viewport.height - size.height - insetY),
    ),
  };
}

export function resizeFromCorner(
  point: Point,
  before: Size,
  after: Size,
): Point {
  return {
    x: point.x + before.width - after.width,
    y: point.y + before.height - after.height,
  };
}
