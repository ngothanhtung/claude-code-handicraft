/**
 * Dựng cảnh 3D của một bài gấp bằng Babylon.js. Không phụ thuộc React:
 * đưa vào một phần tử HTML, dữ liệu bài và bộ phát, nhận lại cảnh đã chạy.
 */
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { Engine } from '@babylonjs/core/Engines/engine';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateTube } from '@babylonjs/core/Meshes/Builders/tubeBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Scene } from '@babylonjs/core/scene';
import { ShadowOnlyMaterial } from '@babylonjs/materials/shadowOnly/shadowOnlyMaterial';
import { clamp, ease, lerp, line, rad, seg, trackAt } from './math';
import { createBasin } from './basin';
import { createPaper, type AnyPaper } from './create-paper';
import type { CreaseSegment } from './cells';
import type { Player } from './player';
import { alongLine, findPress, type PressStroke } from './press';
import { createSign } from './signs';
import type { ArrowDef, Lesson, Line, SignDef, Track, Vec2, Vec3 } from './types';

const hex = (c: string) => Color3.FromHexString(c);
const FOLD_ARROW_TIME = [0.05, 0.17, 0.58, 0.64] as const;
const SHADOW = 0.34;

/** Kích thước tờ giấy hiện ở cuối bước `step`, tắt khi sang bước sau. */
const sizeShow = (step: number): Track => [
  { step, from: 0.84, to: 0.94, value: 1 },
  { step: step + 1, from: 0, to: 0.02, value: 0 },
];

interface CreaseMark {
  mesh: Mesh;
  material: StandardMaterial;
  /** x, y trên tờ giấy gốc và độ nhô khỏi mặt giấy. */
  points: Vec3[];
  buffer: Float32Array;
  opacity: (p: number) => number;
  /** Số nét đứt đã hiện, tính từ đầu nếp. */
  shown: (p: number) => number;
  perDash: { points: number; indices: number };
}
interface MarkStyle {
  /** Phần có mực trong mỗi cm. */
  ink: number;
  /** Các mốc theo bề ngang nét, trùng chỗ cắt ô để nét ôm sát mép giấy cong. */
  across: number[];
  color: string;
  /** Chừa hai đầu nếp để nét không thò ra ngoài giấy. */
  trim: number;
  /** Chỉ vẽ mặt ngoài của mép gấp, mặt trong bị giấy che. */
  outside?: boolean;
}
const PRESS_COLOR = '#0f7a37';
const both = (list: number[]) => [...list.map((v) => -v).reverse(), 0, ...list];
/** Nếp sắp gấp. */
const GUIDE: MarkStyle = { ink: 0.62, across: [-0.075, 0.075], color: '#1546a0', trim: 0 };
/** Đường dấu giữa: nét liền, mờ, giữ lại để so mép giấy. */
const CENTRE: MarkStyle = { ink: 1, across: [-0.045, 0.045], color: '#8ea9d6', trim: 0 };
/** Nếp đã miết rồi mở ra, nằm giữa mặt giấy. */
const PRESSED_OPEN: MarkStyle = { ink: 0.62, across: both([0.025, 0.06, 0.09]), color: PRESS_COLOR, trim: 0.1 };
/** Đường giữa lúc gấp đôi thân: phải vắt qua cả chồng giấy dày. */
const PRESSED_BODY: MarkStyle = { ink: 0.62, across: both([0.025, 0.06, 0.11, 0.18, 0.28, 0.36]), color: PRESS_COLOR, trim: 0.2 };
/** Nếp đã miết và gập sát: nét vắt qua mép giấy, mỗi mặt thấy một nửa nên vẽ rộng hơn. */
const PRESSED_EDGE: MarkStyle = { ink: 0.62, across: both([0.025, 0.06, 0.11, 0.18]), color: PRESS_COLOR, trim: 0.2, outside: true };
/** Mũi tên tan sớm hơn mép giấy một chút (radian) để giấy không đè lên. */
const ARROW_LEAD = 0.1;

interface Arrow {
  def: ArrowDef;
  side: 1 | -1;
  node: TransformNode;
  path: Vector3[];
  length: number;
  tube: Mesh;
  tip: Mesh;
  material: StandardMaterial;
  /** Chỉ vẽ đầu mũi tên: lúc miết, phần thân là nét đứt để lại trên giấy. */
  headOnly: boolean;
  /** Đoạn đang vẽ, tính theo phần của `path`. */
  drawn: [tail: number, head: number];
}
interface Label {
  element: HTMLElement;
  show: Track;
  place: () => Vec3;
  /** Ẩn khi nhìn từ dưới lên. */
  topOnly: boolean;
}

interface Sign {
  def: SignDef;
  element: HTMLElement;
}

export interface SnapshotOptions {
  progress: number;
  alpha: number;
  beta: number;
  radius: number;
  width: number;
  height: number;
}

