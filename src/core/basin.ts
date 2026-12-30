/** Chậu nước để thả thuyền: chậu tròn, mặt nước và các vòng sóng lan ra. */
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CreateDisc } from '@babylonjs/core/Meshes/Builders/discBuilder';
import { CreateLathe } from '@babylonjs/core/Meshes/Builders/latheBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import { ease, seg, trackAt } from './math';
import type { BasinDef } from './types';

const RIPPLE_LIFE = 0.16;

/** `paper` là nút chứa tờ giấy; phải tạo sau tờ giấy để lòng thuyền được vẽ trước mặt nước. */
export function createBasin(scene: Scene, paper: TransformNode, def: BasinDef, centreY: number) {
  const node = new TransformNode('chau', scene);
  const { radius: r, water, height } = def;
  const matte = (name: string, color: string) => {
    const m = new StandardMaterial(name, scene);
    m.diffuseColor = Color3.FromHexString(color);
    m.specularColor = Color3.Black();
    return m;
  };

  const wall = CreateLathe(
    'thanhChau',
    {
      shape: [
        [0, 0.05], [r * 0.8, 0.05], [r * 0.86, 0.5], [r + 0.5, height], [r + 1.6, height], [r + 1.6, height - 0.5],
        [r + 0.9, height - 0.6], [r * 0.88, 0], [0, 0],
      ].map(([x, y]) => new Vector3(x, y, 0)),
      tessellation: 72,
      sideOrientation: Mesh.DOUBLESIDE,
    },
    scene,
  );
  wall.material = matte('thanhChau', '#ffffff');
  wall.receiveShadows = true;
  wall.parent = node;

  const surface = CreateDisc('matNuoc', { radius: r * 0.86 + (r * 0.14 + 0.5) * (water / height), tessellation: 72 }, scene);
  const surfaceMaterial = matte('matNuoc', '#1e9bdc');
  // Vẽ sau cùng để tấm che lòng thuyền có tác dụng.
  surfaceMaterial.alpha = 0.96;
  surface.material = surfaceMaterial;
  surface.rotation.x = Math.PI / 2;
  surface.position.y = water;
  surface.receiveShadows = true;
  surface.parent = node;

  // Tấm che vô hình trong lòng thuyền: chỉ ghi độ sâu, để nước không hiện ra bên trong.
  const lid = new Mesh('longThuyen', scene);
  const data = new VertexData();
  data.positions = def.waterline.flatMap(([x, y, z]) => [x, z, y - centreY]);
  data.indices = def.waterline.slice(2).flatMap((_, i) => [0, i + 1, i + 2]);
  data.applyToMesh(lid);
  const lidMaterial = new StandardMaterial('longThuyen', scene);
  lidMaterial.disableColorWrite = true;
  lidMaterial.backFaceCulling = false;
  lid.material = lidMaterial;
  lid.parent = paper;

  const ripples = def.ripples.map(({ at, x, z }) => {
    const mesh = CreateTorus('song', { diameter: 2, thickness: 0.05, tessellation: 48 }, scene);
    const material = matte('song', '#ffffff');
    material.disableLighting = true;
    material.emissiveColor = Color3.White();
    mesh.material = material;
    mesh.position.set(x, water + 0.04, z);
    mesh.parent = node;
    return { at, mesh, material };
  });

  return {
    casters: [wall],
    update(p: number) {
      const show = trackAt(def.show, p);
      node.setEnabled(show > 0.01);
      lid.setEnabled(show > 0.01);
      if (show <= 0.01) return;
      node.scaling.setAll(show);
      for (const { at, mesh, material } of ripples) {
        const t = seg(p, at, at + RIPPLE_LIFE);
        mesh.setEnabled(t > 0 && t < 1);
        const size = 2 + 6 * ease(Math.sqrt(t));
        mesh.scaling.set(size, 1, size);
        material.alpha = 0.7 * (1 - t);
      }
    },
  };
}
