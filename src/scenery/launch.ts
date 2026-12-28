/** Cảnh phóng máy bay: hai bạn nhỏ đứng trên đường làng, phóng qua ruộng rồi chạy theo. */
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import { ease, lerp, rad, seg } from '../core/math';
import type { Motion, Scenery, Vec3 } from '../core/types';
import { Child, type ChildPose } from './child';
import { Countryside, popUp } from './countryside';
import { Shapes } from './shapes';

/** Các mốc trong bước, từ 0 tới 1. */
const T = { grown: 0.17, wind: 0.2, back: 0.29, release: 0.33, follow: 0.36, run: 0.42, arrive: 0.86, land: 0.84 };
const PLANE = 0.55;
const LANDING = new Vector3(152, 2.6, -1);
const GRIP = 2.2;

export function createLaunch(scene: Scene): Scenery {
  const root = new TransformNode('canhPhong', scene);
  const shapes = new Shapes(scene);
  const land = new Countryside(shapes, root);
  const boy = new Child(shapes, root, 'boy');
  const girl = new Child(shapes, root, 'girl');
  const shadows = [9, 9, 7].map((size) => {
    const n = new TransformNode('bong', scene);
    n.parent = root;
    shapes.merge([shapes.cone('#b98f55', [0, 0, 0], size * 1.5, size * 1.5, 0.08)], n);
    return n;
  });

  const hand = (u: number) => {
    boy.pose(boyAt(u));
    const h = boy.rightHand();
    h.y += GRIP;
    return h;
  };
  const start = hand(T.release);

  const flight = (t: number) => {
    // Nhanh lúc rời tay, chậm dần khi hạ cánh.
    const f = 1 - (1 - t) ** 1.25;
    return new Vector3(
      lerp(start.x, LANDING.x, f),
      lerp(start.y, LANDING.y, f * f * (3 - 2 * f)) + 36 * Math.sin(Math.PI * f ** 0.8) * (1 - f * 0.45),
      lerp(start.z, LANDING.z, f) + 20 * Math.sin(Math.PI * f) ** 2,
    );
  };

  const plane = (u: number): { at: Vector3; turn: Vec3 } => {
    if (u < T.release) {
      const pick = ease(seg(u, 0.05, T.grown));
      const at = Vector3.Lerp(new Vector3(0, 9, 0), hand(u), pick);
      return { at, turn: [-0.22 * pick, (Math.PI / 2) * pick, Math.PI] };
    }
    const t = seg(u, T.release, T.land);
    const at = flight(t);
    const a = flight(Math.max(0, t - 0.01));
    const d = flight(Math.min(1, t + 0.01)).subtract(a);
    const yaw = Math.atan2(d.x, d.z);
    const climb = Math.atan2(d.y, Math.hypot(d.x, d.z));
    // Vừa rời tay thì giữ góc cầm, sắp chạm đất thì ngóc mũi lên cho nằm phẳng.
    const free = seg(t, 0, 0.08) * (1 - ease(seg(t, 0.86, 1)));
    const bank = 0.28 * Math.sin(2 * Math.PI * t) * free;
    return { at, turn: [lerp(t < 0.5 ? -0.22 : 0, -climb, free), lerp(Math.PI / 2, yaw, free), Math.PI + bank] };
  };

  return {
    setEnabled: (on) => root.setEnabled(on),
    pose(u): Motion {
      land.grow(seg(u, 0, T.grown + 0.04));
      const { at, turn } = plane(u);
      const b = boyAt(u);
      const g = girlAt(u);
      boy.pose(b);
      girl.pose(g);
      [b, g].forEach((p, i) => {
        shadows[i].position.set(p.x, 0.1, p.z);
        shadows[i].scaling.setAll(Math.max(0.001, p.scale * (1 - p.y * 0.03)));
      });
      shadows[2].position.set(at.x, 0.12, at.z);
      shadows[2].setEnabled(u > T.release && Math.abs(at.z) < 8);

      // Máy quay bắt đầu ở hai bạn, theo máy bay, rồi dừng ở chỗ hạ cánh.
      const middle = (b.x + g.x) / 2;
      const chase = ease(seg(u, T.release, 0.5));
      const settle = ease(seg(u, 0.7, 0.92));
      const x = lerp(lerp(middle + 12, lerp(middle, at.x, 0.48), chase), 120, settle);
      const y = lerp(lerp(24, 24 + at.y * 0.24, chase), 25, settle);
      const open = ease(seg(u, 0, 0.12));
      return {
        position: [at.x, at.y, at.z],
        rotation: turn,
        scale: lerp(1, PLANE, ease(seg(u, 0.03, T.grown))),
        target: [x * open, lerp(8.55, y, open), 0],
        zoom: 1 + lerp(0.3 * chase, 0.12, settle),
      };
    },
  };
}