export class FoldViewer {
  private readonly host: HTMLElement;
  private readonly lesson: Lesson;
  private readonly player: Player;
  private readonly canvas = document.createElement('canvas');
  private readonly engine: Engine;
  private readonly scene: Scene;
  private readonly camera: ArcRotateCamera;
  private readonly sun: DirectionalLight;
  private readonly paper: AnyPaper;
  private readonly root: TransformNode;
  private readonly front: Mesh;
  private readonly back: Mesh;
  private readonly backMaterial: StandardMaterial;
  private readonly ground: Mesh;
  private readonly groundMaterial: ShadowOnlyMaterial;
  private readonly clouds: TransformNode;
  private readonly basin?: ReturnType<typeof createBasin>;
  private readonly cloudMaterial: StandardMaterial;
  private readonly arrowMaterial: StandardMaterial;
  private readonly marks: CreaseMark[] = [];
  private readonly arrows: Arrow[] = [];
  private readonly labels: Label[] = [];
  private readonly signs: Sign[] = [];
  private readonly ruler?: { node: TransformNode; material: StandardMaterial };
  private readonly sizes: { node: TransformNode; material: StandardMaterial; show: Track }[] = [];
  private readonly resizeObserver: ResizeObserver;

  private readonly positions: Float32Array;
  private readonly normals: Float32Array;
  private readonly backNormals: Float32Array;
  private readonly colors: Float32Array;
  private readonly rim: Float32Array;
  private normalSign = 0;

  private readonly target = new Vector3();
  private paperState: ReturnType<AnyPaper['stateAt']>;
  private centreY = 0;
  private shown = -1;
  private userCamera = false;
  private spinning = false;
  private lastTime = performance.now();

  constructor(host: HTMLElement, lesson: Lesson, player: Player, color: string) {
    this.host = host;
    this.lesson = lesson;
    this.player = player;
    this.canvas.className = 'fold-canvas';
    this.canvas.setAttribute('aria-label', `Mô hình 3D: ${lesson.title}. Kéo để xoay.`);
    host.append(this.canvas);
    try {
      this.engine = new Engine(this.canvas, true, { alpha: true, premultipliedAlpha: true, stencil: false });
    } catch (error) {
      this.canvas.remove();
      throw error;
    }
    this.fitPixels();

    const scene = (this.scene = new Scene(this.engine));
    scene.clearColor = new Color4(0, 0, 0, 0);
    this.camera = this.createCamera();
    const hemi = new HemisphericLight('troi', new Vector3(0, 1, -0.2), scene);
    hemi.intensity = 0.7;
    hemi.groundColor = new Color3(0.9, 0.9, 0.95);
    hemi.specular = Color3.Black();
    this.sun = this.createSun();

    this.paper = createPaper(lesson.model);
    this.paperState = this.paper.stateAt(0);
    const n = this.paper.vertexCount;
    this.positions = new Float32Array(n * 3);
    this.normals = new Float32Array(n * 3);
    this.backNormals = new Float32Array(n * 3);
    this.colors = new Float32Array(n * 4).fill(1);
    this.rim = new Float32Array(n);
    this.root = new TransformNode('giay', scene);
    const { indices } = this.paper;
    const reversed = indices.map((_, i) => indices[i % 3 === 0 ? i : i % 3 === 1 ? i + 1 : i - 1]);
    const uvs = this.createUvs();
    this.front = this.createSheet('matKeO', indices, uvs, Color3.White());
    (this.front.material as StandardMaterial).diffuseTexture = this.createGridTexture();
    this.back = this.createSheet('matMau', reversed, uvs, hex(color));
    this.backMaterial = this.back.material as StandardMaterial;

    this.ground = CreateGround('ban', { width: 200, height: 200 }, scene);
    this.ground.position.y = -0.03;
    this.ground.receiveShadows = true;
    this.groundMaterial = new ShadowOnlyMaterial('bong', scene);
    this.groundMaterial.activeLight = this.sun;
    this.groundMaterial.alpha = SHADOW;
    this.groundMaterial.backFaceCulling = true;
    this.ground.material = this.groundMaterial;
    const shadows = new ShadowGenerator(2048, this.sun);
    shadows.usePercentageCloserFiltering = true;
    shadows.bias = 0.0012;
    shadows.normalBias = 0.012;
    shadows.setDarkness(0.35);
    shadows.addShadowCaster(this.front);
    shadows.addShadowCaster(this.back);

    this.createMarks();
    this.arrowMaterial = this.flat('muiTen', '#ff9500');
    for (const def of lesson.model.arrows) this.addArrow(def, this.arrowMaterial);
    this.createSigns(lesson.model.signs ?? []);
    this.ruler = this.createRuler();
    this.createPointLabels();
    const { sheet, layers } = lesson.model;
    this.sizes.push(this.createSizes(sheet.height, sizeShow(0)));
    // Xé xong phần thừa thì ghi lại kích thước mới.
    if (layers?.trim) this.sizes.push(this.createSizes(layers.trim.keep, sizeShow(layers.trim.tear[0].step)));
    this.cloudMaterial = this.flat('may', '#ffffff');
    this.cloudMaterial.needDepthPrePass = true;
    this.clouds = this.createClouds();
    const { basin, centreY } = lesson.model;
    if (basin) {
      this.basin = createBasin(scene, this.root, basin, trackAt(centreY.track, lesson.steps.length, centreY.start));
      for (const m of this.basin.casters) shadows.addShadowCaster(m);
    }

    this.canvas.addEventListener('pointerdown', this.takeCamera);
    this.canvas.addEventListener('wheel', this.takeCamera, { passive: true });
    this.resizeObserver = new ResizeObserver(() => {
      this.fitPixels();
      this.engine.resize();
    });
    this.resizeObserver.observe(host);
    this.draw(0, true);
    this.engine.runRenderLoop(this.loop);
  }

  setColor(color: string) {
    this.backMaterial.diffuseColor = hex(color);
  }

