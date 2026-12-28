import { expect, it } from 'vitest';
import { Player } from './player';

it('dừng ở cuối mỗi bước, rồi đi tiếp khi bấm phát', () => {
  const p = new Player([1, 1]);
  p.play();
  p.tick(2);
  expect(p.getState()).toMatchObject({ step: 0, playing: false, stepDone: true, finished: false });
  p.play();
  expect(p.getState()).toMatchObject({ step: 1, playing: true, progress: 1 });
  p.tick(2);
  expect(p.getState()).toMatchObject({ step: 1, playing: false, finished: true });
  p.play();
  expect(p.getState()).toMatchObject({ step: 0, playing: true });
});

it('tự chuyển bước khi bật', () => {
  const p = new Player([1, 1]);
  p.setAutoNext(true);
  p.play();
  p.tick(1);
  expect(p.getState()).toMatchObject({ step: 1, playing: true });
});

it('gấp chậm mất gấp đôi thời gian', () => {
  const p = new Player([1]);
  p.setSlow(true);
  p.play();
  p.tick(1);
  expect(p.getState().progress).toBeCloseTo(0.5);
});
