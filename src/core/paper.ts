/**
 * Hình học tờ giấy, không phụ thuộc Babylon.js hay React.
 * Giấy được cắt thành ô nhỏ dọc theo mọi nếp gấp rồi uốn quanh từng nếp.
 * Chỉ tính nửa phải, nửa trái lấy đối xứng. x: ngang, y: dọc, z: cao khỏi mặt bàn.
 */
import { lerp, line, rad, signedDistance, trackAt } from './math';
import type { Line, ModelDef, Vec2, Vec3 } from './types';

type Affine = [number, number, number, number, number, number];
interface Cell {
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
}

export interface PaperState {
  centre: { angle: number; radius: number };
  folds: { angle: number; radius: number; press: number; squash: number }[];
  body: number;
}

const GAP = 0.02;
const EDGE = 0.07;
const OFFSETS = [0, 0.025, 0.06, 0.11, 0.18, 0.28, 0.4, 0.54, 0.7];
const CENTRE_LINE = line(0, 0, 1, 0);

const apply = (t: Affine, p: Vec2): Vec2 => [
  t[0] * p[0] + t[1] * p[1] + t[4],
  t[2] * p[0] + t[3] * p[1] + t[5],
];
const average = (ps: Vec2[]): Vec2 => [
  ps.reduce((s, p) => s + p[0], 0) / ps.length,
  ps.reduce((s, p) => s + p[1], 0) / ps.length,
];

export class Paper {
  /** Toạ độ đỉnh trên tờ giấy gốc: x0, y0, x1, y1, ... */
  readonly material: number[] = [];
  readonly indices: number[] = [];
  readonly creases: CreaseSegment[][] = [];
  readonly centreCrease: CreaseSegment[] = [];
  /** Độ sậm của mép gấp ở lần gọi `deform` gần nhất, giúp nhìn rõ từng lớp giấy. */
  shade = 0;

  private readonly model: ModelDef;
  private readonly thickness: number[] = [0];
  private cells: Cell[];
  private bs = 0;
  private bz = 0;

  constructor(model: ModelDef) {
    this.model = model;
    const { width, height } = model.sheet;
    const half = width / 2;
    this.cells = [{ m: [[0, 0], [half, 0], [half, height], [0, height]], t: [1, 0, 0, 1, 0, 0] }];
    model.folds.forEach((f, k) => this.thickness.push(2 * (this.thickness[k] + GAP) * (f.squash ?? 1)));
    this.cut(half, height);
    this.triangulate();
  }

  get vertexCount() {
    return this.material.length / 2;
  }

  stateAt(p: number): PaperState {
    const { centre, folds, body } = this.model;
    return {
      centre: {
        angle: rad(trackAt(centre?.angle, p)),
        radius: GAP + (centre?.radius ?? 0) * (1 - trackAt(centre?.press, p)),
      },
      folds: folds.map((f) => {
        const press = trackAt(f.press, p);
        return {
          angle: rad(trackAt(f.angle, p)),
          radius: GAP + f.radius * (1 - press),
          press,
          squash: lerp(1, f.squash ?? 1, press),
        };
      }),
      body: rad(trackAt(body?.angle, p)),
    };
  }

  /** Vị trí trong không gian của điểm (mx, my) trên tờ giấy gốc, nhô khỏi mặt giấy một khoảng `lift`. */
  deform(mx: number, my: number, s: PaperState, out: Vec3, lift = 0): Vec3 {
    const { folds, body } = this.model;
    this.shade = 0;
    if (s.centre.angle > 0) {
      this.bend(mx, lift, s.centre.angle, s.centre.radius, 0);
      out[0] = this.bs;
      out[1] = my;
      out[2] = this.bz;
      return out;
    }
    const side = mx < 0 ? -1 : 1;
    let x = Math.abs(mx);
    let y = my;
    let z = lift;
    let wing = false;
    for (let k = 0; k < folds.length; k++) {
      const fs = s.folds[k];
      const def = folds[k];
      if (fs.angle === 0) break;
      if (def.onlyAbove !== undefined && my < def.onlyAbove - 1e-6) {
        z *= fs.squash;
        continue;
      }
      const d = signedDistance(def.line, x, y);
      if (Math.abs(d) < 0.12) this.shade = Math.max(this.shade, fs.press * (1 - Math.abs(d) / 0.12));
      this.bend(d, z, fs.angle, fs.radius, this.thickness[k]);
      if (k === body?.wingFold) wing = d > 0;
      const move = this.bs - d;
      x += def.line.normal[0] * move;
      y += def.line.normal[1] * move;
      z = this.bz * fs.squash;
    }
    if (body && s.body > 0) {
      const r = 0.03;
      const arc = r + this.thickness[body.wingFold] * 0.5;
      const a = wing ? s.body : Math.min(x / arc, s.body);
      const rest = wing ? x - arc * s.body : Math.max(0, x - arc * s.body);
      const q = z + r;
      x = q * Math.sin(a) + rest * Math.cos(a);
      z = -r + q * Math.cos(a) - rest * Math.sin(a);
    }
    out[0] = x * side;
    out[1] = y;
    out[2] = z;
    return out;
  }