  setSpinning(on: boolean) {
    this.spinning = on;
    this.unwind();
  }

  resetView() {
    this.userCamera = false;
    this.setSpinning(false);
  }

  /** Ảnh nhỏ của từng bước, chụp ngay từ mô hình nên bài mới không cần vẽ ảnh. */
  async thumbnails(width = 176, height = 132): Promise<string[]> {
    await this.scene.whenReadyAsync();
    if (this.scene.isDisposed) return [];
    return this.lesson.steps.map((s, i) =>
      this.snapshot({
        progress: i + (s.thumbAt ?? 0.98),
        alpha: s.view.alpha,
        beta: s.view.beta,
        // Hình dài thì lùi máy ra cho vừa khung 4:3.
        radius: s.view.radius * 1.12 * Math.max(1, ((s.view.fit ?? 1) * height) / width),
        width,
        height,
      }),
    );
  }

  /** Chụp mô hình trên nền trong suốt, trả về ảnh dạng data URL. */
  snapshot(o: SnapshotOptions): string {
    const cam = this.camera;
    const saved = { target: cam.target.clone(), alpha: cam.alpha, beta: cam.beta, radius: cam.radius };
    this.pose(o.progress);
    this.clouds.setEnabled(false);
    this.ground.setEnabled(false);
    cam.target.copyFrom(this.paperCentre());
    cam.alpha = rad(o.alpha);
    cam.beta = rad(o.beta);
    const { width: W, height: H } = this.canvas;
    const ratio = o.width / o.height;
    const w = Math.min(W, H * ratio);
    const h = w / ratio;
    cam.radius = (o.radius * H) / h;
    const limit = cam.upperRadiusLimit;
    cam.upperRadiusLimit = null;
    this.scene.render();
    const out = document.createElement('canvas');
    out.width = o.width;
    out.height = o.height;
    const g = out.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(this.canvas, (W - w) / 2, (H - h) / 2, w, h, 0, 0, o.width, o.height);

    cam.upperRadiusLimit = limit;
    cam.target.copyFrom(saved.target);
    cam.alpha = saved.alpha;
    cam.beta = saved.beta;
    cam.radius = saved.radius;
    this.shown = -1;
    this.draw(0, false);
    return out.toDataURL('image/webp', 0.9);
  }

  /** Tâm hộp bao của tờ giấy ở tư thế hiện tại. */
  private paperCentre() {
    const world = this.root.computeWorldMatrix(true);
    const min = new Vector3(Infinity, Infinity, Infinity);
    const max = min.negate();
    for (let i = 0; i < this.positions.length; i += 3) {
      const v = Vector3.TransformCoordinates(Vector3.FromArray(this.positions, i), world);
      min.minimizeInPlace(v);
      max.maximizeInPlace(v);
    }
    return Vector3.Center(min, max);
  }

  dispose() {
    this.resizeObserver.disconnect();
    this.engine.stopRenderLoop();
    this.scene.dispose();
    this.engine.dispose();
    this.canvas.remove();
    for (const l of [...this.labels, ...this.signs]) l.element.remove();
  }

  /* ---------- Vòng lặp ---------- */

  private loop = () => {
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.player.tick(dt);
    this.draw(dt, false);
  };

  private draw(dt: number, snap: boolean) {
    const { progress } = this.player.getState();
    if (progress !== this.shown) {
      this.pose(progress);
      this.shown = progress;
    }
    this.moveCamera(dt, snap);
    this.scene.render();
    this.placeLabels(progress);
  }

