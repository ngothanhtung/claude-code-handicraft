import type { Lesson } from '../core/types';
import { mayBayPhanLuc } from './may-bay-phan-luc';
import { muCaLo } from './mu-ca-lo';

/** Thêm bài mới: tạo thư mục trong src/lessons rồi thêm vào danh sách này. */
export const lessons: Lesson[] = [mayBayPhanLuc, muCaLo];

export const findLesson = (id: string | undefined) => lessons.find((l) => l.id === id);
