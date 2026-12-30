/** Tìm ký hiệu miết ứng với một nếp gấp, để biết nét đứt hiện dần từ đầu nào và vào lúc nào. */
import { signedDistance } from './math';
import type { Line, SignDef, Vec2, Vec3 } from './types';

/** Lượt miết trên nếp `line`; `from`, `to` là toạ độ dọc theo nếp, cùng hệ với `CreaseSegment`. */
export interface PressStroke {
  step: number;
  /** Bước cuối cùng còn hiện nét đứt. */
  until: number;
  time: [number, number];
  from: number;
  to: number;
  /** Miết một mạch từ nửa trái sang nửa phải; bên trái thì toạ độ dọc nếp đổi dấu. */
  through: boolean;
}

/** Toạ độ dọc theo nếp, cùng hệ với `CreaseSegment`. */
export const alongLine = ({ normal: [nx, ny] }: Line, p: Vec2 | Vec3) => p[1] * nx - p[0] * ny;

/** Chọn lượt miết nằm trên nếp và gần thời điểm `start` (bước + phần của bước) nhất. */
export function findPress(signs: SignDef[], line: Line, start: number): PressStroke | undefined {
  const [nx] = line.normal;
  let best: PressStroke | undefined;
  let gap = 1;
  for (const { kind, step, time, at, to, mirror, keepUntil } of signs) {
    if (kind !== 'press' || !at || !to) continue;
    if (Math.max(Math.abs(signedDistance(line, at[0], at[1])), Math.abs(signedDistance(line, to[0], to[1]))) > 0.05) continue;
    const away = Math.abs(step + time[0] - start);
    if (Math.floor(start) !== step || away >= gap) continue;
    gap = away;
    best = { step, until: keepUntil ?? step, time, from: alongLine(line, at), to: alongLine(line, to), through: !mirror && Math.abs(nx) < 1e-6 };
  }
  return best;
}
