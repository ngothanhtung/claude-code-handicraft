/** Bạn nhỏ cao khoảng 44 đơn vị, có khớp vai, khuỷu và hông. Mặt hướng về +z. */
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Shapes } from './shapes';

const SKIN = '#f6c79b';
const HAIR = '#2b2230';

/** Góc tính bằng radian. Tay: 0 là buông xuôi, -π/2 là đưa ra trước, -π là giơ thẳng lên. */
export interface ChildPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  lean: number;
  right: number;
  left: number;
  /** Tay dang sang hai bên. */
  spread: number;
  rightElbow: number;
  leftElbow: number;
  /** Chân phải đưa ra sau, chân trái đưa ra trước. */
  stride: number;
  scale: number;
}

export class Child {
  private readonly root: TransformNode;
  private readonly torso: TransformNode;
  private readonly arms: { shoulder: TransformNode; elbow: TransformNode; hand: TransformNode }[];
  private readonly legs: TransformNode[];

  constructor(
    private readonly shapes: Shapes,
    parent: TransformNode,
    kind: 'boy' | 'girl',
  ) {
    const s = shapes;
    const girl = kind === 'girl';
    const shirt = girl ? '#ff5f7e' : '#ffffff';
    const bottom = girl ? '#d93a63' : '#2f5fc4';
    this.root = this.joint(parent, 0, 0, 0);
    this.torso = this.joint(this.root, 0, 14, 0);

    const body: Mesh[] = [
      s.cone(shirt, [0, 6.5, 0], girl ? 9.5 : 9, 7, 12),
      s.ball(shirt, [0, 12, 0], [8.6, 4, 6.6]),
      s.cone(SKIN, [0, 14, 0], 3, 3, 3),
      girl ? s.cone(bottom, [0, -0.5, 0], 15, 9.4, 7) : s.cone(bottom, [0, 0, 0], 9.6, 9.2, 4.5),
      ...this.head(girl),
    ];
    if (!girl) body.push(...[3.5, 6.5, 9.5].map((y) => s.ball('#2f5fc4', [0, y, 4.5 - y * 0.08], [0.8, 0.8, 0.6])));
    s.merge(body, this.torso);

    this.arms = [1, -1].map((side) => {
      const shoulder = this.joint(this.torso, side * 4.4, 11.6, 0);
      s.merge(
        [s.ball(shirt, [0, 0, 0], [3.8, 3.8, 3.8]), s.cone(shirt, [0, -1.8, 0], 4, 3.6, 3.6), s.cone(SKIN, [0, -4, 0], 2.3, 2.5, 5)],
        shoulder,
      );
      const elbow = this.joint(shoulder, 0, -6.3, 0);
      s.merge(
        [s.ball(SKIN, [0, 0, 0], [2.4, 2.4, 2.4]), s.cone(SKIN, [0, -2.8, 0], 2, 2.3, 5.6), s.ball(SKIN, [0, -6.2, 0], [2.9, 3.1, 2.9])],
        elbow,
      );
      return { shoulder, elbow, hand: this.joint(elbow, 0, -7, 0) };
    });

    this.legs = [1, -1].map((side) => {
      const hip = this.joint(this.root, side * 2.4, 14, 0);
      const parts = [
        s.cone(SKIN, [0, -6.5, 0], 2.6, 3.2, 13),
        s.ball(girl ? '#ffd43b' : '#8a4b2a', [0, -12.9, 0.9], [3.6, 2.2, 5.6]),
      ];
      if (!girl) parts.push(s.cone(bottom, [0, -3, 0], 5, 4.6, 6));
      s.merge(parts, hip);
      return hip;
    });
  }

  pose(p: ChildPose) {
    this.root.setEnabled(p.scale > 0.01);
    this.root.position.set(p.x, p.y, p.z);
    this.root.rotation.y = p.yaw;
    this.root.scaling.setAll(Math.max(0.01, p.scale));
    this.torso.rotation.x = p.lean;
    const [r, l] = this.arms;
    r.shoulder.rotation.set(p.right, 0, p.spread);
    l.shoulder.rotation.set(p.left, 0, -p.spread);
    r.elbow.rotation.x = p.rightElbow;
    l.elbow.rotation.x = p.leftElbow;
    this.legs[0].rotation.x = p.stride;
    this.legs[1].rotation.x = -p.stride;
  }

  /** Vị trí bàn tay phải trong cảnh. */
  rightHand() {
    const { hand } = this.arms[0];
    // Cập nhật từ gốc xuống vì các khớp vừa đổi góc trong cùng khung hình.
    const chain: TransformNode[] = [];
    for (let n: TransformNode | null = hand; n; n = n.parent as TransformNode | null) chain.unshift(n);
    for (const n of chain) n.computeWorldMatrix(true);
    return Vector3.TransformCoordinates(Vector3.Zero(), hand.getWorldMatrix());
  }

  private joint(parent: TransformNode, x: number, y: number, z: number) {
    const n = new TransformNode('khop', this.shapes.scene);
    n.parent = parent;
    n.position.set(x, y, z);
    return n;
  }

  private head(girl: boolean) {
    const s = this.shapes;
    const y = 21.5;
    const parts = [
      s.ball(SKIN, [0, y, 0], [15, 14.4, 14.4]),
      s.ball(HAIR, [0, y + 1.5, -1.7], [16, 15, 14.8]),
      s.ball(SKIN, [7.5, y - 0.8, 0.3], [2.2, 3.2, 2.2]),
      s.ball(SKIN, [-7.5, y - 0.8, 0.3], [2.2, 3.2, 2.2]),
      s.ball('#eeb283', [0, y - 1.3, 7.2], [1.5, 1.2, 1.2]),
      s.tube(
        '#a8323e',
        Array.from({ length: 9 }, (_, i) => {
          const a = (i / 8 - 0.5) * 1.9;
          return [Math.sin(a) * 2.5, y - 2.3 - Math.cos(a) * 1.6, 6.75 - Math.abs(Math.sin(a)) * 0.35];
        }),
        0.32,
      ),
    ];
    for (const side of [1, -1]) {
      parts.push(
        s.ball('#2a2236', [side * 2.7, y + 0.5, 6.55], [1.7, 2.3, 1]),
        s.ball('#ffffff', [side * 2.7 + 0.35, y + 1.1, 7.05], [0.6, 0.7, 0.4]),
        s.ball('#f79a8c', [side * 4.6, y - 2, 5.5], [2.4, 1.5, 1]),
      );
      if (girl)
        parts.push(
          s.ball('#ffd43b', [side * 7.8, y - 3, -2.6], [2.2, 2.2, 2.2]),
          s.ball(HAIR, [side * 8.8, y - 6.4, -2.6], [3.6, 7, 3.6], [0, 0, side * 0.25]),
        );
    }
    if (girl)
      parts.push(
        // Nón lá đội hơi ngửa ra sau để thấy mặt.
        s.cone('#f3e2b3', [0, y + 9.6, -2.6], 23, 0.4, 9, [-0.24, 0, 0]),
        s.cone('#d9bf80', [0, y + 5.3, -1.6], 23.2, 23, 0.5, [-0.24, 0, 0]),
      );
    else parts.push(s.ball(HAIR, [1.5, y + 7, 3.2], [9, 4, 6], [0.3, 0, -0.2]));
    return parts;
  }
}
