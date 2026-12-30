import { ease, lerp, line, rad, reflect, seg } from '../../core/math';
import type { Key, LayerFold, Line, ModelDef, Motion, Track, Vec2, Vec3 } from '../../core/types';

/** Tờ giấy chữ nhật ban đầu dài LONG, xé bỏ phần thừa còn hình vuông cạnh SIDE. */
const SIDE = 18;
const LONG = 25;
/** Nửa đường chéo: chiều cao và nửa đáy của hình tam giác ở hình 3. */
const H = SIDE / Math.SQRT2;
/** Độ cao mép giấy nằm ngang ở hình 4, cũng là mép dưới của mũ. */
const RIM = H * (2 - Math.SQRT2);
/** Nửa mép trên của mũ. */
const TOP = H * (Math.SQRT2 - 1);

const mirrorX = ({ at, normal }: Line): Line => ({ at: [-at[0], at[1]], normal: [-normal[0], normal[1]] });
// Góc bên phải gập vào chạm đường dấu giữa, mép dưới của nó song song với mép trên.
const right = line(TOP, H, H, H - RIM);
const flat = line(0, RIM, 0, -1);
// Nếp chéo đi từ góc dưới của vành mũ, chia đôi góc 45 độ.
const slant = line(-RIM, RIM, -Math.sin(Math.PI / 8), Math.cos(Math.PI / 8));
/** Đầu trên của nếp chéo. */
const SLANT_END: Vec2 = [RIM * (Math.SQRT2 - 1), RIM + RIM * (2 - Math.SQRT2)];

const to = (step: number, from: number, end: number, value: number): Key => ({ step, from, to: end, value });
/** Gấp gần tới nơi, dừng lại căn mép, rồi mới đặt xuống. */
const fold = (step: number, a: number, b: number): Track => [
  to(step, a, a + (b - a) * 0.65, 160),
  to(step, a + (b - a) * 0.75, b, 180),
];
const press = (step: number, a: number, b: number): Track => [to(step, a, b, 1)];

/** Các mốc trong bước gấp vành, mặt trước và mặt sau làm giống nhau. */
interface RimTime {
  step: number;
  mark: [number, number, number, number];
  lift: [number, number];
  tuck: [number, number];
  lower: [number, number];
  press: [number, number];
}
const first: RimTime = { step: 9, mark: [0.08, 0.2, 0.32, 0.42], lift: [0.45, 0.54], tuck: [0.55, 0.69], lower: [0.71, 0.8], press: [0.83, 0.94] };
const second: RimTime = { step: 10, mark: [0.48, 0.55, 0.6, 0.65], lift: [0.66, 0.71], tuck: [0.71, 0.79], lower: [0.8, 0.86], press: [0.88, 0.95] };

/** Nếp chéo: gấp ra lấy dấu, mở lại, nhấc lớp giấy lên, gấp vào trong rồi đặt xuống. */
const rim = (t: RimTime, line: Line, flap: number, back: boolean): LayerFold[] => [
  {
    step: t.step,
    kind: 'mark',
    line,
    only: [flap],
    back,
    radius: 0.25,
    angle: [to(t.step, t.mark[0], t.mark[1], 178), to(t.step, t.mark[2], t.mark[3], 0)],
    press: [to(t.step, t.mark[1], lerp(t.mark[1], t.mark[2], 0.2), 1)],
    guide: [Math.max(0.01, t.mark[0] - 0.07), t.mark[1]],
  },
  {
    step: t.step,
    kind: 'fold',
    line,
    only: [flap],
    back: !back,
    inner: true,
    radius: 0.12,
    angle: [to(t.step, ...t.tuck, 180)],
    press: [to(t.step, t.press[0] - 0.02, lerp(...t.press, 0.2), 1)],
  },
  {
    step: t.step,
    kind: 'lift',
    line: flat,
    only: [flap],
    back,
    radius: 0,
    angle: [to(t.step, ...t.lift, 80), to(t.step, ...t.lower, 0)],
  },
];

