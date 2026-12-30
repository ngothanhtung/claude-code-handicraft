import { ease, line, rad, reflect, seg } from '../../core/math';
import type { ArrowDef, Key, LayerFold, Line, ModelDef, Motion, SignDef, Track, Vec2, Vec3 } from '../../core/types';

const WIDTH = 25;
const HEIGHT = 15;
/** Nửa chiều dài tờ giấy. */
const HALF = WIDTH / 2;
/** Nếp gấp đôi, nằm ở mép trên trong suốt các bước gấp. */
const TOP = HEIGHT / 2;
/** Bề rộng dải giấy sau khi gấp các nếp cách đều. */
const BAND = HEIGHT / 4;
/** Mép dưới của dải giấy. */
const LOW = TOP - BAND;
/** Nếp gấp tạo đáy thuyền, giữa dải giấy; thành thuyền cao nửa dải. */
const MID = TOP - BAND / 2;
const SLOPE = Math.SQRT2 + 1;
/** Nửa chiều dài phần đáy phẳng. */
const BOTTOM = HALF - (BAND / 2) * SLOPE;

const mirrorX = ({ at, normal }: Line): Line => ({ at: [-at[0], at[1]], normal: [-normal[0], normal[1]] });
const half = line(0, TOP, 0, 1);
const band = line(0, LOW, 0, -1);
// Cạnh ngắn gấp lên trùng cạnh dài, rồi gấp chia đôi góc 45 độ thêm một lần.
const corner = line(HALF, TOP, 1, -1);
const bow = line(HALF, TOP, Math.sin(Math.PI / 8), -Math.cos(Math.PI / 8));
const keel = line(0, MID, 0, -1);

const to = (step: number, from: number, end: number, value: number): Key => ({ step, from, to: end, value });
/** Gấp gần tới nơi, dừng lại căn mép, rồi mới đặt xuống. */
const turnOver = (step: number, a: number, b: number): Track => [
  to(step, a, a + (b - a) * 0.65, 160),
  to(step, a + (b - a) * 0.75, b, 180),
];

/** Chồng giấy phía trước là phần đã qua nếp gấp đôi. */
const FRONT = { only: [0], back: false };
const BACK = { except: [0], back: true };
type Side = typeof FRONT | typeof BACK;
/** [bắt đầu gấp, gấp xong, miết xong] trong bước. */
type Time = [number, number, number];

const crease = (step: number, f: Line, side: Side, [a, b]: Time, radius: number): LayerFold => ({
  step,
  kind: 'fold',
  line: f,
  ...side,
  radius,
  angle: turnOver(step, a, b),
  press: [to(step, b, b + 0.05, 1)],
  guide: [Math.max(0.02, a - 0.12), b - 0.06],
});
const pair = (step: number, f: Line, side: Side, time: Time, radius: number) => [
  crease(step, f, side, time, radius),
  crease(step, mirrorX(f), side, time, radius),
];

const T: Time = [0.17, 0.58, 0.86];
/** Các bước lật mặt sau rồi mới gấp. */
const FLIPPED: Time = [0.34, 0.66, 0.9];
const CORNER_2: Time = [0.18, 0.34, 0.48];
const BOW_2: Time = [0.6, 0.78, 0.94];

const folds: LayerFold[] = [
  crease(1, half, { except: [], back: false }, T, 0.5),
  crease(2, band, FRONT, T, 0.4),
  crease(3, band, BACK, FLIPPED, 0.4),
  ...pair(4, corner, BACK, T, 0.25),
  ...pair(5, bow, BACK, T, 0.2),
  ...pair(6, corner, FRONT, CORNER_2, 0.25),
  ...pair(6, bow, FRONT, BOW_2, 0.2),
  crease(7, keel, FRONT, T, 0.2),
  crease(8, keel, BACK, FLIPPED, 0.2),
];
const KEEL_FRONT = 11;
const KEEL_BACK = 12;

/** Điểm trên tờ giấy gốc nằm ở (x, y) của chồng trước hoặc chồng sau. */
const source = ([x, y]: Vec2, side: Side): Vec2 => [x, side === FRONT ? HEIGHT - y : y];
const foot = (f: Line, p: Vec2): Vec2 => {
  const [x, y] = reflect(f, ...p);
  return [(x + p[0]) / 2, (y + p[1]) / 2];
};
const arrow = (step: number, f: Line, side: Side, [a, b]: Time, from: Vec2, height: number, shift: Vec2, mirror = false): ArrowDef => {
  const up = side === FRONT ? 1 : -1;
  const [x, y] = reflect(f, ...from);
  return {
    step,
    from: [...from, 0.5 * up],
    to: [x + shift[0], y + shift[1], 0.9 * up],
    height: height * up,
    mirror,
    time: [Math.max(0.01, a - 0.1), a, b, b + 0.03],
    follow: { grip: source(from, side), hinge: source(foot(f, from), side) },
  };
};
const press = (step: number, [, b, c]: Time, side: Side, from: Vec2, end: Vec2, mirror = false): SignDef => {
  const z = side === FRONT ? 0.4 : -0.4;
  return { step, kind: 'press', time: [b + 0.06, c], at: [...from, z], to: [...end, z], mirror };
};
const flip = (step: number, y: number): SignDef => ({ step, kind: 'flip', time: [0.02, step === 6 ? 0.1 : 0.2], at: [0, y, 0] });

