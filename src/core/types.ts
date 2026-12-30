/** Kiểu dữ liệu của một bài gấp. Mọi độ dài tính bằng cm, mọi góc tính bằng độ. */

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
  /** Toạ độ trên hình đang gấp, số thứ ba là độ cao khỏi mặt giấy (mặc định 0,5). */
  from: Vec2 | Vec3;
  to: Vec2 | Vec3;
  /** Độ cao vòng cung của mũi tên. */
  height: number;
  /** Vẽ thêm một mũi tên đối xứng qua đường giữa. */
  mirror?: boolean;
  /** [bắt đầu hiện, vẽ xong, bắt đầu mờ, biến mất] trong bước. */
  time?: [number, number, number, number];
  /** Giấy gấp tới đâu, phần mũi tên phía sau biến mất tới đó. */
  follow?: {
    /** Điểm trên tờ giấy gốc, đi dọc theo mũi tên. */
    grip: Vec2;
    /** Điểm trên tờ giấy gốc, nằm ở nếp gấp mà `grip` quay quanh. */
    hinge: Vec2;
    /** Mũi tên nằm yên so với nửa thân bên trái khi gấp đôi thân. */
    withBody?: boolean;
  };
}

/** Miết nếp, lật mặt giấy. Cầm và gấp về đâu thì đã có mũi tên. */
export type SignKind = 'press' | 'flip';

/** Ký hiệu thao tác, hiện từ `time[0]` tới `time[1]` trong bước. */
export interface SignDef {
  step: number;
  kind: SignKind;
  time: [number, number];
  /** Bám theo điểm này của tờ giấy gốc khi giấy chuyển động. */
  grip?: Vec2;
  /** Hoặc đặt ở toạ độ trên hình đang gấp, số thứ ba là độ cao. */
  at?: Vec3;
  /** Trượt dần từ `at` tới đây; với `press` thì vẽ thêm mũi tên dọc đường miết. */
  to?: Vec3;
  /** Vẽ thêm đường miết đối xứng qua đường giữa; ký hiệu vẫn chỉ có một. */
  mirror?: boolean;
}

export interface Motion {
  position: Vec3;
  rotation: Vec3;
  /** Điểm máy quay nhìn vào. */
  target: Vec3;
  /** Đặt điểm thấp nhất của mô hình chạm mặt bàn; `position` y là khoảng nhấc thêm. */
  onTable?: boolean;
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
  signs?: SignDef[];
  /** Tâm hình theo chiều dọc, đổi dần khi tờ giấy ngắn lại. */
  centreY: { start: number; track: Track };
  ruler?: { x: number; from: number; to: number; labels: string[]; show: Track };
  points?: { text: string; at: Vec2; show: Track }[];
  /** Chuyển động của cả tờ giấy. */
  motion: (step: number, u: number) => Motion;
  /** 0 là đang ở trên bàn, 1 là đang bay giữa mây. */
  sky?: Track;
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
