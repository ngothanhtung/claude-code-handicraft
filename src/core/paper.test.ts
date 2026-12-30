import { describe, expect, it } from 'vitest';
import { lessons } from '../lessons';
import { measure } from '../lessons/mu-ca-lo/model';
import { measure as boat } from '../lessons/thuyen-phang-day/model';
import { line, reflect, trackAt } from './math';
import { createPaper } from './create-paper';
import { Paper } from './paper';
import { findPress } from './press';
import type { ModelDef, Vec3 } from './types';

const still = () => ({ position: [0, 0, 0] as Vec3, rotation: [0, 0, 0] as Vec3, target: [0, 0, 0] as Vec3 });

/** Bài nhỏ nhất có thể: gập nửa trên tờ giấy vuông xuống. */
const square: ModelDef = {
  sheet: { width: 10, height: 10 },
  folds: [
    {
      step: 0,
      line: line(0, 5, 0, 1),
      angle: [{ step: 0, from: 0.2, to: 0.7, value: 180 }],
      press: [{ step: 0, from: 0.7, to: 0.9, value: 1 }],
      radius: 0.4,
    },
  ],
  arrows: [],
  centreY: { start: 5, track: [] },
  motion: still,
};

describe('Paper', () => {
  it('giữ tờ giấy phẳng khi chưa gấp', () => {
    const paper = new Paper(square);
    expect(paper.deform(-3, 8, paper.stateAt(0), [0, 0, 0])).toEqual([-3, 8, 0]);
  });

  it('gập mép trên trùng mép dưới', () => {
    const paper = new Paper(square);
    const [x, y, z] = paper.deform(4, 10, paper.stateAt(1), [0, 0, 0]);
    expect(x).toBeCloseTo(4);
    expect(y).toBeCloseTo(0, 1);
    expect(z).toBeLessThan(0.1);
  });

  it('chia lưới đủ diện tích tờ giấy', () => {
    for (const model of [square, ...lessons.map((l) => l.model)]) {
      const { material: m, indices: ix } = createPaper(model);
      let area = 0;
      for (let i = 0; i < ix.length; i += 3) {
        const [a, b, c] = [ix[i] * 2, ix[i + 1] * 2, ix[i + 2] * 2];
        area += Math.abs((m[b] - m[a]) * (m[c + 1] - m[a + 1]) - (m[c] - m[a]) * (m[b + 1] - m[a + 1])) / 2;
      }
      // Đường sẽ xé có chừa một khe 0,001 cm.
      const seam = model.layers?.trim ? model.sheet.width * 0.001 : 0;
      expect(area + seam).toBeCloseTo(model.sheet.width * model.sheet.height, 3);
    }
  });
});

describe.each(lessons.filter((l) => !l.model.layers))('Bài $title', (lesson) => {
  const paper = new Paper(lesson.model);
  const { width, height } = lesson.model.sheet;

  it('luôn đối xứng và không có toạ độ hỏng', () => {
    for (let p = 0; p < lesson.steps.length; p += 0.17) {
      const s = paper.stateAt(p);
      if (s.centre.angle > 0) continue;
      for (const [x, y] of [[width / 2, height], [width / 2, 0], [3, height - 2]]) {
        const r = [...paper.deform(x, y, s, [0, 0, 0])];
        const l = paper.deform(-x, y, s, [0, 0, 0]);
        expect(r.every(Number.isFinite)).toBe(true);
        expect(l[0]).toBeCloseTo(-r[0]);
        expect(l[1]).toBeCloseTo(r[1]);
      }
    }
  });

  it('mọi mốc nằm trong các bước của bài', () => {
    for (const f of lesson.model.folds) {
      expect(f.step).toBeLessThan(lesson.steps.length);
      expect(trackAt(f.angle, lesson.steps.length)).toBeGreaterThan(0);
    }
  });
});

describe.each(lessons)('Đường miết của bài $title', ({ model }) => {
  it('nếp nào được miết cũng để lại nét đứt', () => {
    const { centre, folds, layers, signs = [] } = model;
    const creases = [
      ...(centre ? [{ line: line(0, 0, 1, 0), press: centre.press }] : []),
      ...folds,
      ...(layers?.folds ?? []),
    ];
    for (const { line: f, press } of creases) {
      if (!press?.length) continue;
      const stroke = findPress(signs, f, press[0].step + press[0].from);
      expect(stroke).toBeDefined();
      expect(Math.abs(stroke!.time[0] - press[0].from)).toBeLessThan(0.1);
    }
  });
});