const TIP: Vec2 = [HALF, TOP];
const CORNER_END: Vec2 = [HALF - BAND, LOW];
const BOW_END: Vec2 = [HALF - BAND * SLOPE, LOW];
const CORNER_GRIP: Vec2 = [HALF - 0.4, LOW + 0.4];
const BOW_GRIP: Vec2 = [HALF - BAND - 0.1, LOW + 0.2];

/** Lộn thuyền: kéo hai mép ra, đẩy đáy qua, rồi miết cho thành thuyền đứng thẳng. */
const spread: Track = [to(9, 0.15, 0.4, 90)];
/** Lộn xong thành còn ngả ra ngoài, miết tới đâu đứng thẳng tới đó. */
const WALL_OPEN = 138;
const WALL_UP = 172;
const PRESS_WALL: [number, number] = [0.2, 0.75];
const wall: Track = [to(9, 0.42, 0.72, WALL_OPEN), to(10, ...PRESS_WALL, WALL_UP)];

/** Độ cao mặt nước trong chậu và phần thuyền chìm dưới nước. */
const WATER = 4.6;
const DRAUGHT = 0.55;
/** Thuyền bơi một vòng quanh chậu. */
const sail = (u: number) => {
  const angle = 2 * Math.PI * ease(seg(u, 0.34, 0.98));
  return { angle, x: 5 * Math.sin(angle), z: -5 * Math.cos(angle) };
};
/** Đa giác trong lòng thuyền ở độ cao `h` tính từ đáy. */
const inside = (h: number): Vec3[] => {
  // Hai đầu đáy thuyền dốc lên và hẹp dần về mũi.
  const part = h / (BAND / 2);
  const tip = BOTTOM + (HALF - BOTTOM) * part;
  const w = BAND / 2;
  const v = w * (1 - part);
  const y = TOP - h;
  return [[tip, y, v], [BOTTOM, y, w], [-BOTTOM, y, w], [-tip, y, v], [-tip, y, -v], [-BOTTOM, y, -w], [BOTTOM, y, -w], [tip, y, -v]];
};
const RIPPLES = [0.3, 0.33, 0.44, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8].map((u) => {
  const { x, z } = sail(u);
  return { at: 11 + u, x, z };
});

function motion(step: number, u: number): Motion {
  const still: Motion = { position: [0, 0, 0], rotation: [0, 0, 0], target: [0, 0, 0] };
  if (step === 0) {
    // Tờ giấy lật từ mặt màu sang mặt kẻ ô rồi hạ xuống bàn.
    const up = 1 - ease(seg(u, 0.3, 0.85));
    return {
      position: [0, up * 9, 0],
      rotation: [-up * 1.1, 0, up * Math.PI * (1 + 0.12 * Math.sin(u * 6))],
      target: [0, up * 8, 0],
    };
  }
  // Lật mặt ở bước 4, 7 và 9.
  let turns = 0;
  if (step === 3) turns = ease(seg(u, 0.03, 0.22));
  else if (step === 4 || step === 5) turns = 1;
  else if (step === 6) turns = 1 + ease(seg(u, 0.01, 0.12));
  else if (step === 7) turns = 2;
  else if (step === 8) turns = 2 + ease(seg(u, 0.03, 0.22));
  else if (step > 8) turns = 3;
  if (step < 9) {
    // Dải giấy dài nên lật quanh cạnh dài, vừa lật vừa quay đầu để mép trên vẫn ở trên.
    const done = Math.floor(turns);
    const now = Math.PI * (turns - done);
    return { ...still, rotation: [now, now, Math.PI * done], target: [0, 1.5 * Math.sin(now), 0], onTable: true };
  }
  // Dựng lên cho hai mép giấy hướng lên trên, lộn xong thì úp ngược lại thành thuyền.
  const stand = step > 9 ? 1 : ease(seg(u, 0.02, 0.13));
  const over = step > 9 ? 1 : ease(seg(u, 0.76, 0.95));
  // Bước cuối: nhấc thuyền lên cho chậu nước hiện ra, thả xuống rồi bơi một vòng.
  if (step === 11) {
    const up = ease(seg(u, 0, 0.12)) * (1 - ease(seg(u, 0.17, 0.32)));
    const afloat = ease(seg(u, 0.17, 0.32));
    const { x, z, angle } = sail(u);
    const side = ease(seg(u, 0, 0.14));
    const bob = afloat * Math.sin(u * 46);
    return {
      position: [x * side, 13 * up + (WATER - DRAUGHT + 0.08 * bob) * afloat, z * side],
      rotation: [-rad(270) + 0.035 * afloat * Math.sin(u * 37), -angle, Math.PI * turns],
      target: [0, 1 + (WATER - 1) * side, 0],
      onTable: true,
    };
  }
  return {
    position: [0, 2.5 * Math.sin(Math.PI * over), 0],
    rotation: [-rad(90) * stand - Math.PI * over, 0, Math.PI * turns],
    target: [0, 1 * stand, 0],
    onTable: true,
  };
}

