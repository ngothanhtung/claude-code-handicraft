/**
 * Gấp theo từng lớp giấy, cho các bài không đối xứng: gập ra trước hoặc ra sau, chọn lớp,
 * gấp lấy dấu rồi mở, nhấc lớp giấy lên để luồn vào trong, cuối cùng mở phồng ra.
 * Toạ độ như `paper.ts`: x ngang, y dọc, z cao khỏi mặt giấy; tờ giấy gốc có x = 0 ở giữa.
 */
import { apply, average, creaseOf, reflectAfter, splitCells, triangulate } from './cells';
import type { Affine, Cell, CreaseSegment } from './cells';
import { evert, type EvertState } from './evert';
import { ease, lerp, line, rad, reflect, seg, signedDistance, trackAt } from './math';
import type { LayerFold, LayersDef, ModelDef, Vec2, Vec3 } from './types';

interface LayerCell extends Cell {
  /** Bit k bật khi ô đã được nếp k đưa đi. */
  moved: number;
  z: number;
}
/** Nếp gấp kèm số đo tính sẵn: trục quay và độ cao trung bình của các lớp được gấp. */
interface Plan {
  def: LayerFold;
  axis: number;
  middle: number;
  inside: number;
  outside: number;
}
export interface LayersState {
  folds: { angle: number; extra: number; press: number }[];
  open: number;
  evert?: EvertState;
  trim?: { angle: number; press: number; tear: number; aside: number; gone: number };
  body: 0;
}

const GAP = 0.02;
const EDGE = 0.07;
const SQUEEZE = 0.25;
/** Khe rất nhỏ để phần giấy sẽ xé có đỉnh riêng, không dính vào phần giữ lại. */
const SEAM = 0.001;
/** Bán kính nếp gấp phần thừa khi đã miết, đủ để nằm trên lớp giấy gấp chéo. */
const TRIM_AXIS = 0.07;
const OFFSETS = [0, 0.025, 0.06, 0.11, 0.18, 0.28, 0.4, 0.54, 0.7];
const bits = (list: number[] | undefined) => (list ?? []).reduce((s, k) => s | (1 << k), 0);

export class LayeredPaper {
  readonly sides = [1] as const;
  readonly material: number[] = [];
  readonly indices: number[] = [];
  readonly creases: CreaseSegment[][] = [];
  readonly centreCrease: CreaseSegment[] = [];
  shade = 0;

  private readonly def: LayersDef;
  private readonly start: Affine;
  private readonly plans: Plan[] = [];
  private cells: LayerCell[];
  private readonly gap: number;
  private readonly halfWidth: number;
  /** Bit của nếp gấp hẳn đầu tiên, chia tờ giấy thành mặt trước và mặt sau. */
  private readonly firstFold: number;
  /** Bề dày chồng giấy trước khi gấp phần `ledge` của `evert`. */
  private thick = 0;
  private bs = 0;
  private bz = 0;

  constructor({ sheet: { width, height }, layers }: ModelDef) {
    this.def = layers!;
    this.gap = this.def.gap ?? GAP;
    this.firstFold = 1 << this.def.folds.findIndex((f) => f.kind === 'fold');
    const keep = this.def.trim?.keep ?? height;
    const a = rad(this.def.turn);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const [cx, cy] = this.def.centre;
    // Xoay tờ giấy gốc quanh tâm rồi đặt tâm vào `centre`.
    this.start = [c, -s, s, c, cx + (s * keep) / 2, cy - (c * keep) / 2];
    const w = (this.halfWidth = width / 2);
    this.cells = [{ m: [[-w, 0], [w, 0], [w, keep], [-w, keep]], t: this.start, moved: 0, z: 0 }];
    this.cut(w, keep);
    triangulate([...this.cells, ...this.strip(w, keep, height)], this.sides, this.material, this.indices);
  }

  get vertexCount() {
    return this.material.length / 2;
  }

  stateAt(p: number): LayersState {
    return {
      folds: this.def.folds.map((f) => {
        const press = trackAt(f.press, p);
        return { angle: rad(trackAt(f.angle, p)), extra: f.radius * (1 - press), press };
      }),
      open: trackAt(this.def.open?.amount, p),
      evert: this.def.evert && {
        spread: trackAt(this.def.evert.spread, p) - 90,
        wall: 90 - trackAt(this.def.evert.wall, p),
      },
      trim: this.def.trim && {
        angle: rad(trackAt(this.def.trim.angle, p)),
        press: trackAt(this.def.trim.press, p),
        tear: rad(trackAt(this.def.trim.tear, p)),
        aside: trackAt(this.def.trim.aside, p),
        gone: trackAt(this.def.trim.gone, p),
      },
      body: 0,
    };
  }