describe('Máy bay phản lực', () => {
  const { model } = lessons.find((l) => l.id === 'may-bay-phan-luc')!;
  const paper = new Paper(model);

  it('bước 3: góc giấy nằm sát đường dấu giữa', () => {
    const [x, y] = paper.deform(10.5, 29.7, paper.stateAt(2.99), [0, 0, 0]);
    expect(Math.abs(x)).toBeLessThan(0.1);
    expect(y).toBeCloseTo(19.2, 1);
  });

  it('bước 4: đỉnh A nằm trên đường dấu giữa, ở phía dưới', () => {
    const [x, y] = paper.deform(0, 29.7, paper.stateAt(3.99), [0, 0, 0]);
    expect(x).toBeCloseTo(0, 1);
    expect(y).toBeCloseTo(reflect(model.folds[1].line, 0, 29.7)[1], 1);
  });
});

describe('Mũ ca lô', () => {
  const { model, steps } = lessons.find((l) => l.id === 'mu-ca-lo')!;
  const paper = createPaper(model);
  const { SIDE, LONG, H, RIM, TOP, SLANT_END, source } = measure;
  /** Vị trí ở cuối bước `step` (đếm từ 1) của điểm (x, y) trên hình vuông xoay chéo. */
  const after = (step: number, x: number, y: number) =>
    paper.deform(...source(x, y), paper.stateAt(step - 0.001), [0, 0, 0]);

  it('phần 1: cạnh ngắn trùng cạnh dài, xé phần thừa còn hình vuông phẳng', () => {
    const w = SIDE / 2;
    const at = (p: number, x: number, y: number) => [...paper.deform(x, y, paper.stateAt(p), [0, 0, 0])];
    const apart = (p: number, a: number[], b: number[]) => {
      const [q, r] = [at(p, a[0], a[1]), at(p, b[0], b[1])];
      return Math.hypot(q[0] - r[0], q[1] - r[1]);
    };
    expect(apart(1.999, [-w, 0], [w, SIDE])).toBeLessThan(0.15);
    // Phần thừa gấp xuống nằm trên lớp giấy đã gấp chéo.
    expect(apart(2.999, [w, LONG], [w, 2 * SIDE - LONG])).toBeLessThan(0.3);
    expect(at(2.999, w - 1, LONG - 1)[2]).toBeGreaterThan(at(2.999, -w + 1, 1)[2]);
    for (const [x, y] of [[-w, 0], [w, 0], [w, SIDE], [-w, SIDE]]) {
      const [a, b] = [at(0, x, y), at(3.999, x, y)];
      a.forEach((v, i) => expect(b[i]).toBeCloseTo(v, 3));
    }
    // Mảnh giấy xé ra nằm hẳn bên ngoài hình vuông.
    expect(apart(3.999, [w, SIDE + 0.01], [w, 0])).toBeCloseTo(1.61, 1);
  });

  it('bước 5: hai góc giấy trùng nhau', () => {
    const [x, y] = after(5, 0, 2 * H);
    expect(x).toBeCloseTo(0, 1);
    expect(y).toBeCloseTo(0, 0);
  });

  it('bước 7 và 8: góc bên chạm đường dấu giữa, mép giấy nằm ngang', () => {
    for (const [step, side] of [[7, 1], [8, -1]]) {
      const corner = after(step, side * H, H);
      const edge = after(step, side * (RIM + 0.5), RIM + 0.5);
      expect(Math.abs(corner[0])).toBeLessThan(0.15);
      expect(Math.abs(corner[1] - RIM)).toBeLessThan(0.15);
      expect(Math.abs(edge[1] - RIM)).toBeLessThan(0.15);
    }
  });

  it('bước 9: chỉ một lớp giấy được gấp lên', () => {
    expect(Math.abs(after(9, 0, 0)[1] - 2 * RIM)).toBeLessThan(0.3);
    expect(Math.abs(after(9, 0, 2 * H)[1])).toBeLessThan(0.3);
  });

  it('bước 11: không còn phần giấy nào thò ra ngoài mũ', () => {
    const s = paper.stateAt(10.999);
    for (let i = 0; i < paper.material.length; i += 2) {
      const [x, y] = paper.deform(paper.material[i], paper.material[i + 1], s, [0, 0, 0]);
      expect(y).toBeGreaterThan(RIM - 0.3);
      expect(y).toBeLessThan(H + 0.3);
      expect(Math.abs(x)).toBeLessThan(RIM + 0.3);
    }
    expect(SLANT_END[1]).toBeLessThan(H);
    expect(TOP).toBeLessThan(RIM);
  });

  it('không có toạ độ hỏng và giấy không bị giật giữa hai khung hình', () => {
    const probes = [[0, 0], [0, 2 * H], [H, H], [-H, H], [0, H]].map(([x, y]) => source(x, y));
    for (const [x, y] of probes) {
      let last = [...paper.deform(x, y, paper.stateAt(0), [0, 0, 0])];
      for (let p = 0.002; p < steps.length; p += 0.002) {
        const now = [...paper.deform(x, y, paper.stateAt(p), [0, 0, 0])];
        expect(now.every(Number.isFinite)).toBe(true);
        expect(Math.hypot(...now.map((v, i) => v - last[i]))).toBeLessThan(1.6);
        last = now;
      }
    }
  });
});

