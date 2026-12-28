import { ease, line, reflect, seg } from '../../core/math';
import type { Line, ModelDef, Motion, Track, Vec2 } from '../../core/types';
import { createLaunch } from '../../scenery/launch';

const HALF = 10.5;
const HEIGHT = 29.7;
/** Mép trên sau khi gập tam giác xuống. */
const TOP = HEIGHT - HALF;
/** Điểm hai đỉnh gặp nhau, cách mép trên 1/3. */
const MEET = (TOP * 2) / 3;
const TIP_A = 2 * TOP - HEIGHT;

const corner = line(0, HEIGHT, 1, 1);
const down = line(0, TOP, 0, 1);
const shoulder = line(HALF / 2, (TOP + MEET) / 2, HALF, TOP - MEET);

// Nếp vai cắt đường giữa ở `b` và cắt mép giấy ở `sideY`.
const slope = -shoulder.normal[0] / shoulder.normal[1];
const b = shoulder.at[1] - slope * shoulder.at[0];
const sideY = slope * HALF + b;
// Nếp khoá đi ngang qua chỗ mép gấp cắt cạnh tam giác, để đỉnh A gập ra ngoài trọn vẹn.
const e = (MEET - sideY) / HALF;
const lock = line(0, (MEET + e * TIP_A) / (1 + e), 0, -1);
// Mép xiên về nằm sát đường giữa.
const half = Math.atan2(1, -slope) / 2;
const side = line(0, b, Math.cos(half), Math.sin(half));

const angle = (step: number): Track => [{ step, from: 0.26, to: 0.78, value: 180 }];
const press = (step: number): Track => [{ step, from: 0.76, to: 0.88, value: 1 }];

/** Mũi tên từ gần góc giấy tới gần chỗ góc đó sẽ nằm sau khi gấp. */
const toward = (f: Line, from: Vec2, dx: number, dy: number): Vec2 => {
  const [x, y] = reflect(f, ...from);
  return [x + dx, y + dy];
};

function motion(step: number, u: number): Motion {
  if (step === 0) {
    // Tờ giấy lật từ mặt màu sang mặt kẻ ô rồi hạ xuống bàn.
    const up = 1 - ease(seg(u, 0.3, 0.85));
    const y = up * 9;
    return {
      position: [0, y, 0],
      rotation: [-up * 1.1, 0, up * Math.PI * (1 + 0.12 * Math.sin(u * 6))],
      target: [0, y * 0.9, 0],
    };
  }
  if (step < 7) return { position: [0, 0, 0], rotation: [0, 0, 0], target: [0, 0, 0] };
  const y = ease(seg(u, 0, 0.3)) * 9;
  return {
    position: [0, y, 0],
    rotation: [0, 0, Math.PI * ease(seg(u, 0.02, 0.36))],
    target: [0, y * 0.95, 0],
  };
}

export const model: ModelDef = {
  sheet: { width: HALF * 2, height: HEIGHT },
  centre: {
    radius: 0.45,
    angle: [
      { step: 1, from: 0.12, to: 0.42, value: 180 },
      { step: 1, from: 0.58, to: 0.88, value: 0 },
    ],
    press: [
      { step: 1, from: 0.42, to: 0.49, value: 1 },
      { step: 1, from: 0.53, to: 0.62, value: 0 },
    ],
    mark: [
      { step: 1, from: 0.5, to: 0.55, value: 1 },
      { step: 7, from: 0, to: 0.05, value: 0 },
    ],
  },
  folds: [
    { step: 2, line: corner, angle: angle(2), press: press(2), radius: 0.4 },
    { step: 3, line: down, angle: angle(3), press: press(3), radius: 0.4 },
    { step: 4, line: shoulder, angle: angle(4), press: press(4), radius: 0.35, squash: 0.6 },
    { step: 5, line: lock, angle: angle(5), press: press(5), radius: 0.16, squash: 0.33, onlyAbove: TOP },
    {
      step: 6,
      line: side,
      angle: [...angle(6), { step: 7, from: 0.56, to: 0.86, value: 75 }],
      press: press(6),
      radius: 0.4,
    },
  ],
  body: { wingFold: 4, angle: [{ step: 7, from: 0.32, to: 0.62, value: 84 }] },
  arrows: [
    { step: 1, from: [9.6, 13], to: [-9.2, 13], height: 6.5, time: [0.02, 0.14, 0.3, 0.42] },
    { step: 2, from: [9.6, HEIGHT - 1], to: toward(corner, [HALF, HEIGHT], 1, 1.4), height: 4, mirror: true },
    { step: 3, from: [1.6, HEIGHT - 2.5], to: [1.6, TIP_A + 3], height: 5.5 },
    { step: 4, from: [HALF - 0.6, TOP - 0.4], to: toward(shoulder, [HALF, TOP], 0.7, 0.4), height: 3.6, mirror: true },
    { step: 5, from: [0, TIP_A + 0.4], to: [0, 14.6], height: 2.4 },
    { step: 6, from: [HALF - 0.6, sideY], to: toward(side, [HALF, sideY], 0.8, 0.5), height: 3.6, mirror: true },
  ],
  centreY: {
    start: HEIGHT / 2,
    track: [{ step: 3, from: 0.3, to: 0.9, value: TOP / 2 }],
  },
  ruler: {
    x: -12,
    from: 0,
    to: TOP,
    labels: ['1/3', '1/3', '1/3'],
    show: [
      { step: 4, from: 0.02, to: 0.12, value: 1 },
      { step: 4, from: 0.86, to: 0.97, value: 0 },
    ],
  },
  points: [
    {
      text: 'A',
      at: [0, HEIGHT],
      show: [
        { step: 2, from: 0.8, to: 0.95, value: 1 },
        { step: 5, from: 0.9, to: 1, value: 0 },
      ],
    },
  ],
  scenery: { step: 8, create: createLaunch },
  motion,
};