  deform(mx: number, my: number, s: LayersState, out: Vec3, lift = 0): Vec3 {
    if (s.trim && my > this.def.trim!.keep) {
      if (s.trim.gone < 1) return this.trimmed(mx, my, s.trim, out, lift);
      // Dọn đi rồi thì thu về mép giấy, không còn nhìn thấy.
      my = this.def.trim!.keep;
    }
    if (!s.evert || s.evert.spread <= -90) return this.folded(mx, my, s, out, lift);
    // Lúc mới mở thì chuyển dần từ chồng giấy phẳng sang hình đang lộn.
    const blend = ease(seg(s.evert.spread, -90, -70));
    if (blend === 1) return this.everted(mx, my, s.evert, out, lift);
    const [x, y, z] = this.folded(mx, my, s, out, lift);
    this.everted(mx, my, s.evert, out, lift);
    out[0] = lerp(x, out[0], blend);
    out[1] = lerp(y, out[1], blend);
    out[2] = lerp(z, out[2], blend);
    return out;
  }

  /** Phần giấy thừa: gấp quanh mép dưới của nó, rồi xoay và dời như một mảnh cứng. */
  private trimmed(mx: number, my: number, s: NonNullable<LayersState['trim']>, out: Vec3, lift: number): Vec3 {
    const { keep, radius } = this.def.trim!;
    const d = my - keep;
    const axis = TRIM_AXIS + radius * (1 - s.press);
    this.bend(d, lift, s.angle, axis, axis);
    this.shade = s.angle > 0 ? s.press * Math.max(0, 1 - d / 0.12) : 0;
    const [cos, sin] = [Math.cos(s.tear), Math.sin(s.tear)];
    const px = mx - this.halfWidth;
    const x = (px * cos + this.bs * sin) * (1 - s.gone);
    const y = this.bs * cos - px * sin;
    const at = apply(this.start, [this.halfWidth + x + 1.6 * s.aside + 5 * s.gone, keep * (1 - s.aside) + y]);
    out[0] = at[0];
    out[1] = at[1];
    out[2] = this.bz + 1.4 * Math.sin(Math.PI * s.aside);
    return out;
  }

  /** Tìm chỗ của điểm trên chồng giấy hình thang rồi đặt lên thuyền đang lộn. */
  private everted(mx: number, my: number, state: EvertState, out: Vec3, lift: number): Vec3 {
    const def = this.def.evert!;
    let flat = apply(this.start, [mx, my]);
    let z = 0;
    let up = 1;
    let moved = 0;
    this.shade = 0;
    for (let k = 0; k < this.plans.length; k++) {
      const { def: fold, axis, inside, outside } = this.plans[k];
      if ((moved & inside) !== inside || moved & outside) continue;
      const d = signedDistance(fold.line, ...flat);
      this.shade = Math.max(this.shade, 1 - Math.abs(d) / 0.12);
      if (d <= 1e-6 || def.ledge.includes(k)) continue;
      const flip = fold.back ? -1 : 1;
      moved |= 1 << k;
      flat = reflect(fold.line, ...flat);
      z = flip * (2 * axis - z * flip);
      up = -up;
    }
    const side = moved & 1 ? 1 : -1;
    const depth = side > 0 ? z - 2 * this.plans[0].axis : -z;
    // Ép sát các lớp lại, nếu không nhìn vào lòng thuyền sẽ thấy khe giữa các lớp giấy.
    evert(def, state, flat[0], def.top - flat[1], side, (moved & ~1) !== 0, depth * SQUEEZE, lift * up * side, this.thick * SQUEEZE, out);
    return out;
  }

  private folded(mx: number, my: number, s: LayersState, out: Vec3, lift: number): Vec3 {
    this.shade = 0;
    // `flat` là vị trí khi mọi nếp đã gập sát, dùng để biết điểm này thuộc lớp nào.
    let flat = apply(this.start, [mx, my]);
    let [x, y] = flat;
    let z = lift;
    let moved = 0;
    for (let k = 0; k < this.plans.length; k++) {
      const { def, axis, middle, inside, outside } = this.plans[k];
      if ((moved & inside) !== inside || moved & outside) continue;
      const { angle, extra, press } = s.folds[k];
      const [nx, ny] = def.line.normal;
      const flip = def.back ? -1 : 1;
      if (def.kind === 'lift') {
        if (angle === 0) continue;
        // Quay cả lớp giấy quanh đúng mép gấp của nó.
        const d = signedDistance(def.line, x, y);
        const h = axis - middle;
        const ps = h - (h * Math.PI) / 2;
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        const [u, v] = [d - ps, z * flip - axis];
        const next = ps + u * cos + v * sin;
        z = flip * (axis + v * cos - u * sin);
        x += nx * (next - d);
        y += ny * (next - d);
        continue;
      }
      const d = signedDistance(def.line, ...flat);
      if (angle > 0) {
        if (Math.abs(d) < 0.12) this.shade = Math.max(this.shade, press * (1 - Math.abs(d) / 0.12));
        this.bend(d, z * flip, angle, axis + extra, axis + extra - middle);
        x += nx * (this.bs - d);
        y += ny * (this.bs - d);
        z = this.bz * flip;
      }
      if (def.kind === 'fold' && d > 1e-6) {
        moved |= 1 << k;
        flat = reflect(def.line, ...flat);
      }
    }
    const { open } = this.def;
    if (open && s.open > 0) {
      const front = moved & bits(open.front) || (!(moved & bits(open.back)) && moved & this.firstFold) ? 1 : -1;
      const drop = Math.max(0, open.top - y);
      const across = Math.min(1, Math.abs(x) / (open.halfTop + drop * open.slope));
      const bulge = Math.cos((across * Math.PI) / 2);
      const tilt = rad(open.angle) * s.open;
      z += front * drop * Math.sin(tilt) * bulge;
      y = Math.min(y, open.top - drop * (1 - (1 - Math.cos(tilt)) * bulge));
      x *= 1 - 0.1 * s.open;
    }
    out[0] = x;
    out[1] = y;
    out[2] = z;
    return out;
  }