const RIGHT = 3;
const LEFT = 4;
const FLAP_BACK = 5;
const FLAP_FRONT = 9;
const diagonal = line(0, H, 0, -1);
const folds: LayerFold[] = [
  // Gấp chéo tờ giấy chữ nhật để tìm hình vuông, xé phần thừa xong thì mở ra.
  {
    step: 1,
    kind: 'mark',
    line: diagonal,
    radius: 0.6,
    angle: [...fold(1, 0.17, 0.62), to(3, 0.62, 0.82, 0)],
    press: press(1, 0.62, 0.7),
    guide: [0.02, 0.5],
  },
  { step: 4, kind: 'fold', line: line(0, H, 0, 1), radius: 0.6, angle: fold(4, 0.13, 0.5), press: press(4, 0.5, 0.57), guide: [0.02, 0.4] },
  {
    step: 5,
    kind: 'mark',
    line: line(0, 0, 1, 0),
    radius: 0.45,
    angle: [to(5, 0.1, 0.28, 162), to(5, 0.31, 0.37, 180), to(5, 0.62, 0.84, 0)],
    press: [to(5, 0.36, 0.42, 1)],
  },
  { step: 6, kind: 'fold', line: right, radius: 0.5, angle: fold(6, 0.17, 0.58), press: press(6, 0.58, 0.67), guide: [0.02, 0.5] },
  { step: 7, kind: 'fold', line: mirrorX(right), back: true, radius: 0.5, angle: fold(7, 0.33, 0.64), press: press(7, 0.64, 0.72), guide: [0.24, 0.56] },
  // Mặt đang ở trên lúc này là mặt sau, nên lớp dưới cùng được gấp trước.
  { step: 8, kind: 'fold', line: flat, back: true, except: [1, RIGHT, LEFT], radius: 0.5, angle: fold(8, 0.17, 0.58), press: press(8, 0.58, 0.67), guide: [0.02, 0.5] },
];
folds.push(...rim(first, mirrorX(slant), FLAP_BACK, true));
folds.push(
  { step: 10, kind: 'fold', line: flat, only: [1], except: [RIGHT, LEFT], radius: 0.5, angle: fold(10, 0.15, 0.31), press: press(10, 0.31, 0.34), guide: [0.11, 0.28] },
  ...rim(second, slant, FLAP_FRONT, false),
);

const opened: Track = [to(11, 0.12, 0.42, 1)];

const EXTRA = LONG - SIDE;

function motion(step: number, u: number): Motion {
  const still: Motion = { position: [0, 0, 0], rotation: [0, 0, 0], target: [0, 0, 0] };
  if (step === 0) {
    // Tờ giấy lật từ mặt màu sang mặt kẻ ô rồi hạ xuống bàn.
    const up = 1 - ease(seg(u, 0.3, 0.85));
    return {
      position: [0, up * 9, 0],
      rotation: [-up * 1.1, Math.PI / 4, up * Math.PI * (1 + 0.12 * Math.sin(u * 6))],
      target: [0, up * 8, EXTRA / 2],
    };
  }
  if (step < 4) {
    const away = step === 3 ? ease(seg(u, 0.42, 0.62)) : 0;
    return { ...still, rotation: [0, Math.PI / 4, 0], target: [2.5 * away, 0, (EXTRA / 2) * (1 - away)], onTable: true };
  }
  // Gấp chéo xong thì xoay cho cạnh dài nằm ngang ở trên.
  if (step === 4) return { ...still, rotation: [0, (Math.PI / 4) * (1 - ease(seg(u, 0.78, 0.96))), 0], onTable: true };
  if (step < 7) return { ...still, onTable: true };
  // Lật mặt sau ở bước 8, lật lại mặt trước ở bước 11.
  let turn = 0;
  if (step === 7) turn = ease(seg(u, 0.03, 0.22));
  else if (step < 10) turn = 1;
  else if (step === 10) turn = 1 + ease(seg(u, 0.01, 0.1));
  // Lúc lật, giấy dựng cao lên nên máy quay nhìn cao theo.
  if (step < 11) return { ...still, rotation: [0, 0, Math.PI * turn], target: [0, 5 * Math.abs(Math.sin(Math.PI * turn)), 0], onTable: true };
  // Dựng mũ đứng trên bàn, vành ở dưới, rồi xoay chậm một vòng.
  const stand = ease(seg(u, 0.02, 0.2));
  return {
    position: [0, 0, 0],
    rotation: [-stand * rad(90), 2 * Math.PI * ease(seg(u, 0.4, 0.97)), 0],
    target: [0, 2.6 * stand, 0],
    onTable: true,
  };
}

