import { describe, expect, it } from 'vitest';
import { lessons } from '../lessons';
import { line, reflect, trackAt } from './math';
import { Paper } from './paper';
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
      const { material: m, indices: ix } = new Paper(model);
      let area = 0;
      for (let i = 0; i < ix.length; i += 3) {
        const [a, b, c] = [ix[i] * 2, ix[i + 1] * 2, ix[i + 2] * 2];
        area += Math.abs((m[b] - m[a]) * (m[c + 1] - m[a + 1]) - (m[c] - m[a]) * (m[b + 1] - m[a + 1])) / 2;
      }
      expect(area).toBeCloseTo(model.sheet.width * model.sheet.height, 3);
    }
  });
});

describe.each(lessons)('Bài $title', (lesson) => {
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
