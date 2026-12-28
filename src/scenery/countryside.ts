/** Đồng quê Bắc Bộ: đường làng, ruộng lúa, trâu, cây rơm, nhà ngói, cau, chuối, tre. */
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { seg } from '../core/math';
import type { Vec3 } from '../core/types';
import type { Shapes } from './shapes';

/** Bật lên quá đà một chút rồi đứng yên, như sách dựng hình. */
export const popUp = (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

/** Số giả ngẫu nhiên cố định để cảnh lần nào cũng giống nhau. */
function random(seed: number) {
  let a = seed;
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
}

export class Countryside {
  private readonly items: { node: TransformNode; from: number }[] = [];
  private readonly land: TransformNode;
  private readonly rice: TransformNode;

  constructor(
    private readonly s: Shapes,
    private readonly root: TransformNode,
  ) {
    this.land = this.node(70, 1, 60);
    this.createLand();
    this.rice = this.node(0, 1, 0);
    this.createRice();

    this.add(0.2, [22, 0, 205], (n) => this.house(n));
    this.add(0.3, [-62, 0, 175], (n) => this.bamboo(n, 5));
    this.add(0.36, [210, 0, 190], (n) => this.bamboo(n, 11));
    this.add(0.34, [-28, 0, 188], (n) => this.areca(n, 50));
    this.add(0.4, [-14, 0, 200], (n) => this.areca(n, 42));
    this.add(0.44, [80, 0, 190], (n) => this.areca(n, 54));
    this.add(0.42, [100, 0, 176], (n) => this.banana(n));
    this.add(0.46, [118, 0, 186], (n) => this.banana(n));
    this.add(0.38, [148, 0, 172], (n) => this.haystack(n, 1));
    this.add(0.42, [178, 0, 180], (n) => this.haystack(n, 0.75));
    this.add(0.5, [174, 1, 54], (n) => this.buffalo(n));
    for (const [x, y, z, size] of [
      [-70, 96, 330, 1.7],
      [40, 122, 350, 2.1],
      [150, 92, 320, 1.6],
      [250, 118, 340, 2],
    ])
      this.add(0.5, [x, y, z], (n) => this.cloud(n, size));
  }

  /** `t` từ 0 tới 1: đất loang ra, lúa mọc, rồi từng vật bật lên. */
  grow(t: number) {
    const spread = 1 - (1 - seg(t, 0, 0.5)) ** 3;
    this.land.scaling.set(Math.max(0.001, spread), 1, Math.max(0.001, spread));
    this.rice.scaling.y = Math.max(0.001, popUp(seg(t, 0.4, 0.8)));
    this.rice.setEnabled(t > 0.4);
    for (const { node, from } of this.items) {
      const v = popUp(seg(t, from, from + 0.45));
      node.setEnabled(t > from);
      node.scaling.setAll(Math.max(0.001, v));
    }
  }

  private node(x: number, y: number, z: number) {
    const n = new TransformNode('canh', this.s.scene);
    n.parent = this.root;
    n.position.set(x, y, z);
    return n;
  }

  private add(from: number, at: Vec3, build: (n: TransformNode) => Mesh[]) {
    const node = this.node(...at);
    this.s.merge(build(node), node);
    this.items.push({ node, from });
  }

  private createLand() {
    const { s } = this;
    // Toạ độ ở đây tính từ tâm mặt đất (70, 60).
    const parts = [
      s.cone('#8fd45f', [0, -2.5, 0], 900, 900, 2),
      s.box('#e2b878', [0, -1.45, -60], [800, 0.5, 26]),
      s.box('#f0cd92', [0, -1.25, -60], [800, 0.5, 17]),
      s.box('#5fae45', [0, -1.4, 12], [420, 0.6, 72]),
      s.box('#e3bd45', [0, -1.4, 80], [420, 0.6, 46]),
      s.box('#6dbb4c', [0, -1.4, -142], [420, 0.6, 76]),
    ];
    for (const x of [-140, -45, 55, 150])
      parts.push(s.box('#a5dd74', [x, -0.8, 40], [4, 1.4, 128]));
    parts.push(s.box('#a5dd74', [0, -0.8, 52], [420, 1.4, 5]));
    // Dãy núi xa mờ xanh.
    for (const [x, w, h, color] of [
      [-300, 230, 90, '#8cc9c4'],
      [-170, 200, 120, '#7dbdc0'],
      [-40, 220, 84, '#93cfc6'],
      [90, 210, 112, '#82c2c1'],
      [220, 230, 88, '#8fccc5'],
      [330, 210, 124, '#7dbdc0'],
    ] as const)
      parts.push(s.ball(color, [x, -4, 330], [w, h, 60]));
    s.merge(parts, this.land);
  }

  private createRice() {
    const r = random(7);
    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];
    const colors: number[] = [];
    const field = (x0: number, x1: number, z0: number, z1: number, gap: number, ripe: boolean) => {
      for (let x = x0; x <= x1; x += gap)
        for (let z = z0; z <= z1; z += gap) {
          const cx = x + (r() - 0.5) * 1.6;
          const cz = z + (r() - 0.5) * 1.6;
          for (let k = 0; k < 5; k++) {
            const a = r() * Math.PI * 2;
            const h = 5 + r() * 3;
            const lean = 1.2 + r() * 1.6;
            const [dx, dz] = [Math.cos(a), Math.sin(a)];
            const v = positions.length / 3;
            positions.push(cx - dz * 0.5, -1, cz + dx * 0.5, cx + dz * 0.5, -1, cz - dx * 0.5);
            positions.push(cx + dx * lean, h - 1, cz + dz * lean);
            normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
            indices.push(v, v + 1, v + 2);
            const tone = 0.88 + r() * 0.2;
            const base = ripe ? [0.72, 0.6, 0.16] : [0.25, 0.58, 0.2];
            const top = ripe ? [1, 0.84, 0.32] : [0.6, 0.86, 0.34];
            for (const c of [base, base, top]) colors.push(c[0] * tone, c[1] * tone, c[2] * tone, 1);
          }
        }
    };
    // Chừa lối bờ ruộng và chỗ con trâu đứng.
    for (const [x0, x1] of [[-136, -76], [-65, 19], [31, 119], [226, 276]]) field(x0, x1, 40, 104, 6, false);
    field(131, 214, 70, 104, 6, false);
    for (const [x0, x1] of [[-136, -76], [-65, 19], [31, 119], [131, 214], [226, 276]])
      field(x0, x1, 120, 160, 6.5, true);
    field(-136, 276, -116, -48, 6.5, false);
    this.s.merge([this.s.raw(positions, normals, indices, colors)], this.rice);
  }

  private house(_: TransformNode) {
    const { s } = this;
    const parts = [
      s.box('#b98a63', [0, 1, 0], [82, 4, 36]),
      s.box('#fff0cf', [0, 13, 2], [74, 22, 26]),
      s.roof('#c9512f', [0, 23, 0], [88, 19, 42]),
      s.box('#a33d22', [0, 42, 0], [90, 2, 2.6]),
      s.box('#a33d22', [0, 23, -20.6], [88, 1.4, 1.4]),
    ];
    for (const x of [-36, -12, 12, 36]) parts.push(s.cone('#8a5a36', [x, 13, -15], 2.4, 2.4, 21));
    for (const x of [-24, 0, 24])
      parts.push(
        s.box('#7a4a2b', [x, 11.5, -11.2], [14, 17, 1]),
        s.box('#a56a3f', [x - 3.3, 11.5, -11.8], [5.8, 15, 0.6]),
        s.box('#a56a3f', [x + 3.3, 11.5, -11.8], [5.8, 15, 0.6]),
      );
    return parts;
  }

  private areca(_: TransformNode, height: number) {
    const { s } = this;
    const parts = [
      s.cone('#b7a88a', [0, height / 2, 0], 3, 2, height),
      s.cone('#7fbf4d', [0, height + 3, 0], 2.8, 1.8, 7),
    ];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const reach = 17 + (i % 3) * 2;
      const path = Array.from({ length: 8 }, (_, k): Vec3 => {
        const t = k / 7;
        return [Math.cos(a) * reach * t, height + 6 + 9 * Math.sin(t * 2.5) - 7 * t * t, Math.sin(a) * reach * t];
      });
      parts.push(s.tube(i % 2 ? '#3f9b45' : '#55b34e', path, (t) => 0.4 + 1.7 * Math.sin(Math.PI * Math.min(1, t + 0.12))));
    }
    for (let i = 0; i < 6; i++)
      parts.push(s.ball('#f0932b', [Math.cos(i) * 2.4, height - 2 - (i % 2) * 2, Math.sin(i) * 2.4], [2.2, 2.8, 2.2]));
    return parts;
  }

  private banana(_: TransformNode) {
    const { s } = this;
    const parts = [s.cone('#a9c66b', [0, 11, 0], 6, 3.6, 22)];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.4;
      const path = Array.from({ length: 9 }, (_, k): Vec3 => {
        const t = k / 8;
        return [Math.cos(a) * 19 * t, 21 + 17 * Math.sin(t * 2.3), Math.sin(a) * 19 * t];
      });
      parts.push(s.tube(i % 2 ? '#5cbf4a' : '#79d055', path, (t) => 0.5 + 3 * Math.sin(Math.PI * t) ** 0.7));
    }
    return parts;
  }

  private bamboo(_: TransformNode, seed: number) {
    const { s } = this;
    const r = random(seed);
    const parts: Mesh[] = [];
    for (let i = 0; i < 13; i++) {
      const x = (r() - 0.5) * 30;
      const z = (r() - 0.5) * 14;
      const h = 55 + r() * 28;
      const bend = x * 0.9 + (r() - 0.5) * 12;
      const at = (t: number): Vec3 => [x + bend * t * t, h * t, z];
      parts.push(s.tube(i % 2 ? '#7fae3f' : '#9cc653', Array.from({ length: 7 }, (_, k) => at(k / 6)), (t) => 1.1 - 0.7 * t));
      for (const t of [0.55, 0.72, 0.88, 1]) {
        const [lx, ly, lz] = at(t);
        const size = 11 + r() * 7;
        parts.push(s.ball(r() > 0.5 ? '#4fa644' : '#69bd4d', [lx + (r() - 0.5) * 8, ly, lz], [size, size * 0.55, size * 0.7], [0, 0, (r() - 0.5) * 0.9]));
      }
    }
    return parts;
  }

  private haystack(_: TransformNode, k: number) {
    const { s } = this;
    return [
      s.cone('#e6b93f', [0, 12 * k, 0], 27 * k, 31 * k, 24 * k),
      s.ball('#f2ca55', [0, 24 * k, 0], [32 * k, 30 * k, 32 * k]),
      s.cone('#8a5a36', [0, 41 * k, 0], 1.8, 1.4, 14 * k),
    ];
  }

  private buffalo(_: TransformNode) {
    const { s } = this;
    const skin = '#6b6470';
    const parts = [
      s.ball(skin, [0, 15, 0], [32, 18, 16]),
      s.ball(skin, [-10, 17, 0], [16, 17, 15]),
      s.ball(skin, [-18, 18, -1], [12, 9, 9], [0, 0, 0.5]),
      s.ball(skin, [-24, 17, -3], [13, 9, 9], [0, 0, 0.5]),
      s.ball('#a59ba6', [-29, 13.6, -3.4], [5.6, 5.4, 7]),
      s.ball('#1f1a24', [-25.4, 18.6, -7.2], [1.5, 1.7, 1]),
      s.tube(skin, [[15.5, 18, 0], [18.5, 14, 0], [18, 7, -1]], 0.6),
      s.ball('#3a343f', [18, 6, -1], [2, 4, 2]),
      // Cò trắng đậu trên lưng.
      s.ball('#ffffff', [4, 27, 0], [7, 4.4, 4], [0, 0, -0.3]),
      s.tube('#ffffff', [[1.6, 28, 0], [0, 31, 0], [0.8, 33.4, 0], [-0.6, 34.6, 0]], 0.7),
      s.cone('#f0932b', [-2.6, 34.3, 0], 0.9, 0.1, 3.4, [0, 0, 1.6]),
      s.cone('#4a4038', [4, 24.5, 0], 0.5, 0.5, 3),
    ];
    for (const [x, z] of [[-10, -4.5], [-8, 4.5], [10, -4.5], [12, 4.5]])
      parts.push(s.cone(skin, [x, 5, z], 3.8, 5, 12), s.cone('#3a343f', [x, 0, z], 4.2, 4, 2.4));
    for (const side of [1, -1])
      parts.push(
        s.tube(
          '#3a343f',
          Array.from({ length: 9 }, (_, i): Vec3 => {
            const a = (i / 8) * 2.1;
            return [-21 + 9 * (1 - Math.cos(a)), 21 + 5 * Math.sin(a * 0.7), -2.5 + side * (2 + 8 * Math.sin(a))];
          }),
          (t) => 1.3 - 1.05 * t,
        ),
        s.ball(skin, [-19, 19.5, -2 + side * 7], [3, 2.4, 6]),
      );
    return parts;
  }

  private cloud(_: TransformNode, k: number) {
    return ([[0, 0, 22], [17, -3, 16], [-17, -3, 15], [7, 6, 16]] as const).map(([x, y, d]) =>
      this.s.ball('#ffffff', [x * k, y * k, 0], [d * k * 1.25, d * k * 0.8, d * k * 0.6]),
    );
  }
}
