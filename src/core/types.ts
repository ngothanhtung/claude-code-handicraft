/** Kiểu dữ liệu của một bài gấp. Mọi độ dài tính bằng cm, mọi góc tính bằng độ. */
import type { Scene } from '@babylonjs/core/scene';

export type Vec2 = [x: number, y: number];
export type Vec3 = [x: number, y: number, z: number];

/** Nếp gấp là đường thẳng qua `at`; phía mà `normal` chỉ tới là phía được gấp lên. */
export interface Line {
  at: Vec2;
  normal: Vec2;
}

/**
 * Một mốc chuyển động: trong bước `step` (đếm từ 0), từ thời điểm `from` đến `to`
 * (0 là đầu bước, 1 là cuối bước), giá trị đổi dần tới `value`.
 */
export interface Key {
  step: number;
  from: number;
  to: number;
  value: number;
}
export type Track = Key[];

export interface FoldDef {
  /** Bước thực hiện nếp gấp, dùng để hiện nét đứt đúng lúc. */
  step: number;
  line: Line;
  /** Góc gấp theo thời gian, 180 là gập sát. */
  angle: Track;
  /** Độ miết theo thời gian, 0 là còn phồng, 1 là đã miết phẳng. */
  press: Track;
  /** Bán kính cong của nếp khi chưa miết. */
  radius: number;
  /** Ép mỏng chồng giấy sau khi miết, 1 là giữ nguyên. */
  squash?: number;
  /** Chỉ gấp phần giấy có y trên tờ giấy gốc từ mức này trở lên. */
  onlyAbove?: number;
}

export interface ArrowDef {
  step: number;
  from: Vec2;
  to: Vec2;
  /** Độ cao vòng cung của mũi tên. */
  height: number;
  /** Vẽ thêm một mũi tên đối xứng qua đường giữa. */
  mirror?: boolean;
  /** [bắt đầu hiện, vẽ xong, bắt đầu mờ, biến mất] trong bước. */
  time?: [number, number, number, number];
}

export interface Motion {
  position: Vec3;
  rotation: Vec3;
  /** Điểm máy quay nhìn vào. */
  target: Vec3;
  /** Cỡ của mô hình, mặc định 1. */
  scale?: number;
  /** Lùi máy quay ra xa hơn góc nhìn mẫu, mặc định 1. */
  zoom?: number;
}

/** Cảnh dựng quanh mô hình trong một bước, ví dụ chỗ phóng máy bay. */
export interface Scenery {
  setEnabled(on: boolean): void;
  /** Đặt cảnh ở thời điểm `u` của bước (0 tới 1) và cho biết mô hình đang ở đâu. */
  pose(u: number): Motion;
}

/** Mô hình đối xứng qua đường dấu giữa x = 0. Mép dưới tờ giấy nằm ở y = 0. */
export interface ModelDef {
  sheet: { width: number; height: number };
  /** Gấp đôi theo đường giữa rồi mở ra để lấy dấu. */
  centre?: { angle: Track; press: Track; radius: number; mark: Track };
  /** Các nếp gấp theo đúng thứ tự thực hiện. */
  folds: FoldDef[];
  /** Bẻ thân theo đường giữa; `wingFold` là vị trí của nếp tạo cánh trong `folds`. */
  body?: { angle: Track; wingFold: number };
  arrows: ArrowDef[];
  /** Tâm hình theo chiều dọc, đổi dần khi tờ giấy ngắn lại. */
  centreY: { start: number; track: Track };
  ruler?: { x: number; from: number; to: number; labels: string[]; show: Track };
  points?: { text: string; at: Vec2; show: Track }[];
  /** Chuyển động của cả tờ giấy. */
  motion: (step: number, u: number) => Motion;
  /** Bước có cảnh riêng: cảnh quyết định chuyển động thay cho `motion`. */
  scenery?: { step: number; create: (scene: Scene) => Scenery };
}

export interface StepDef {
  figure: string;
  title: string;
  text: string;
  tip: string;
  seconds: number;
  /** Góc nhìn mẫu. `fit` lớn hơn 1 để lùi máy quay ra xa hơn. */
  view: { alpha: number; beta: number; radius: number; fit?: number };
  /** Thời điểm trong bước dùng làm ảnh nhỏ. */
  thumbAt?: number;
}

export interface Lesson {
  id: string;
  title: string;
  grade: number;
  summary: string;
  source: string;
  cover: string;
  materials: string[];
  steps: StepDef[];
  model: ModelDef;
}
