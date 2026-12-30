import { ease, lerp, line, rad, reflect, seg, trackAt } from '../../core/math';
import type { Line, ModelDef, Motion, Track, Vec2 } from '../../core/types';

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

/** Hoành độ của điểm trên nếp `f` ở độ cao y. */
const onLine = (f: Line, y: number) => f.at[0] - ((y - f.at[1]) * f.normal[1]) / f.normal[0];

/** Lật gần tới nơi, dừng lại căn mép cho khớp, rồi mới đặt xuống. */
const angle = (step: number): Track => [
  { step, from: 0.17, to: 0.43, value: 160 },
  { step, from: 0.48, to: 0.58, value: 180 },
];
/** Giấy xẹp xuống ngay trước lượt miết, để thấy nét đứt hiện dần trên mép giấy. */
const press = (step: number): Track => [{ step, from: 0.58, to: 0.67, value: 1 }];

/** Mũi tên từ gần góc giấy tới gần chỗ góc đó sẽ nằm sau khi gấp. */
const toward = (f: Line, from: Vec2, dx: number, dy: number): Vec2 => {
  const [x, y] = reflect(f, ...from);
  return [x + dx, y + dy];
};

/** Chân đường vuông góc từ `p` xuống nếp `f`. */
const foot = (f: Line, p: Vec2): Vec2 => {
  const [x, y] = reflect(f, ...p);
  return [(x + p[0]) / 2, (y + p[1]) / 2];
};
/** Mũi tên tan dần theo điểm giấy `grip` khi gấp qua nếp `f`. */
const along = (f: Line, grip: Vec2) => ({ grip, hinge: foot(f, grip) });

/** Bước 8: gấp đôi ra sau cho hai nửa áp sát, dựng lên thì thân hơi mở ra. */
const bodyAngle: Track = [
  { step: 7, from: 0.28, to: 0.39, value: 80 },
  { step: 7, from: 0.41, to: 0.45, value: 90 },
  { step: 7, from: 0.77, to: 0.88, value: 84 },
];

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
  if (step === 7) {
    // Lật mặt sau lên. Khi gấp đôi, thân nghiêng theo để nửa bên phải nằm yên trên bàn.
    // Miết xong thì dựng lên, đường dấu giữa chạm bàn.
    const turn = Math.PI * ease(seg(u, 0.1, 0.21));
    const upright = ease(seg(u, 0.62, 0.71));
    const lying = rad(trackAt(bodyAngle, 7 + u)) * (1 - upright);
    const aside = ease(seg(u, 0.29, 0.45)) * (1 - upright);
    return {
      position: [0, 0, 0],
      rotation: [0, 0, turn - lying],
      target: [2 * aside, 3 * upright, 0],
      onTable: true,
    };
  }
  // Máy bay lượn một vòng rồi trở lại.
  const a = 2 * Math.PI * ease(seg(u, 0.14, 0.86));
  const lead = ease(seg(u, 0, 0.12));
  const q = 20;
  const s = Math.sin(a / 2);
  const x = q * (1 - Math.cos(a)) - q * s * s;
  const z = q * Math.sin(a) * 0.8;
  // Nhấc từ mặt bàn lên rồi mới phóng.
  const y = 0.1 + 11 * lead + 9 * s * s - 3 * Math.sin(a) * s;
  let yaw = Math.atan2((q * Math.sin(a)) / 2, q * Math.cos(a) * 0.8);
  if (a > Math.PI && yaw < 0) yaw += 2 * Math.PI;
  return {
    position: [x, y, z],
    rotation: [
      -0.22 * lead - 0.3 * Math.sin(a) * (1 - s * 0.4),
      yaw,
      Math.PI - 0.55 * s * s * (1 - 0.2 * Math.cos(a)),
    ],
    target: [x * 0.45, lerp(3, 8.5 + (y - 9) * 0.5, lead), z * 0.45],
  };
}

