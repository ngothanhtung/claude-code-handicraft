/** Ký hiệu thao tác hiện trên mô hình: một hình tròn có biểu tượng, kèm chữ ngắn bên dưới. */
import type { SignKind } from './types';

const SIGNS: Record<SignKind, { text: string; icon: string }> = {
  // Ngón trỏ ấn xuống, có vòng nhấn quanh đầu ngón.
  press: {
    text: 'Miết',
    icon: 'M9 11.24V7.5C9 6.12 10.12 5 11.5 5S14 6.12 14 7.5v3.74c1.21-.81 2-2.18 2-3.74C16 5.01 13.99 3 11.5 3S7 5.01 7 7.5c0 1.56.79 2.93 2 3.74zm9.84 4.63l-4.54-2.26c-.17-.07-.35-.11-.54-.11H13v-6c0-.83-.67-1.5-1.5-1.5S10 6.67 10 7.5v10.74l-3.43-.72c-.08-.01-.15-.03-.24-.03-.31 0-.59.13-.79.33l-.79.8 4.94 4.94c.27.27.65.44 1.06.44h6.79c.75 0 1.33-.55 1.44-1.28l.75-5.27c.01-.07.02-.14.02-.2 0-.62-.38-1.16-.91-1.38z',
  },
  flip: {
    text: 'Lật',
    icon: 'M12 5V1L7 6l5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6H4c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z',
  },
};

export function createSign(kind: SignKind) {
  const { text, icon } = SIGNS[kind];
  const element = document.createElement('div');
  element.className = `fold-label fold-sign fold-sign--${kind}`;
  element.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg><span>${text}</span>`;
  return element;
}