/** Hai tay miết dọc hai thành thuyền cùng lúc; `z` là bên trước hoặc bên sau của giấy. */
const pressWall = (z: 1 | -1): SignDef => {
  const rim = (turned: number, x: number): Vec3 => {
    const a = rad(90 - turned);
    const high = BAND / 2 + 0.35;
    return [x, TOP + high * Math.sin(a), z * (BAND / 2 + high * Math.cos(a))];
  };
  const edge = z > 0 ? HEIGHT - 0.14 : 0.14;
  return {
    step: 10,
    kind: 'press',
    time: PRESS_WALL,
    at: rim(WALL_OPEN, -BOTTOM),
    to: rim(WALL_UP, BOTTOM),
    trace: { from: [-BOTTOM, edge], to: [BOTTOM, edge] },
    noIcon: z > 0,
  };
};

export const model: ModelDef = {
  sheet: { width: WIDTH, height: HEIGHT },
  folds: [],
  layers: {
    turn: 0,
    centre: [0, TOP],
    gap: 0.01,
    folds,
    evert: { top: TOP, half: HALF, bottom: BOTTOM, wallHeight: BAND / 2, ledge: [KEEL_FRONT, KEEL_BACK], flap: [1, 2], spread, wall },
  },
  arrows: [
    arrow(1, half, FRONT, T, [0, HEIGHT - 0.8], 5, [0, 0.4]),
    arrow(2, band, FRONT, T, [0, 0.5], 2.6, [0, -0.3]),
    arrow(3, band, BACK, FLIPPED, [0, 0.5], 2.6, [0, -0.3]),
    arrow(4, corner, BACK, T, CORNER_GRIP, 1.8, [0, -0.2], true),
    arrow(5, bow, BACK, T, BOW_GRIP, 1.6, [0, 0], true),
    arrow(6, corner, FRONT, CORNER_2, CORNER_GRIP, 1.8, [0, -0.2], true),
    arrow(6, bow, FRONT, BOW_2, BOW_GRIP, 1.6, [0, 0], true),
    arrow(7, keel, FRONT, T, [0, LOW + 0.3], 0.9, [0, 0.8]),
    arrow(8, keel, BACK, FLIPPED, [0, LOW + 0.3], 0.9, [0, 0.8]),
    // Kéo hai mép giấy ra hai phía.
    { step: 9, from: [0, TOP + 0.6, 0.8], to: [0, TOP + 1.2, 5], height: 0, time: [0.13, 0.19, 0.34, 0.4] },
    { step: 9, from: [0, TOP + 0.6, -0.8], to: [0, TOP + 1.2, -5], height: 0, time: [0.13, 0.19, 0.34, 0.4] },
  ],
  signs: [
    press(1, T, FRONT, [-HALF, TOP], [HALF, TOP]),
    press(2, T, FRONT, [-HALF, LOW], [HALF, LOW]),
    flip(3, LOW),
    press(3, FLIPPED, BACK, [HALF, LOW], [-HALF, LOW]),
    press(4, T, BACK, CORNER_END, TIP, true),
    press(5, T, BACK, BOW_END, TIP, true),
    flip(6, MID),
    press(6, CORNER_2, FRONT, CORNER_END, TIP, true),
    press(6, BOW_2, FRONT, BOW_END, TIP, true),
    press(7, T, FRONT, [-BOTTOM, MID], [BOTTOM, MID]),
    flip(8, MID),
    press(8, FLIPPED, BACK, [BOTTOM, MID], [-BOTTOM, MID]),
    pressWall(1),
    pressWall(-1),
  ],
  centreY: {
    start: TOP,
    track: [to(1, 0.3, 0.8, TOP / 2), to(3, 0.5, 0.95, TOP - BAND / 2), to(8, 0.4, 0.9, TOP - BAND / 4)],
  },
  basin: { show: [to(11, 0.03, 0.14, 1)], radius: 18, height: 7, water: WATER, waterline: inside(DRAUGHT + 0.2), ripples: RIPPLES },
  motion,
};

/** Dùng trong bài kiểm tra. */
export const measure = { HALF, TOP, BAND, LOW, MID, BOTTOM, HEIGHT };