describe('Thuyền phẳng đáy', () => {
  const { model, steps } = lessons.find((l) => l.id === 'thuyen-phang-day')!;
  const paper = createPaper(model);
  const { HALF, TOP, BAND, LOW, MID, BOTTOM, HEIGHT } = boat;
  const at = (p: number, x: number, y: number) => [...paper.deform(x, y, paper.stateAt(p), [0, 0, 0])];
  const distance = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]));

  it('bước 4: các nếp cách đều, bốn mép giấy trùng mép trên', () => {
    for (const y of [0, TOP, HEIGHT]) expect(at(3.999, 0, y)[1]).toBeCloseTo(TOP, 0);
    for (const y of [LOW, HEIGHT - LOW]) expect(at(3.999, 0, y)[1]).toBeCloseTo(LOW, 1);
  });

  it('bước 7: hai mặt thành hình thang, không còn góc nào thò ra', () => {
    for (let i = 0; i < paper.material.length; i += 2) {
      const [x, y] = at(6.999, paper.material[i], paper.material[i + 1]);
      expect(Math.abs(x)).toBeLessThan(HALF - (TOP - y) * (Math.SQRT2 + 1) + 0.4);
    }
  });

  it('lộn xong: đáy phẳng, thành đứng, mũi cao ngang mép thuyền', () => {
    const end = steps.length - 0.001;
    const rim = at(end, 0, 0);
    // Thuyền đang úp trong hệ trục của giấy: đáy ở TOP, mép thuyền ở dưới.
    for (const y of [TOP, MID, HEIGHT - MID]) expect(at(end, 0, y)[1]).toBeCloseTo(TOP, 1);
    expect(rim[1]).toBeCloseTo(TOP - BAND / 2, 1);
    expect(at(end, 0, HEIGHT)[2]).toBeCloseTo(-rim[2], 1);
    expect(at(end, HALF, TOP)[1]).toBeCloseTo(rim[1], 1);
  });

  it('lộn xong giấy không bị kéo giãn', () => {
    const end = steps.length - 0.001;
    for (const y of [0, TOP, HEIGHT]) {
      const length = distance(at(end, BOTTOM, y), at(end, HALF, y));
      expect(Math.abs(length / (HALF - BOTTOM) - 1)).toBeLessThan(0.05);
    }
  });

  it('không có toạ độ hỏng và giấy không bị giật giữa hai khung hình', () => {
    for (const [x, y] of [[0, 0], [HALF, 0], [HALF, TOP], [0, TOP], [-HALF, HEIGHT], [BOTTOM, HEIGHT], [0, LOW]]) {
      let last = at(0, x, y);
      for (let p = 0.002; p < steps.length; p += 0.002) {
        const now = at(p, x, y);
        expect(now.every(Number.isFinite)).toBe(true);
        expect(distance(now, last)).toBeLessThan(1.6);
        last = now;
      }
    }
  });
});