/** Điểm trên tờ giấy gốc nằm ở (x, y) của hình vuông xoay chéo, trước mọi nếp gấp. */
const source = (x: number, y: number): Vec2 => [(x + y - H) / Math.SQRT2, (y - H - x) / Math.SQRT2 + SIDE / 2];
/** Ngược lại với `source`: chỗ của điểm (x, y) trên tờ giấy gốc khi giấy còn phẳng. */
const placed = (x: number, y: number, z: number): Vec3 => [(x - y + SIDE / 2) / Math.SQRT2, H + (x + y - SIDE / 2) / Math.SQRT2, z];
const foot = (f: Line, p: Vec2): Vec2 => {
  const [x, y] = reflect(f, ...p);
  return [(x + p[0]) / 2, (y + p[1]) / 2];
};
/** Mũi tên tan dần theo điểm giấy `p` khi gấp qua nếp `f`. Điểm lấy trên lớp giấy phía dưới. */
const along = (f: Line, p: Vec2) => ({ grip: source(...p), hinge: source(...foot(f, p)) });
/** Như trên, cho lớp giấy phía trên (đã gấp chéo xuống). */
const alongTop = (f: Line, p: Vec2) => {
  const [a, b] = [p, foot(f, p)];
  return { grip: source(a[0], 2 * H - a[1]), hinge: source(b[0], 2 * H - b[1]) };
};

/** Đầu nhọn của lớp giấy đã gấp lên. */
const TIP: Vec2 = [0, 2 * RIM - 1];
const unflap = (p: Vec2) => reflect(flat, ...p);
const onTop = ([x, y]: Vec2) => source(x, 2 * H - y);
/** Mũi tên gấp lấy dấu theo nếp chéo; `up` là phía đang hướng lên. */
const markArrow = (f: Line, up: 1 | -1) => {
  const [x, y] = reflect(f, ...TIP);
  return { from: [...TIP, 0.5 * up] as Vec3, to: [x, y + 0.4, 0.8 * up] as Vec3, height: 3 * up };
};

