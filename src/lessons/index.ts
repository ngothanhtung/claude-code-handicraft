import type { Lesson } from '../core/types';
import { mayBayPhanLuc } from './may-bay-phan-luc';
import { muCaLo } from './mu-ca-lo';
import { thuyenPhangDay } from './thuyen-phang-day';

/** Thêm bài mới: tạo thư mục trong src/lessons rồi thêm vào danh sách này. Lớp nhỏ tự xếp trước, cùng lớp thì giữ thứ tự ở đây. */
export const lessons: Lesson[] = [mayBayPhanLuc, muCaLo, thuyenPhangDay].sort((a, b) => a.grade - b.grade);

export const findLesson = (id: string | undefined) => lessons.find((l) => l.id === id);
