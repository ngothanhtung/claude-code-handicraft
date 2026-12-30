import type { CreaseSegment } from './cells';
import { LayeredPaper } from './layers';
import { Paper } from './paper';
import type { ModelDef, Vec3 } from './types';

/** Phần chung của các kiểu tờ giấy mà `viewer.ts` cần. */
export interface AnyPaper {
  /** [1, -1] khi nửa trái lấy đối xứng từ nửa phải. */
  readonly sides: readonly number[];
  readonly material: number[];
  readonly indices: number[];
  readonly creases: CreaseSegment[][];
  readonly centreCrease: CreaseSegment[];
  readonly vertexCount: number;
  shade: number;
  stateAt(p: number): { body: number };
  deform(mx: number, my: number, s: { body: number }, out: Vec3, lift?: number): Vec3;
}

export const createPaper = (model: ModelDef): AnyPaper => (model.layers ? new LayeredPaper(model) : new Paper(model));
