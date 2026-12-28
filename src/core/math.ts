import type { Line, Track, Vec2 } from './types';

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const seg = (u: number, a: number, b: number) => clamp((u - a) / (b - a));
export const ease = (t: number) => t * t * t * (t * (6 * t - 15) + 10);
export const rad = (degrees: number) => (degrees * Math.PI) / 180;

export function trackAt(track: Track | undefined, p: number, start = 0): number {
  let v = start;
  for (const k of track ?? []) v = lerp(v, k.value, ease(seg(p - k.step, k.from, k.to)));
  return v;
}

export function line(px: number, py: number, nx: number, ny: number): Line {
  const l = Math.hypot(nx, ny);
  return { at: [px, py], normal: [nx / l, ny / l] };
}

/** Khoảng cách có dấu từ điểm tới nếp gấp; dương là phía được gấp. */
export const signedDistance = (f: Line, x: number, y: number) =>
  (x - f.at[0]) * f.normal[0] + (y - f.at[1]) * f.normal[1];

/** Vị trí của một điểm sau khi gập sát theo nếp. */
export function reflect(f: Line, x: number, y: number): Vec2 {
  const s = 2 * signedDistance(f, x, y);
  return [x - s * f.normal[0], y - s * f.normal[1]];
}