const HOLD = -1.25;
const WOUND = -3.5;

function boyAt(u: number): ChildPose {
  const wind = ease(seg(u, T.wind, T.back));
  const swing = seg(u, T.back, T.follow) ** 1.4;
  const p = runner(u, 0, -8, 0, 116);
  const throwing = 1 - seg(u, T.follow, T.run);
  p.scale = popUp(seg(u, 0.05, 0.13));
  if (u < T.run) {
    p.right = lerp(lerp(HOLD, WOUND, wind), -0.9, swing) * throwing;
    p.rightElbow = lerp(lerp(-0.7, -0.9, wind), -0.1, swing);
    p.left = lerp(-0.2, -1.3, wind) * (1 - swing);
    p.lean = lerp(-0.2 * wind, 0.3, swing) * throwing;
    p.stride = lerp(0, 0.38, wind) * throwing;
  }
  return p;
}

function girlAt(u: number): ChildPose {
  const p = runner(u, 0.03, -42, 7, 88);
  p.scale = popUp(seg(u, 0.08, 0.16));
  if (u < T.run + 0.03) {
    // Hồi hộp chờ, rồi vẫy tay khi máy bay rời tay bạn.
    const cheer = ease(seg(u, T.back, T.release + 0.02)) * (1 - seg(u, T.run, T.run + 0.03));
    p.right = lerp(-0.7, -2.7, cheer);
    p.left = lerp(-0.7, -2.7, cheer);
    p.rightElbow = p.leftElbow = lerp(-1.7, -0.3, cheer);
    p.spread = 0.35 * cheer + 0.12 * Math.sin(u * 160) * cheer;
    p.y = 4 * Math.abs(Math.sin(seg(u, T.back, T.run) * Math.PI * 2)) * cheer;
  }
  return p;
}

/** Đứng, chạy theo máy bay, rồi nhảy lên vui mừng. */
function runner(u: number, delay: number, from: number, z: number, to: number): ChildPose {
  const run = seg(u, T.run + delay, T.arrive + delay);
  const path = run < 0.5 ? 2 * run * run * 0.5 + run * 0.5 : 1 - (2 * (1 - run) ** 2 * 0.5 + (1 - run) * 0.5);
  const moving = seg(run, 0, 0.06) * (1 - seg(run, 0.94, 1));
  const phase = ((to - from) * path) / 5.2;
  const joy = ease(seg(u, T.arrive + delay, T.arrive + delay + 0.04));
  const swing = 0.85 * Math.sin(phase) * moving;
  return {
    x: lerp(from, to, path),
    y: 1.6 * Math.abs(Math.cos(phase)) * moving + 8 * Math.abs(Math.sin(seg(u, T.arrive + delay, 0.99) * Math.PI * 2)) * joy,
    z,
    yaw: rad(lerp(lerp(128, 108, moving), 150, joy)),
    lean: 0.16 * moving,
    right: lerp(-swing, -2.8, joy),
    left: lerp(swing, -2.8, joy),
    spread: lerp(0.12, 0.45, joy),
    rightElbow: lerp(lerp(-0.2, -1.3, moving), -0.15, joy),
    leftElbow: lerp(lerp(-0.2, -1.3, moving), -0.15, joy),
    stride: swing,
    scale: 1,
  };
}