  /** Uốn quanh trục ở độ cao `axis`; `arc` là bán kính tới lớp giấy ở giữa. */
  private bend(s: number, z: number, angle: number, axis: number, arc: number) {
    const h = (arc * angle) / 2;
    const u = s + h;
    if (u <= 0) {
      this.bs = s;
      this.bz = z;
      return;
    }
    const a = Math.min(u / arc, angle);
    const rest = Math.max(0, u - arc * angle);
    this.bs = -h + (axis - z) * Math.sin(a) + rest * Math.cos(a);
    this.bz = axis - (axis - z) * Math.cos(a) + rest * Math.sin(a);
  }

  /** Các ô của phần giấy thừa. */
  private strip(w: number, keep: number, height: number): Cell[] {
    if (height <= keep) return [];
    const y = keep + SEAM;
    let cells: Cell[] = [{ m: [[-w, y], [w, y], [w, height], [-w, height]], t: [1, 0, 0, 1, 0, 0] }];
    for (const f of [line(w, 0, -1, 0), line(-w, 0, 1, 0), line(0, height, 0, -1)]) cells = splitCells(cells, f, EDGE);
    for (const o of [...OFFSETS.slice(1), 0.9, 1.15, 1.45, 1.8, 2.2]) cells = splitCells(cells, line(0, keep, 0, 1), o);
    return cells;
  }

  private cut(w: number, height: number) {
    const flat = (at: Vec2, normal: Vec2) => {
      const [x, y] = apply(this.start, at);
      const [a, b, c, d] = this.start;
      return line(x, y, a * normal[0] + b * normal[1], c * normal[0] + d * normal[1]);
    };
    // Viền mảnh quanh tờ giấy để tô sậm mép.
    for (const f of [flat([w, 0], [-1, 0]), flat([-w, 0], [1, 0]), flat([0, 0], [0, 1]), flat([0, height], [0, -1])])
      this.cells = splitCells(this.cells, f, EDGE);

    this.def.folds.forEach((def, k) => {
      if (this.def.evert?.ledge[0] === k) this.thick = Math.max(...this.cells.map((c) => Math.abs(c.z)));
      const inside = bits(def.only);
      const outside = bits(def.except);
      const chosen = (c: LayerCell) => (c.moved & inside) === inside && !(c.moved & outside);
      if (def.kind === 'lift') {
        // Dùng lại trục của nếp đã tạo ra lớp giấy này.
        const { axis, middle } = this.plans[def.only![def.only!.length - 1]];
        this.plans.push({ def, axis, middle, inside, outside });
        this.creases.push([]);
        return;
      }
      for (const o of OFFSETS) {
        this.cells = splitCells(this.cells, def.line, o, chosen);
        if (o) this.cells = splitCells(this.cells, def.line, -o, chosen);
      }
      const flip = def.back ? -1 : 1;
      const picked = this.cells.filter(
        (c) => chosen(c) && signedDistance(def.line, ...apply(c.t, average(c.m))) > 0,
      );
      // Luồn vào trong thì chỉ vòng sát lớp giấy của nó, còn lại phải vòng qua cả chồng.
      const stack = def.inner ? picked : this.cells;
      const axis = Math.max(...stack.map((c) => c.z * flip)) + this.gap;
      const middle = picked.reduce((sum, c) => sum + c.z * flip, 0) / picked.length;
      this.plans.push({ def, axis, middle, inside, outside });
      this.creases.push(creaseOf(picked, def.line));
      if (def.kind === 'fold')
        for (const c of picked) {
          c.moved |= 1 << k;
          c.z = flip * (2 * axis - c.z * flip);
          c.t = reflectAfter(def.line, c.t);
        }
    });

    // Đáy thuyền gãy ở hai đầu phần phẳng.
    if (this.def.evert) for (const o of [1, -1]) this.cells = splitCells(this.cells, line(0, 0, 1, 0), o * this.def.evert.bottom);

    // Chia đều thêm để giấy cong mịn khi mở phồng.
    if (this.def.open) {
      const { top } = this.def.open;
      for (let i = -14; i <= 14; i++) this.cells = splitCells(this.cells, line(0, 0, 1, 0), i * 0.7);
      for (let i = 1; i < 8; i++) this.cells = splitCells(this.cells, line(0, top, 0, -1), i * 0.8);
    }
  }
}