  /** Uốn lên quanh một trục nằm trên lớp giấy dày `t`; kết quả ở `bs`, `bz`. */
  private bend(s: number, z: number, angle: number, r: number, t: number) {
    const arc = r + t / 2;
    const h = (arc * angle) / 2;
    const u = s + h;
    if (u <= 0 || angle === 0) {
      this.bs = s;
      this.bz = z;
      return;
    }
    const axis = t + r;
    const a = Math.min(u / arc, angle);
    const rest = Math.max(0, u - arc * angle);
    this.bs = -h + (axis - z) * Math.sin(a) + rest * Math.cos(a);
    this.bz = axis - (axis - z) * Math.cos(a) + rest * Math.sin(a);
  }

  private split(f: Line, offset: number, test: (c: Cell) => boolean = () => true) {
    const out: Cell[] = [];
    for (const c of this.cells) {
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
      out.push({ m: front, t: c.t }, { m: back, t: c.t });
    }
    this.cells = out;
  }

  private cut(half: number, height: number) {
    this.split(CENTRE_LINE, half - EDGE);
    this.split(line(0, 0, 0, 1), EDGE);
    this.split(line(0, 0, 0, 1), height - EDGE);
    for (const o of OFFSETS) this.split(CENTRE_LINE, o);

    for (const { line: f, onlyAbove } of this.model.folds) {
      if (onlyAbove !== undefined) this.splitMaterial(onlyAbove);
      const test = (c: Cell) => onlyAbove === undefined || average(c.m)[1] > onlyAbove;
      for (const o of OFFSETS) {
        this.split(f, o, test);
        if (o) this.split(f, -o, test);
      }
      const [nx, ny] = f.normal;
      const w = 2 * (f.at[0] * nx + f.at[1] * ny);
      const r = [1 - 2 * nx * nx, -2 * nx * ny, -2 * nx * ny, 1 - 2 * ny * ny];
      const crease: CreaseSegment[] = [];
      for (const c of this.cells) {
        if (!test(c) || signedDistance(f, ...apply(c.t, average(c.m))) <= 0) continue;
        c.m.forEach((p, i) => {
          const q = c.m[(i + 1) % c.m.length];
          const a = apply(c.t, p);
          const b = apply(c.t, q);
          if (Math.abs(signedDistance(f, ...a)) < 1e-5 && Math.abs(signedDistance(f, ...b)) < 1e-5)
            crease.push({ a: p, b: q, sa: a[1] * nx - a[0] * ny, sb: b[1] * nx - b[0] * ny });
        });
        const t = c.t;
        c.t = [
          r[0] * t[0] + r[1] * t[2],
          r[0] * t[1] + r[1] * t[3],
          r[2] * t[0] + r[3] * t[2],
          r[2] * t[1] + r[3] * t[3],
          r[0] * t[4] + r[1] * t[5] + w * nx,
          r[2] * t[4] + r[3] * t[5] + w * ny,
        ];
      }
      this.creases.push(crease);
    }
    if (this.model.body) for (const o of OFFSETS.slice(1, 6)) this.split(CENTRE_LINE, o);

    for (const c of this.cells)
      c.m.forEach((a, i) => {
        const b = c.m[(i + 1) % c.m.length];
        if (a[0] < 1e-7 && b[0] < 1e-7) this.centreCrease.push({ a, b, sa: a[1], sb: b[1] });
      });
  }

  /** Cắt ngang tờ giấy gốc ở độ cao y, để `onlyAbove` luôn trùng với một đường biên ô. */
  private splitMaterial(y: number) {
    const saved = this.cells;
    this.cells = [];
    const done: Cell[] = [];
    for (const c of saved) {
      this.cells = [{ m: c.m, t: [1, 0, 0, 1, 0, 0] }];
      this.split(line(0, y, 0, 1), 0);
      for (const part of this.cells) done.push({ m: part.m, t: c.t });
    }
    this.cells = done;
  }

  private triangulate() {
    const known = new Map<string, number>();
    const vertex = (x: number, y: number) => {
      const key = `${Math.round(x * 1e4)}_${Math.round(y * 1e4)}`;
      let i = known.get(key);
      if (i === undefined) {
        i = this.vertexCount;
        known.set(key, i);
        this.material.push(x, y);
      }
      return i;
    };
    for (const c of this.cells)
      for (const side of [1, -1]) {
        const v = [...new Set(c.m.map((p) => vertex(p[0] * side, p[1])))];
        for (let i = 1; i < v.length - 1; i++)
          if (side > 0) this.indices.push(v[0], v[i], v[i + 1]);
          else this.indices.push(v[0], v[i + 1], v[i]);
      }
  }
}
