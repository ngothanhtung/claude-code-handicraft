/**
 * Lộn thuyền phẳng đáy. Tờ giấy đã gấp thành hai chồng hình thang dính nhau ở nếp giữa `top`.
 * Mỗi chồng có nửa đáy (sát nếp giữa), thành thuyền (mép giấy tự do) và phần gấp `ledge` kẹp ngoài thành.
 * Kéo hai thành ra xa nhau, rồi lộn thành qua phía bên kia của đáy: phần gấp chạy vào lòng thuyền.
 * Hai đầu là hai hình nón nhọn dần về mũi, nên giấy gần như không bị kéo giãn.
 */
import { lerp, rad } from './math';
import type { EvertDef, Vec3 } from './types';

/** `spread`: góc của đáy, -90 là còn gấp đôi, 0 là phẳng. `wall`: góc của thành, từ 90 tới khoảng -85. */
export interface EvertState {
  spread: number;
  wall: number;
}

const unit = (degrees: number) => [Math.cos(rad(degrees)), Math.sin(rad(degrees))] as const;

/**
 * @param x hoành độ trên chồng giấy
 * @param t khoảng cách tới nếp giữa, trước khi gấp phần `ledge`
 * @param side 1 là chồng trước, -1 là chồng sau
 * @param flap thuộc lớp thành thuyền (kể cả các góc đã gấp), không phải lớp đáy
 * @param depth khoảng nhô ra khỏi lớp đáy
 * @param lift nhô thêm khỏi mặt giấy, dùng cho nét đứt
 * @param thick bề dày cả chồng
 */
export function evert(
  { top, half, bottom, wallHeight: h }: EvertDef,
  { spread, wall }: EvertState,
  x: number,
  t: number,
  side: number,
  flap: boolean,
  depth: number,
  lift: number,
  thick: number,
  out: Vec3,
) {
  const a = unit(spread);
  const b = unit(wall);
  const chine = [h * a[0], h * a[1]];
  const rim = [chine[0] + h * b[0], chine[1] + h * b[1]];
  const length = half - bottom;
  const reach = Math.sqrt(Math.max(0, length * length - Math.max(rim[0] * rim[0], rim[1] * rim[1])));
  const end = Math.max(0, Math.abs(x) - bottom) / length;
  let v: number;
  let w: number;
  let n: readonly [number, number] = [b[1], -b[0]];
  let off = depth;
  if (t > h) {
    // Phần gấp luôn nằm phía ngoài các góc giấy, hơi tách khỏi thành.
    const g = unit(wall - 5);
    // Lộn vào trong rồi thì tụt xuống một chút, để mép thuyền ló ra.
    const reachUp = (t - h) * lerp(1, 0.86, Math.min(1, (90 - wall) / 120));
    v = chine[0] + reachUp * g[0];
    w = chine[1] + reachUp * g[1];
    n = [g[1], -g[0]];
    off = lerp(depth, 2 * thick - depth, Math.min(1, (t - h) / 0.1));
  } else {
    const k = t / h;
    const from = flap ? rim : [0, 0];
    v = k * chine[0] + (1 - end - k) * from[0];
    w = k * chine[1] + (1 - end - k) * from[1] + end * rim[1];
    if (!flap) n = [-a[1], a[0]];
  }
  off = off * (1 - 0.8 * Math.min(1, end)) + lift;
  out[0] = Math.sign(x) * (Math.min(Math.abs(x), bottom) + end * reach);
  out[1] = top + w + off * n[1];
  out[2] = side * (v + off * n[0]);
}