export const model: ModelDef = {
  sheet: { width: HALF * 2, height: HEIGHT },
  centre: {
    radius: 0.45,
    angle: [
      { step: 1, from: 0.1, to: 0.26, value: 162 },
      { step: 1, from: 0.29, to: 0.35, value: 180 },
      { step: 1, from: 0.62, to: 0.84, value: 0 },
    ],
    press: [
      { step: 1, from: 0.35, to: 0.41, value: 1 },
      { step: 1, from: 0.57, to: 0.64, value: 0 },
    ],
    mark: [
      { step: 1, from: 0.5, to: 0.55, value: 1 },
      { step: 7, from: 0, to: 0.05, value: 0 },
    ],
  },
  folds: [
    { step: 2, line: corner, angle: angle(2), press: press(2), radius: 0.6 },
    { step: 3, line: down, angle: angle(3), press: press(3), radius: 0.6 },
    { step: 4, line: shoulder, angle: angle(4), press: press(4), radius: 0.35, squash: 0.6 },
    { step: 5, line: lock, angle: angle(5), press: press(5), radius: 0.16, squash: 0.33, onlyAbove: TOP },
    {
      step: 6,
      line: side,
      angle: [...angle(6), { step: 7, from: 0.77, to: 0.89, value: 66 }, { step: 7, from: 0.9, to: 0.95, value: 75 }],
      press: press(6),
      radius: 0.4,
    },
  ],
  body: { wingFold: 4, angle: bodyAngle },
  arrows: [
    { step: 1, from: [9.6, 13], to: [-9.2, 13], height: 6.5, time: [0.02, 0.1, 0.35, 0.38], follow: { grip: [9.6, 13], hinge: [0, 13] } },
    { step: 1, from: [-9.2, 13], to: [9.6, 13], height: 6.5, time: [0.56, 0.63, 0.84, 0.88], follow: { grip: [9.6, 13], hinge: [0, 13] } },
    { step: 2, from: [9.6, HEIGHT - 1], to: toward(corner, [HALF, HEIGHT], 1, 1.4), height: 4, mirror: true, follow: along(corner, [9.6, HEIGHT - 1]) },
    { step: 3, from: [1.6, HEIGHT - 2.5], to: [1.6, TIP_A + 3], height: 5.5, follow: along(down, [1.6, HEIGHT - 2.5]) },
    { step: 4, from: [HALF - 0.6, TOP - 0.4], to: toward(shoulder, [HALF, TOP], 0.7, 0.4), height: 3.6, mirror: true, follow: along(shoulder, [HALF - 0.6, TOP - 0.4]) },
    { step: 5, from: [0, TIP_A + 0.4], to: [0, 15.2, 1.9], height: 0.7, follow: { grip: [0, HEIGHT - 0.4], hinge: [0, 2 * TOP - lock.at[1]] } },
    { step: 6, from: [HALF - 0.6, sideY], to: toward(side, [HALF, sideY], 0.8, 0.5), height: 3.6, mirror: true, follow: along(side, [HALF - 0.6, sideY]) },
    // Bước 8: gấp đôi, rồi mở hai cánh.
    { step: 7, from: [5, 7, -0.6], to: [-4.6, 7, -0.6], height: -5, time: [0.2, 0.27, 0.44, 0.48], follow: { grip: [5, 7], hinge: [0, 7], withBody: true } },
    { step: 7, from: [1.6, 3, -1], to: [6.8, 3, -5.4], height: 1, mirror: true, time: [0.7, 0.77, 0.89, 0.94], follow: along(side, [HALF, 3]) },
  ],
  signs: [
    { step: 1, kind: 'press', time: [0.39, 0.54], at: [0, HEIGHT, 0.4], to: [0, 0, 0.4] },
    { step: 2, kind: 'press', time: [0.65, 0.86], at: [0, HEIGHT, 0.4], to: [HALF, TOP, 0.4], mirror: true },
    { step: 3, kind: 'press', time: [0.65, 0.86], at: [-HALF, TOP, 0.4], to: [HALF, TOP, 0.4] },
    { step: 4, kind: 'press', time: [0.65, 0.86], at: [onLine(shoulder, TOP), TOP, 0.45], to: [HALF, sideY, 0.4], mirror: true },
    { step: 5, kind: 'press', time: [0.65, 0.86], at: [TIP_A - lock.at[1], lock.at[1], 0.6], to: [lock.at[1] - TIP_A, lock.at[1], 0.6] },
    { step: 6, kind: 'press', time: [0.65, 0.86], at: [onLine(side, TOP), TOP, 0.5], to: [onLine(side, 0), 0, 0.4], mirror: true },
    { step: 7, kind: 'flip', time: [0.02, 0.2], grip: [onLine(side, 4), 4] },
    {
      step: 7,
      kind: 'press',
      time: [0.48, 0.59],
      at: [0, 0, 0.4],
      to: [0, TOP, 0.4],
      // Hai mép vai gấp ở bước 5 nay nằm sát đường giữa.
      over: { fold: 2, from: reflect(side, 0, 0), to: reflect(side, 0, TOP) },
    },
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
  sky: [{ step: 8, from: 0.02, to: 0.2, value: 1 }],
  motion,
};
