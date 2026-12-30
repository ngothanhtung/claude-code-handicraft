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

/** Một thao tác trên các lớp giấy, xem `layers.ts`. */
export interface LayerFold {
  step: number;
  /** `fold`: gấp hẳn. `mark`: gấp lấy dấu rồi mở ra. `lift`: nhấc lớp giấy vừa gấp lên rồi đặt xuống. */
  kind: 'fold' | 'mark' | 'lift';
  line: Line;
  angle: Track;
  press?: Track;
  /** Độ phồng của nếp khi chưa miết. */
  radius: number;
  /** Gấp ra phía sau tờ giấy thay vì ra phía trước. */
  back?: boolean;
  /** Vòng sát lớp giấy của chính nó, dùng khi luồn vào trong. */
  inner?: boolean;
  /** Chỉ lấy phần giấy đã được mọi nếp này đưa đi (số thứ tự trong `folds`). */
  only?: number[];
  /** Bỏ qua phần giấy đã được một trong các nếp này đưa đi. */
  except?: number[];
  /** [hiện, tắt] nét đứt trong bước; bỏ trống thì không vẽ. */
  guide?: [number, number];
}
/** Lộn thuyền phẳng đáy, xem `evert.ts`. */
export interface EvertDef {
  /** Vị trí nếp giữa, cũng là mép trên của chồng giấy. */
  top: number;
  /** Nửa chiều dài mép trên, tính tới mũi thuyền. */
  half: number;
  /** Nửa chiều dài phần đáy phẳng. */
  bottom: number;
  wallHeight: number;
  /** Nếp gấp phần giấy sẽ chạy vào lòng thuyền, ở chồng trước và chồng sau. */
  ledge: [number, number];
  /** Nếp tạo ra lớp thành thuyền, ở chồng trước và chồng sau. */
  flap: [number, number];
  /** Số độ đáy thuyền đã mở, 0 tới 90. */
  spread: Track;
  /** Số độ thành thuyền đã lộn qua, 0 tới khoảng 175. */
  wall: Track;
}
/** Phần giấy thừa ở phía trên tờ giấy: gấp lại, mở ra, xé rời rồi để sang bên phải. */
export interface TrimDef {
  step: number;
  /** Chiều dài phần giữ lại, tính từ mép dưới. */
  keep: number;
  angle: Track;
  press: Track;
  radius: number;
  /** Số độ đã xoay quanh góc phải: tăng dần thì vết xé mở từ trái sang phải, 90 là dựng dọc. */
  tear: Track;
  /** 0 tới 1: dời xuống nằm cạnh tờ giấy. */
  aside: Track;
  /** 0 tới 1: dọn đi. */
  gone: Track;
  guide: [number, number];
}
export interface LayersDef {
  /** Góc xoay ban đầu của tờ giấy gốc và chỗ đặt tâm của nó. */
  turn: number;
  centre: Vec2;
  /** Khoảng cách giữa hai lớp giấy, giảm đi khi gấp nhiều lớp. */
  gap?: number;
  /** Có thì `turn`, `centre` và mọi nếp trong `folds` chỉ tính trên phần giữ lại. */
  trim?: TrimDef;
  folds: LayerFold[];
  evert?: EvertDef;
  /** Mở phồng hình đã gấp: hai mặt tách nhau ở mép dưới, dính nhau ở mép trên `top` và hai cạnh bên. */
  open?: {
    amount: Track;
    angle: number;
    top: number;
    halfTop: number;
    slope: number;
    /** Nếp đưa giấy sang mặt trước, mặt sau; phần còn lại xét theo nếp đầu tiên. */
    front: number[];
    back: number[];
  };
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
  /** Trượt dần từ `at` tới đây; với `press` thì để lại nét đứt trên nếp gấp, giữ tới hết bước. */
  to?: Vec3;
  /** Vẽ thêm đường miết đối xứng qua đường giữa; ký hiệu vẫn chỉ có một. */
  mirror?: boolean;
  /** Giữ nét đứt tới hết bước này, khi bước sau còn phải gấp theo nếp vừa miết. Bỏ trống thì hết bước là mất. */
  keepUntil?: number;
  /** Mép giấy của nếp `fold` (trong `folds`) nằm đè lên đường đang miết: vẽ nét đứt cả trên mép đó, từ `from` tới `to` dọc theo nếp. */
  over?: { fold: number; from: Vec2; to: Vec2 };
  /** Miết dọc mép giấy, không theo nếp nào: đoạn thẳng trên tờ giấy gốc để vẽ nét đứt. */
  trace?: { from: Vec2; to: Vec2 };
  /** Không hiện biểu tượng, dùng khi hai tay miết hai bên cùng lúc. */
  noIcon?: boolean;
}

/** Chậu nước đặt ở gốc toạ độ, trên mặt bàn. */
export interface BasinDef {
  show: Track;
  radius: number;
  height: number;
  /** Độ cao mặt nước. */
  water: number;
  /** Đa giác bên trong thuyền, cao hơn mớn nước một chút, theo toạ độ hình đã gấp. */
  waterline: Vec3[];
  /** Các vòng sóng: thời điểm xuất hiện (bước + phần của bước) và chỗ xuất hiện. */
  ripples: { at: number; x: number; z: number }[];
}

export interface Motion {
  position: Vec3;
  rotation: Vec3;
  /** Điểm máy quay nhìn vào. */
  target: Vec3;
  /** Đặt điểm thấp nhất của mô hình chạm mặt bàn; `position` y là khoảng nhấc thêm. */
  onTable?: boolean;
}

/**
 * Mép dưới tờ giấy nằm ở y = 0. Dùng `folds` thì mô hình đối xứng qua đường dấu giữa x = 0;
 * bài không đối xứng để `folds` rỗng và khai báo `layers`.
 */
export interface ModelDef {
  sheet: { width: number; height: number };
  /** Gấp đôi theo đường giữa rồi mở ra để lấy dấu. */
  centre?: { angle: Track; press: Track; radius: number; mark: Track };
  /** Các nếp gấp theo đúng thứ tự thực hiện. */
  folds: FoldDef[];
  layers?: LayersDef;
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
  basin?: BasinDef;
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