  private pose(p: number) {
    const { model } = this.lesson;
    const step = Math.min(this.lesson.steps.length - 1, Math.floor(p));
    const u = p - step;
    const s = (this.paperState = this.paper.stateAt(p));
    const cy = (this.centreY = trackAt(model.centreY.track, p, model.centreY.start));
    const { material } = this.paper;
    const { positions, normals, backNormals, colors, rim } = this;

    const torn = trackAt(model.layers?.trim?.tear, p) > 0;
    for (let j = 0; j < rim.length; j++) {
      this.put(positions, j, material[2 * j], material[2 * j + 1], 0);
      // Số âm là mép mới, chỉ có sau khi xé phần giấy thừa.
      const edge = rim[j] < 0 ? (torn ? -rim[j] : 0) : rim[j];
      const c = 1 - 0.5 * Math.max(this.paper.shade, edge);
      colors[4 * j] = colors[4 * j + 1] = c;
      colors[4 * j + 2] = c + (1 - c) * 0.25;
    }
    VertexData.ComputeNormals(positions, this.paper.indices, normals);
    if (!this.normalSign) {
      // Pháp tuyến mặt kẻ ô luôn hướng lên khi giấy nằm phẳng.
      let sum = 0;
      for (let j = 1; j < normals.length; j += 3) sum += normals[j];
      this.normalSign = sum >= 0 ? 1 : -1;
    }
    for (let j = 0; j < normals.length; j++) {
      normals[j] *= this.normalSign;
      backNormals[j] = -normals[j];
    }
    for (const [mesh, normal] of [[this.front, normals], [this.back, backNormals]] as const) {
      mesh.updateVerticesData('position', positions);
      mesh.updateVerticesData('normal', normal);
      mesh.updateVerticesData('color', colors);
    }

    for (const m of this.marks) {
      const opacity = m.opacity(p);
      const count = opacity > 0.01 ? m.shown(p) : 0;
      m.mesh.setEnabled(count > 0);
      if (!count) continue;
      m.material.alpha = opacity;
      for (let j = 0; j < count * m.perDash.points; j++) this.put(m.buffer, j, ...m.points[j]);
      m.mesh.subMeshes[0].indexCount = count * m.perDash.indices;
      m.mesh.updateVerticesData('position', m.buffer);
    }
    for (const a of this.arrows) {
      const [t0, t1, t2, t3] = a.def.time ?? FOLD_ARROW_TIME;
      const grow = a.def.step === step ? seg(u, t0, t1) : 0;
      const tail = grow > 0 ? this.sweptPart(a) : 0;
      // Giấy chạm tới đầu mũi tên thì đầu mũi tên cũng mờ đi.
      const opacity = grow * (1 - seg(u, t2, t3)) * (1 - seg(tail, 1 - 2.4 / a.length, 1 - 0.6 / a.length));
      a.node.setEnabled(opacity > 0.01);
      if (opacity <= 0.01) continue;
      a.node.position.z = -cy;
      a.node.rotation.z = a.def.follow?.withBody ? s.body : 0;
      this.drawArrow(a, tail, ease(grow));
      a.material.alpha = clamp(opacity * 1.5);
    }
    if (this.ruler) {
      const opacity = trackAt(model.ruler?.show, p);
      this.ruler.node.setEnabled(opacity > 0.01);
      this.ruler.material.alpha = opacity;
      this.ruler.node.position.z = -cy;
    }

    for (const { node, material: ink, show } of this.sizes) {
      const opacity = trackAt(show, p);
      node.setEnabled(opacity > 0.01);
      ink.alpha = opacity;
    }

    const m = model.motion(step, u);
    this.root.position.set(...m.position);
    this.root.rotation.set(...m.rotation);
    if (m.onTable) this.root.position.y -= this.lowestPoint() - m.position[1];
    this.target.set(...m.target);
    this.basin?.update(p);
    const sky = trackAt(model.sky, p);
    this.clouds.setEnabled(sky > 0.01);
    this.cloudMaterial.alpha = sky;
    this.groundMaterial.alpha = SHADOW * (1 - sky);
    this.ground.setEnabled(sky < 0.99);
    this.paperState = s;
  }

  /** Độ cao của đỉnh thấp nhất so với mặt bàn. */
  private lowestPoint() {
    const w = this.root.computeWorldMatrix(true).m;
    const { positions: v } = this;
    let low = Infinity;
    for (let i = 0; i < v.length; i += 3)
      low = Math.min(low, v[i] * w[1] + v[i + 1] * w[5] + v[i + 2] * w[9] + w[13]);
    return low;
  }

  /** Hệ trục Babylon là tay trái: giấy (x, y, z) đổi thành (x, z, y). */
  private put(buffer: Float32Array, j: number, x: number, y: number, lift: number) {
    const o = this.paper.deform(x, y, this.paperState, this.scratch, lift);
    buffer[3 * j] = o[0];
    buffer[3 * j + 1] = o[2];
    buffer[3 * j + 2] = o[1] - this.centreY;
  }
  private readonly scratch: Vec3 = [0, 0, 0];

  /* ---------- Máy quay ---------- */

  private createCamera() {
    const cam = new ArcRotateCamera('mayQuay', -Math.PI / 2, 0.6, 50, new Vector3(), this.scene);
    cam.minZ = 4;
    cam.maxZ = 420;
    cam.fov = 0.46;
    cam.lowerRadiusLimit = 20;
    cam.upperRadiusLimit = 190;
    cam.lowerBetaLimit = 0.02;
    cam.upperBetaLimit = Math.PI - 0.02;
    cam.wheelDeltaPercentage = 0.01;
    cam.pinchDeltaPercentage = 0.005;
    cam.panningSensibility = 0;
    cam.angularSensibilityX = cam.angularSensibilityY = 420;
    cam.inertia = 0.88;
    cam.attachControl(true);
    return cam;
  }

  private takeCamera = () => {
    this.userCamera = true;
  };

  /** Bỏ các vòng xoay thừa để máy quay về góc mẫu theo đường ngắn nhất. */
  private unwind() {
    const turn = 2 * Math.PI;
    const a = this.camera.alpha + Math.PI / 2;
    this.camera.alpha = a - turn * Math.round(a / turn) - Math.PI / 2;
  }

