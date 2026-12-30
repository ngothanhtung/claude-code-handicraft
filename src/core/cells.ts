/** Cắt tờ giấy thành ô nhỏ và chia tam giác, dùng chung cho mọi kiểu gấp. */
import { lerp, signedDistance } from './math';
import type { Line, Vec2 } from './types';

export type Affine = [number, number, number, number, number, number];
export interface Cell {
  /** Đa giác trên tờ giấy gốc. */
  m: Vec2[];
  /** Phép biến đổi từ tờ giấy gốc sang vị trí sau các nếp đã gấp. */
  t: Affine;
}
/** Một đoạn nếp gấp trên tờ giấy gốc, kèm toạ độ dọc theo nếp để chia nét đứt. */
export interface CreaseSegment {
  a: Vec2;
  b: Vec2;
  sa: number;
  sb: number;
  /** 1 khi mặt kẻ ô đang ngửa lên lúc gấp nếp này, -1 khi lớp giấy đang úp. */
  up: 1 | -1;
}

export const apply = (t: Affine, p: Vec2): Vec2 => [
  t[0] * p[0] + t[1] * p[1] + t[4],
  t[2] * p[0] + t[3] * p[1] + t[5],
];
export const average = (ps: Vec2[]): Vec2 => [
  ps.reduce((s, p) => s + p[0], 0) / ps.length,
  ps.reduce((s, p) => s + p[1], 0) / ps.length,
];

/** Phép lấy đối xứng qua nếp `f`, áp sau phép `t`. */
export function reflectAfter(f: Line, t: Affine): Affine {
  const [nx, ny] = f.normal;
  const w = 2 * (f.at[0] * nx + f.at[1] * ny);
  const r = [1 - 2 * nx * nx, -2 * nx * ny, -2 * nx * ny, 1 - 2 * ny * ny];
  return [
    r[0] * t[0] + r[1] * t[2],
    r[0] * t[1] + r[1] * t[3],
    r[2] * t[0] + r[3] * t[2],
    r[2] * t[1] + r[3] * t[3],
    r[0] * t[4] + r[1] * t[5] + w * nx,
    r[2] * t[4] + r[3] * t[5] + w * ny,
  ];
}

/** Cắt các ô thoả `test` theo đường song song với `f`, cách một khoảng `offset`. */
export function splitCells<T extends Cell>(cells: T[], f: Line, offset: number, test: (c: T) => boolean = () => true) {
  const out: T[] = [];
  for (const c of cells) {
    const d = c.m.map((p) => {
      const v = signedDistance(f, ...apply(c.t, p)) - offset;
      return Math.abs(v) < 1e-7 ? 0 : v;
    });
    if (!test(c) || !d.some((v) => v > 0) || !d.some((v) => v < 0)) {
      out.push(c);
      continue;
    }
    const front: Vec2[] = [];
    const back: Vec2[] = [];
    c.m.forEach((p, i) => {
      const j = (i + 1) % c.m.length;
      if (d[i] >= 0) front.push(p);
      if (d[i] <= 0) back.push(p);
      if (d[i] * d[j] < 0) {
        const s = d[i] / (d[i] - d[j]);
        const r: Vec2 = [lerp(p[0], c.m[j][0], s), lerp(p[1], c.m[j][1], s)];
        front.push(r);
        back.push(r);
      }
    });
    out.push({ ...c, m: front }, { ...c, m: back });
  }
  return out;
}

/** Các cạnh ô nằm trên nếp `f`. */
export function creaseOf(cells: Cell[], f: Line): CreaseSegment[] {
  const [nx, ny] = f.normal;
  const out: CreaseSegment[] = [];
  for (const c of cells) {
    const up = c.t[0] * c.t[3] - c.t[1] * c.t[2] > 0 ? 1 : -1;
    c.m.forEach((p, i) => {
      const q = c.m[(i + 1) % c.m.length];
      const a = apply(c.t, p);
      const b = apply(c.t, q);
      if (Math.abs(signedDistance(f, ...a)) < 1e-5 && Math.abs(signedDistance(f, ...b)) < 1e-5)
        out.push({ a: p, b: q, sa: a[1] * nx - a[0] * ny, sb: b[1] * nx - b[0] * ny, up });
    });
  }
  return out;
}

/** Chia ô thành tam giác; `sides` là [1, -1] khi nửa trái lấy đối xứng từ nửa phải. */
export function triangulate(cells: Cell[], sides: readonly number[], material: number[], indices: number[]) {
  const known = new Map<string, number>();
  const vertex = (x: number, y: number) => {
    const key = `${Math.round(x * 1e4)}_${Math.round(y * 1e4)}`;
    let i = known.get(key);
    if (i === undefined) {
      i = material.length / 2;
      known.set(key, i);
      material.push(x, y);
    }
    return i;
  };
  for (const c of cells)
    for (const side of sides) {
      const v = [...new Set(c.m.map((p) => vertex(p[0] * side, p[1])))];
      for (let i = 1; i < v.length - 1; i++)
        if (side > 0) indices.push(v[0], v[i], v[i + 1]);
        else indices.push(v[0], v[i + 1], v[i]);
    }
}
