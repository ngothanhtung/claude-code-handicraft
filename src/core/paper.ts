/**
 * Hình học tờ giấy, không phụ thuộc Babylon.js hay React.
 * Giấy được cắt thành ô nhỏ dọc theo mọi nếp gấp rồi uốn quanh từng nếp.
 * Chỉ tính nửa phải, nửa trái lấy đối xứng. x: ngang, y: dọc, z: cao khỏi mặt bàn.
 */
import { apply, average, creaseOf, reflectAfter, splitCells, triangulate } from './cells';
import type { Cell, CreaseSegment } from './cells';
import { lerp, line, rad, signedDistance, trackAt } from './math';
import type { Line, ModelDef, Vec3 } from './types';

export interface PaperState {
  centre: { angle: number; radius: number };
  folds: { angle: number; radius: number; press: number; squash: number }[];
  body: number;
}

const GAP = 0.02;
const EDGE = 0.07;
const OFFSETS = [0, 0.025, 0.06, 0.11, 0.18, 0.28, 0.4, 0.54, 0.7];
const CENTRE_LINE = line(0, 0, 1, 0);

export class Paper {
  readonly sides = [1, -1] as const;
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
    triangulate(this.cells, this.sides, this.material, this.indices);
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

  private split(f: Line, offset: number, test?: (c: Cell) => boolean) {
    this.cells = splitCells(this.cells, f, offset, test);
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
      const moving = this.cells.filter((c) => test(c) && signedDistance(f, ...apply(c.t, average(c.m))) > 0);
      this.creases.push(creaseOf(moving, f));
      for (const c of moving) c.t = reflectAfter(f, c.t);
    }
    if (this.model.body) for (const o of OFFSETS.slice(1, 6)) this.split(CENTRE_LINE, o);

    for (const c of this.cells)
      c.m.forEach((a, i) => {
        const b = c.m[(i + 1) % c.m.length];
        if (a[0] < 1e-7 && b[0] < 1e-7) this.centreCrease.push({ a, b, sa: a[1], sb: b[1], up: 1 });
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
}