  private moveCamera(dt: number, snap: boolean) {
    const cam = this.camera;
    const { view } = this.lesson.steps[this.player.getState().step];
    const k = snap ? 1 : 1 - Math.exp(-dt * 2.6);
    cam.target.copyFrom(Vector3.Lerp(cam.target, this.target, snap ? 1 : 1 - Math.exp(-dt * 5)));
    if (!this.userCamera) {
      const aspect = this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight);
      const radius = Math.min(185, view.radius * 1.42 * Math.max(1, (view.fit ?? 1) / aspect));
      if (!this.spinning) cam.alpha = lerp(cam.alpha, rad(view.alpha), k);
      cam.beta = lerp(cam.beta, rad(view.beta), k);
      cam.radius = lerp(cam.radius, radius, k);
    }
    if (this.spinning) cam.alpha += dt * 0.6;
  }

  private fitPixels() {
    this.engine.setHardwareScalingLevel(1 / Math.min(2, window.devicePixelRatio || 1));
  }

  /* ---------- Dựng các vật trong cảnh ---------- */

  private createSun() {
    const sun = new DirectionalLight('nang', new Vector3(0.5, -1, 0.42).normalize(), this.scene);
    sun.position = new Vector3(-30, 60, -25);
    sun.intensity = 0.4;
    sun.specular = Color3.Black();
    sun.autoUpdateExtends = false;
    sun.autoCalcShadowZBounds = false;
    sun.orthoLeft = sun.orthoBottom = -34;
    sun.orthoRight = sun.orthoTop = 34;
    sun.shadowMinZ = 10;
    sun.shadowMaxZ = 130;
    return sun;
  }

  private flat(name: string, color: string) {
    const m = new StandardMaterial(name, this.scene);
    m.disableLighting = true;
    m.emissiveColor = hex(color);
    m.backFaceCulling = false;
    return m;
  }

  private createUvs() {
    const { sheet, layers } = this.lesson.model;
    const { width, height } = sheet;
    const keep = layers?.trim?.keep;
    const { material } = this.paper;
    const uvs = new Float32Array(material.length);
    for (let i = 0; i < this.rim.length; i++) {
      const x = material[2 * i];
      const y = material[2 * i + 1];
      uvs[2 * i] = x / width + 0.5;
      uvs[2 * i + 1] = y / height;
      this.rim[i] = Math.min(width / 2 - Math.abs(x), y, height - y) < 1e-6 ? 0.75 : keep && Math.abs(y - keep) < 0.01 ? -0.75 : 0;
    }
    return uvs;
  }

  private createSheet(name: string, indices: number[], uvs: Float32Array, color: Color3) {
    const mesh = new Mesh(name, this.scene);
    const data = new VertexData();
    data.positions = this.positions;
    data.indices = indices;
    data.normals = this.normals;
    data.uvs = uvs;
    data.colors = this.colors;
    data.applyToMesh(mesh, true);
    const material = new StandardMaterial(name, this.scene);
    material.diffuseColor = color;
    material.specularColor = Color3.Black();
    mesh.material = material;
    mesh.parent = this.root;
    mesh.hasVertexAlpha = false;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.receiveShadows = true;
    return mesh;
  }

  private createGridTexture() {
    const { width, height } = this.lesson.model.sheet;
    const w = Math.round(width * 50);
    const h = Math.round(height * 50);
    const texture = new DynamicTexture('keO', { width: w, height: h }, this.scene, true);
    const g = texture.getContext();
    g.fillStyle = '#fffdf8';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#b9cdec';
    g.lineWidth = 2;
    g.beginPath();
    for (let x = 0; x <= w; x += 50) {
      g.moveTo(x, 0);
      g.lineTo(x, h);
    }
    for (let y = h; y >= 0; y -= 50) {
      g.moveTo(0, y);
      g.lineTo(w, y);
    }
    g.stroke();
    texture.update();
    texture.anisotropicFilteringLevel = 8;
    return texture;
  }

  private createMarks() {
    const { sheet, centre, folds, layers, body, signs = [] } = this.lesson.model;
    const { creases, centreCrease } = this.paper;
    const bodyAt = (step: number) => body?.angle.some((k) => k.step === step);
    // Nếp đã miết để lại nét đứt tới hết bước đó, hoặc tới `keepUntil`.
    const pressedAt = (name: string, segments: CreaseSegment[], fold: Line, start: number, style: MarkStyle, back = false) => {
      const stroke = findPress(signs, fold, start);
      if (!stroke) return;
      const inStep = (p: number) => (p < stroke.until + 1 ? 1 : 0);
      this.marks.push(this.createMark(name, segments, style, inStep, stroke, back));
    };
    const pressed = (name: string, segments: CreaseSegment[], fold: Line, press: Track | undefined, open: boolean, back = false) => {
      if (press?.length) pressedAt(name, segments, fold, press[0].step + press[0].from, open ? PRESSED_OPEN : PRESSED_EDGE, back);
    };
    if (centre) {
      this.marks.push(this.createMark('dauGiua', centreCrease, CENTRE, (p) => trackAt(centre.mark, p)));
      // Đường giữa có thể được miết nhiều lần: lúc lấy dấu và lúc gấp thân.
      signs.forEach(({ kind, step, time, at, to }, i) => {
        if (kind === 'press' && at?.[0] === 0 && to?.[0] === 0)
          pressedAt(`mietGiua${i}`, centreCrease, line(0, 0, 1, 0), step + time[0], bodyAt(step) ? PRESSED_BODY : PRESSED_OPEN);
      });
    }
    signs.forEach(({ step, time, trace, keepUntil }, i) => {
      if (!trace) return;
      const { from: a, to: b } = trace;
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const until = keepUntil ?? step;
      const stroke = { step, until, time, from: 0, to: length, through: false };
      this.marks.push(
        this.createMark(`mietCanh${i}`, [{ a, b, sa: 0, sb: length, up: 1 }], PRESSED_OPEN, (p) => (p < until + 1 ? 1 : 0), stroke),
      );
    });
    // Nét đứt của một nếp sắp gấp, hiện rồi tắt trong bước của nó.
    const guided = (step: number, [on, off]: [number, number]) => (p: number) =>
      p < step || p >= step + 1 ? 0 : seg(p - step, on, on + 0.05) * (1 - seg(p - step, off, off + 0.08));
    if (layers?.trim) {
      const { step, keep, guide } = layers.trim;
      const w = sheet.width / 2;
      const segment: CreaseSegment = { a: [-w, keep + 0.1], b: [w, keep + 0.1], sa: 0, sb: 2 * w, up: 1 };
      this.marks.push(this.createMark('dauThua', [segment], GUIDE, guided(step, guide)));
    }
    signs.forEach(({ step, time, over }, i) => {
      if (!over) return;
      const { line: fold } = (layers?.folds ?? folds)[over.fold];
      const stroke = { step, until: step, time, from: alongLine(fold, over.from), to: alongLine(fold, over.to), through: false };
      this.marks.push(
        this.createMark(`mietMep${i}`, creases[over.fold], PRESSED_EDGE, (p) => (p < step + 1 ? 1 : 0), stroke),
      );
    });
    layers?.folds.forEach(({ step, guide, kind, line: fold, press, back, angle }, k) => {
      if (guide) this.marks.push(this.createMark(`dau${k}`, creases[k], GUIDE, guided(step, guide)));
      // Nếp lấy dấu mà sang bước sau mới mở thì lúc miết vẫn là mép gập.
      const open = kind === 'mark' && angle[angle.length - 1].step === step;
      pressed(`miet${k}`, creases[k], fold, press, open, back);
    });
    folds.forEach((f, k) => {
      this.marks.push(
        this.createMark(`dau${k}`, creases[k], GUIDE, (p) => {
          const u = p - f.step;
          return u < 0 || u >= 1 ? 0 : seg(u, 0.02, 0.12) * (1 - seg(u, 0.5, 0.64));
        }),
      );
      pressed(`miet${k}`, creases[k], f.line, f.press, false);
    });
  }

  /** Nét đứt chu kỳ 1 cm. Có `stroke` thì các nét hiện dần theo tay miết. */
  private createMark(
    name: string,
    segments: CreaseSegment[],
    { ink, across, color, trim, outside }: MarkStyle,
    opacity: CreaseMark['opacity'],
    stroke?: PressStroke,
    back = false,
  ): CreaseMark {
    const mirrored = this.paper.sides.length > 1;
    const ends = segments.flatMap(({ sa, sb }) => [sa, sb]);
    const [first, last] = [Math.min(...ends) + trim, Math.max(...ends) - trim];
    const dashes: { key: number; points: Vec3[] }[] = [];
    for (const { a, b, sa, sb, up } of segments) {
      const lifts = outside ? [0.004 * (back ? up : -up)] : [0.004, -0.004];
      const min = Math.max(first, Math.min(sa, sb));
      const max = Math.min(last, Math.max(sa, sb));
      for (const side of this.paper.sides)
        for (let n = Math.floor(min); n <= max; n++) {
          const lo = Math.max(min, n);
          const hi = Math.min(max, n + ink);
          if (hi - lo < 1e-4) continue;
          const at = (s: number) => {
            const t = (s - sa) / (sb - sa);
            return [lerp(a[0], b[0], t) * side, lerp(a[1], b[1], t)];
          };
          const [x0, y0] = at(lo);
          const [x1, y1] = at(hi);
          const l = Math.hypot(x1 - x0, y1 - y0) || 1;
          const [nx, ny] = [-(y1 - y0) / l, (x1 - x0) / l];
          const points: Vec3[] = [];
          for (const lift of lifts)
            for (const w of across)
              for (const [px, py] of [[x0, y0], [x1, y1]]) {
                const x = px + nx * w;
                points.push([!mirrored ? x : side > 0 ? Math.max(0, x) : Math.min(-1e-9, x), py + ny * w, lift]);
              }
          const middle = (n + ink / 2) * (side < 0 && stroke?.through ? -1 : 1);
          dashes.push({ key: stroke ? (middle - stroke.from) * Math.sign(stroke.to - stroke.from) : 0, points });
        }
    }
    dashes.sort((p, q) => p.key - q.key);
    const points = dashes.flatMap((d) => d.points);
    const indices: number[] = [];
    const row = across.length * 2;
    const faces = outside ? 1 : 2;
    for (let v = 0; v < points.length; v += row)
      for (let i = v; i < v + row - 2; i += 2) indices.push(i, i + 1, i + 3, i, i + 3, i + 2);

    const shown = (p: number) => {
      if (!stroke) return dashes.length;
      const t = ease(seg(p - stroke.step, ...stroke.time));
      if (t <= 0) return 0;
      if (t >= 1) return dashes.length;
      const reach = Math.abs(stroke.to - stroke.from) * t;
      const n = dashes.findIndex((d) => d.key > reach);
      return n < 0 ? dashes.length : n;
    };
    const mesh = new Mesh(name, this.scene);
    const buffer = new Float32Array(points.length * 3);
    const data = new VertexData();
    data.positions = buffer;
    data.indices = indices;
    data.applyToMesh(mesh, true);
    const material = this.flat(name, color);
    mesh.material = material;
    mesh.parent = this.root;
    mesh.alwaysSelectAsActiveMesh = true;
    return { mesh, material, points, buffer, opacity, shown, perDash: { points: row * faces, indices: (row - 2) * 3 * faces } };
  }

  private addArrow(def: ArrowDef, material: StandardMaterial, headOnly = false) {
    this.arrows.push(this.createArrow(def, 1, material, headOnly));
    if (def.mirror) this.arrows.push(this.createArrow(def, -1, material, headOnly));
  }

  private createSigns(defs: SignDef[]) {
    const material = this.flat('miet', PRESS_COLOR);
    for (const def of defs) {
      if (!def.noIcon) {
        const element = createSign(def.kind);
        this.host.append(element);
        this.signs.push({ def, element });
      }
      if (def.kind !== 'press' || !def.at || !def.to) continue;
      const [from, to] = def.time;
      this.addArrow({ ...def, from: def.at, to: def.to, height: 0, time: [from, to, to, to + 0.03] }, material, true);
    }
  }

  private createArrow(def: ArrowDef, side: 1 | -1, material: StandardMaterial, headOnly: boolean): Arrow {
    const path = Array.from({ length: 41 }, (_, i) => {
      const t = i / 40;
      return new Vector3(
        lerp(def.from[0], def.to[0], t) * side,
        lerp(def.from[2] ?? 0.5, def.to[2] ?? 0.5, t) + def.height * Math.sin(Math.PI * t),
        lerp(def.from[1], def.to[1], t),
      );
    });
    const node = new TransformNode('muiTen', this.scene);
    node.parent = this.root;
    const tube = CreateTube(
      'than',
      { path: path.slice(0, 37), radius: 0.17, tessellation: 10, cap: Mesh.CAP_ALL, updatable: true },
      this.scene,
    );
    const tip = CreateCylinder(
      'dau',
      { height: 1.5, diameterTop: 0, diameterBottom: 1.15, tessellation: 20 },
      this.scene,
    );
    tip.rotationQuaternion = new Quaternion();
    for (const m of [tube, tip]) {
      m.parent = node;
      m.material = material;
      m.alwaysSelectAsActiveMesh = true;
    }
    const length = path.reduce((sum, q, i) => (i ? sum + Vector3.Distance(q, path[i - 1]) : 0), 0);
    return { def, side, node, path, length, tube, tip, material, headOnly, drawn: [-1, -1] };
  }

  /** Phần mũi tên mà tờ giấy đã quét qua, đo bằng góc quay quanh nếp gấp. */
  private sweptPart({ def, side, path }: Arrow) {
    if (!def.follow) return 0;
    const { grip, hinge, withBody } = def.follow;
    const tilt = withBody ? this.paperState.body : 0;
    const [cos, sin] = [Math.cos(tilt), Math.sin(tilt)];
    const place = ([x, y]: Vec2) => {
      const o = this.paper.deform(x * side, y, this.paperState, this.scratch);
      return new Vector3(o[0] * cos + o[2] * sin, o[2] * cos - o[0] * sin, o[1]);
    };
    const centre = place(hinge);
    // Mặt phẳng quay: `along` hướng về gốc mũi tên, `up` về phía vòng cung.
    const along = path[0].subtract(centre).normalize();
    const middle = path[path.length >> 1].subtract(centre);
    const up = middle.subtract(along.scale(Vector3.Dot(middle, along))).normalize();
    const angleOf = (q: Vector3) => {
      const v = q.subtract(centre);
      const angle = Math.atan2(Vector3.Dot(v, up), Vector3.Dot(v, along));
      return angle < -Math.PI / 2 ? angle + 2 * Math.PI : angle;
    };
    const paper = angleOf(place(grip)) + ARROW_LEAD;
    let before = 0;
    for (let i = 1; i < path.length; i++) {
      const angle = angleOf(path[i]);
      if (angle > paper) return (i - 1 + clamp((paper - before) / (angle - before))) / (path.length - 1);
      before = angle;
    }
    return 1;
  }

  /** Vẽ đoạn mũi tên từ `tail` tới `t`. */
  private drawArrow(a: Arrow, tail: number, t: number) {
    if (Math.abs(t - a.drawn[1]) < 0.004 && Math.abs(tail - a.drawn[0]) < 0.004) return;
    a.drawn = [tail, t];
    const last = a.path.length - 1;
    const at = (v: number) => {
      const f = clamp(v) * last;
      const i = Math.min(last - 1, Math.floor(f));
      return Vector3.Lerp(a.path[i], a.path[i + 1], f - i);
    };
    const end = Math.max(0.12, t);
    const start = Math.min(tail, end - 0.06);
    const path = Array.from({ length: 37 }, (_, i) => at(lerp(start, end - 0.05, i / 36)));
    CreateTube('than', { path, instance: a.tube });
    a.tube.setEnabled(!a.headOnly && tail < end - 0.06);
    const tip = at(end);
    const direction = tip.subtract(at(end - 0.06)).normalize();
    a.tip.position = tip.subtract(direction.scale(0.5));
    Quaternion.FromUnitVectorsToRef(Vector3.Up(), direction, a.tip.rotationQuaternion!);
  }

  private createRuler() {
    const def = this.lesson.model.ruler;
    if (!def) return undefined;
    const node = new TransformNode('thuoc', this.scene);
    node.parent = this.root;
    const material = this.flat('thuoc', '#ffffff');
    const bar = (path: Vector3[]) => {
      const m = CreateTube('vach', { path, radius: 0.07, tessellation: 8 }, this.scene);
      m.material = material;
      m.parent = node;
    };
    const parts = def.labels.length;
    bar([new Vector3(def.x, 0.05, def.from), new Vector3(def.x, 0.05, def.to)]);
    for (let i = 0; i <= parts; i++) {
      const y = lerp(def.from, def.to, i / parts);
      bar([new Vector3(def.x - 0.5, 0.05, y), new Vector3(def.x + 0.5, 0.05, y)]);
    }
    def.labels.forEach((text, i) =>
      this.addLabel(text, 'fold-label fold-label--ruler', def.show, false, () => [
        def.x - 0.7,
        0.1,
        lerp(def.from, def.to, (i + 0.5) / parts) - this.centreY,
      ]),
    );
    return { node, material };
  }

  /** Thước dọc theo hai cạnh tờ giấy, ghi số đo thật. */
  private createSizes(height: number, show: Track) {
    const { width } = this.lesson.model.sheet;
    const node = new TransformNode('kichThuoc', this.scene);
    node.parent = this.root;
    const material = this.flat('kichThuoc', '#ffffff');
    const flat = this.paper.stateAt(0);
    const centreY = this.lesson.model.centreY.start;
    const place = (x: number, y: number) => {
      const o = this.paper.deform(x, y, flat, [0, 0, 0]);
      return new Vector3(o[0], 0.05, o[1] - centreY);
    };
    const bar = (a: Vector3, b: Vector3) => {
      const m = CreateTube('vach', { path: [a, b], radius: 0.07, tessellation: 8 }, this.scene);
      m.material = material;
      m.parent = node;
    };
    const text = (cm: number) => `${cm.toLocaleString('vi-VN')} cm`;
    const [side, away] = [-width / 2 - 0.9, -0.9];
    bar(place(-width / 2, away), place(width / 2, away));
    bar(place(side, 0), place(side, height));
    for (const x of [-width / 2, width / 2]) bar(place(x, away - 0.4), place(x, away + 0.4));
    for (const y of [0, height]) bar(place(side - 0.4, y), place(side + 0.4, y));
    const label = (cm: number, where: string, x: number, y: number) =>
      this.addLabel(text(cm), `fold-label fold-label--size fold-label--${where}`, show, false, () => place(x, y).asArray() as Vec3);
    label(width, 'below', 0, away);
    label(height, 'left', side, height / 2);
    return { node, material, show };
  }

  private createPointLabels() {
    for (const { text, at, show } of this.lesson.model.points ?? [])
      this.addLabel(text, 'fold-label fold-label--point', show, true, () => {
        const o = this.paper.deform(at[0], at[1], this.paperState, this.scratch);
        return [o[0], o[2] + 0.2, o[1] - this.centreY];
      });
  }

  private addLabel(text: string, className: string, show: Track, topOnly: boolean, place: Label['place']) {
    const element = document.createElement('div');
    element.className = className;
    element.textContent = text;
    this.host.append(element);
    this.labels.push({ element, show, place, topOnly });
  }

  /** Vị trí ký hiệu trong hệ trục của tờ giấy. */
  private signPoint({ grip, at, to }: SignDef, t: number): Vec3 {
    if (grip) {
      const o = this.paper.deform(grip[0], grip[1], this.paperState, this.scratch);
      return [o[0], o[2], o[1] - this.centreY];
    }
    const [a, b] = [at!, to ?? at!];
    return [lerp(a[0], b[0], t), lerp(a[2], b[2], t), lerp(a[1], b[1], t) - this.centreY];
  }

  private placeLabels(p: number) {
    this.root.computeWorldMatrix(true);
    const viewport = this.camera.viewport.toGlobal(this.canvas.clientWidth, this.canvas.clientHeight);
    const project = (p: Vec3) =>
      Vector3.Project(
        Vector3.TransformCoordinates(new Vector3(...p), this.root.getWorldMatrix()),
        Matrix.IdentityReadOnly,
        this.scene.getTransformMatrix(),
        viewport,
      );
    const u = p - this.player.getState().step;
    for (const { def, element } of this.signs) {
      const [from, to] = def.time;
      const here = def.step === p - u;
      const opacity = here ? Math.min(from <= 0 ? 1 : seg(u, from - 0.03, from), 1 - seg(u, to, to + 0.04)) : 0;
      element.style.opacity = String(opacity);
      if (opacity < 0.02) continue;
      const s = project(this.signPoint(def, ease(seg(u, from, to))));
      element.style.transform = `translate(${s.x}px, ${s.y}px)`;
    }
    for (const l of this.labels) {
      const opacity = l.topOnly && this.camera.beta > 1.55 ? 0 : trackAt(l.show, p);
      l.element.style.opacity = String(opacity);
      if (opacity < 0.02) continue;
      const s = project(l.place());
      l.element.style.transform = `translate(${s.x}px, ${s.y}px)`;
    }
  }

  private createClouds() {
    const root = new TransformNode('may', this.scene);
    const places = [
      [-34, 4, 30, 1.5],
      [30, -10, 34, 1.9],
      [38, 14, 6, 1.1],
      [-40, -14, -6, 1.4],
      [2, 20, 46, 1.2],
      [-14, -20, 30, 1.3],
    ];
    const puffs = [
      [0, 0, 3],
      [3.4, -0.5, 2.3],
      [-3.5, -0.6, 2.1],
      [1.4, 1.4, 2.2],
    ];
    for (const [x, y, z, s] of places)
      for (const [a, b, r] of puffs) {
        const m = CreateSphere('cum', { diameter: 2 * r * s, segments: 16 }, this.scene);
        m.position.set(x + a * s, y + b * s, z);
        m.scaling.y = 0.72;
        m.material = this.cloudMaterial;
        m.parent = root;
      }
    return root;
  }
}