export const model: ModelDef = {
  sheet: { width: SIDE, height: LONG },
  folds: [],
  layers: {
    turn: 45,
    centre: [0, H],
    trim: {
      step: 2,
      keep: SIDE,
      radius: 0.5,
      angle: [...fold(2, 0.17, 0.55), to(3, 0.03, 0.17, 0)],
      press: press(2, 0.55, 0.64),
      tear: [to(3, 0.22, 0.44, 28), to(3, 0.44, 0.58, 90)],
      aside: [to(3, 0.44, 0.6, 1)],
      gone: [to(4, 0, 0.07, 1)],
      guide: [0.02, 0.45],
    },
    folds,
    open: {
      amount: opened,
      angle: 34,
      top: H,
      halfTop: TOP,
      slope: (RIM - TOP) / (H - RIM),
      front: [RIGHT, FLAP_FRONT],
      back: [LEFT, FLAP_BACK],
    },
  },
  arrows: [
    { step: 1, from: [0, 1], to: [0, 2 * H - 1], height: 7, time: [0.05, 0.16, 0.62, 0.66], follow: along(diagonal, [0, 1]) },
    { step: 2, from: placed(0, LONG - 0.7, 0.5), to: placed(0, SIDE - EXTRA + 0.7, 0.5), height: 4, follow: { grip: [0, LONG - 0.7], hinge: [0, SIDE] } },
    { step: 3, from: placed(-6, SIDE + 2, 0.6), to: placed(-4.5, LONG + 3, 0.6), height: 1, time: [0.17, 0.24, 0.38, 0.43] },
    { step: 3, from: [0, 2 * H - 1], to: [0, 1], height: 7, time: [0.54, 0.62, 0.82, 0.86], follow: along(diagonal, [0, 1]) },
    { step: 4, from: [0, 2 * H - 1], to: [0, 1], height: 7, time: [0.02, 0.12, 0.5, 0.54], follow: along(line(0, H, 0, 1), [0, 2 * H - 1]) },
    { step: 5, from: [H * 0.72, H - 2], to: [-H * 0.72, H - 2], height: 6, time: [0.02, 0.1, 0.37, 0.4], follow: along(line(0, 0, 1, 0), [H * 0.72, H - 2]) },
    { step: 5, from: [-H * 0.72, H - 2], to: [H * 0.72, H - 2], height: 6, time: [0.55, 0.62, 0.84, 0.88], follow: along(line(0, 0, 1, 0), [H * 0.72, H - 2]) },
    { step: 6, from: [H - 1.2, H - 0.6], to: [0.7, RIM + 0.9], height: 4, follow: alongTop(right, [H - 1.2, H - 0.6]) },
    { step: 7, from: [-(H - 1.2), H - 0.6, -0.5], to: [-0.7, RIM + 0.9, -0.5], height: -4, time: [0.23, 0.33, 0.64, 0.68], follow: along(mirrorX(right), [-(H - 1.2), H - 0.6]) },
    { step: 8, from: [0, 0.8, -0.5], to: [0, 2 * RIM - 2, -5], height: -0.8, follow: along(flat, [0, 0.8]) },
    { step: 9, ...markArrow(mirrorX(slant), -1), time: [0.01, 0.08, 0.2, 0.22], follow: { grip: source(0, 1), hinge: source(...unflap(foot(mirrorX(slant), TIP))) } },
    { step: 10, from: [0, 0.8], to: [0, 2 * RIM - 2, 5], height: 0.8, time: [0.1, 0.15, 0.31, 0.33], follow: alongTop(flat, [0, 0.8]) },
    { step: 10, ...markArrow(slant, 1), time: [0.41, 0.48, 0.55, 0.57], follow: { grip: source(0, 2 * H - 1), hinge: onTop(unflap(foot(slant, TIP))) } },
  ],
  signs: [
    { step: 1, kind: 'press', time: [0.65, 0.88], at: [-H, H, 0.4], to: [H, H, 0.4] },
    // Bước sau xé theo đúng nếp này nên còn giữ nét đứt.
    {
      step: 2,
      kind: 'press',
      time: [0.6, 0.86],
      at: placed(-SIDE / 2, SIDE, 0.4),
      to: placed(SIDE / 2, SIDE, 0.4),
      trace: { from: [-SIDE / 2, SIDE + 0.1], to: [SIDE / 2, SIDE + 0.1] },
      keepUntil: 3,
    },
    { step: 4, kind: 'press', time: [0.55, 0.75], at: [-H, H, 0.4], to: [H, H, 0.4] },
    // Hai bước sau gấp góc giấy vào chạm đường dấu giữa nên còn cần nhìn thấy nó.
    { step: 5, kind: 'press', time: [0.4, 0.54], at: [0, H, 0.4], to: [0, 0, 0.4], keepUntil: 7 },
    { step: 6, kind: 'press', time: [0.65, 0.84], at: [TOP, H, 0.4], to: [RIM, RIM, 0.4] },
    { step: 7, kind: 'flip', time: [0.02, 0.2], at: [H * 0.5, H * 0.55, 0] },
    { step: 7, kind: 'press', time: [0.7, 0.87], at: [-TOP, H, -0.4], to: [-RIM, RIM, -0.4] },
    { step: 8, kind: 'press', time: [0.65, 0.84], at: [RIM, RIM, -0.4], to: [-RIM, RIM, -0.4] },
    { step: 9, kind: 'press', time: [0.21, 0.32], at: [RIM, RIM, -0.5], to: [-SLANT_END[0], SLANT_END[1], -0.5] },
    { step: 9, kind: 'press', time: [0.83, 0.94], at: [RIM, RIM, -0.5], to: [-SLANT_END[0], SLANT_END[1], -0.5] },
    { step: 10, kind: 'flip', time: [0, 0.09], at: [RIM * 0.6, RIM + 1, 0] },
    { step: 10, kind: 'press', time: [0.33, 0.4], at: [-RIM, RIM, 0.4], to: [RIM, RIM, 0.4] },
    { step: 10, kind: 'press', time: [0.55, 0.6], at: [-RIM, RIM, 0.5], to: [SLANT_END[0], SLANT_END[1], 0.5] },
    { step: 10, kind: 'press', time: [0.87, 0.95], at: [-RIM, RIM, 0.5], to: [SLANT_END[0], SLANT_END[1], 0.5] },
  ],
  centreY: {
    start: H,
    track: [to(4, 0.78, 0.96, H * 0.55), to(8, 0.2, 0.6, H * 0.8), to(10, 0.02, 0.12, H * 0.72), to(10, 0.3, 0.6, H * 0.8)],
  },
  motion,
};

/** Dùng trong bài kiểm tra. */
export const measure = { SIDE, LONG, H, RIM, TOP, SLANT_END, source };
