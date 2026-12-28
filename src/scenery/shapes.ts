/** Khối cơ bản để ghép cảnh. Màu nằm ở đỉnh nên cả cảnh dùng chung một chất liệu. */
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateTube } from '@babylonjs/core/Meshes/Builders/tubeBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import type { Vec3 } from '../core/types';

export class Shapes {
  private readonly material: StandardMaterial;

  constructor(readonly scene: Scene) {
    this.material = new StandardMaterial('canh', scene);
    this.material.specularColor = Color3.Black();
    this.material.emissiveColor = new Color3(0.24, 0.23, 0.22);
    this.material.backFaceCulling = false;
  }

  ball(color: string, at: Vec3, size: Vec3, turn: Vec3 = [0, 0, 0]) {
    const m = CreateSphere('cau', { diameter: 1, segments: 10 }, this.scene);
    m.scaling.set(...size);
    return this.place(m, color, at, turn);
  }

  box(color: string, at: Vec3, size: Vec3, turn: Vec3 = [0, 0, 0]) {
    const m = CreateBox('hop', { width: size[0], height: size[1], depth: size[2] }, this.scene);
    return this.place(m, color, at, turn);
  }

  /** Hình trụ hoặc nón cụt đứng, `at` là tâm. */
  cone(color: string, at: Vec3, bottom: number, top: number, height: number, turn: Vec3 = [0, 0, 0]) {
    const m = CreateCylinder(
      'tru',
      { diameterBottom: bottom, diameterTop: top, height, tessellation: 24 },
      this.scene,
    );
    return this.place(m, color, at, turn);
  }

  tube(color: string, points: Vec3[], radius: number | ((t: number) => number)) {
    const path = points.map((p) => new Vector3(...p));
    const radiusFunction =
      typeof radius === 'number' ? () => radius : (i: number) => radius(i / (path.length - 1));
    const m = CreateTube('ong', { path, radiusFunction, tessellation: 10, cap: Mesh.CAP_ALL }, this.scene);
    return this.place(m, color, [0, 0, 0], [0, 0, 0]);
  }

  /** Mái nhà hai dốc, `at` là tâm đáy, nóc chạy theo trục x. */
  roof(color: string, at: Vec3, [w, h, d]: Vec3) {
    const x = w / 2;
    const z = d / 2;
    const faces: Vec3[][] = [
      [[-x, 0, -z], [x, 0, -z], [x, h, 0], [-x, h, 0]],
      [[-x, 0, z], [x, 0, z], [x, h, 0], [-x, h, 0]],
      [[-x, 0, -z], [-x, 0, z], [-x, h, 0]],
      [[x, 0, -z], [x, 0, z], [x, h, 0]],
    ];
    const outward: Vec3[] = [[0, z, -h], [0, z, h], [-1, 0, 0], [1, 0, 0]];
    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];
    faces.forEach((face, f) => {
      const first = positions.length / 3;
      const n = new Vector3(...outward[f]).normalize();
      for (const p of face) {
        positions.push(...p);
        normals.push(n.x, n.y, n.z);
      }
      for (let i = 2; i < face.length; i++) indices.push(first, first + i - 1, first + i);
    });
    return this.place(this.raw(positions, normals, indices), color, at, [0, 0, 0]);
  }

  /** Lưới tự dựng, có sẵn màu nếu truyền `colors`. */
  raw(positions: number[], normals: number[], indices: number[], colors?: number[]) {
    const m = new Mesh('luoi', this.scene);
    const data = new VertexData();
    data.positions = positions;
    data.normals = normals;
    data.indices = indices;
    data.uvs = new Array((positions.length / 3) * 2).fill(0);
    if (colors) data.colors = colors;
    data.applyToMesh(m);
    m.material = this.material;
    m.hasVertexAlpha = false;
    return m;
  }

  /** Gộp các khối thành một lưới để vẽ nhanh. */
  merge(parts: Mesh[], parent: TransformNode) {
    const m = Mesh.MergeMeshes(parts, true, true)!;
    m.material = this.material;
    m.hasVertexAlpha = false;
    m.isPickable = false;
    m.parent = parent;
    return m;
  }

  private place(m: Mesh, color: string, at: Vec3, turn: Vec3) {
    const c = Color3.FromHexString(color);
    const colors: number[] = [];
    for (let i = 0; i < m.getTotalVertices(); i++) colors.push(c.r, c.g, c.b, 1);
    m.setVerticesData('color', colors);
    m.position.set(...at);
    m.rotation.set(...turn);
    m.material = this.material;
    return m;
  }
}
