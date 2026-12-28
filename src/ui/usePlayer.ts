import { useSyncExternalStore } from 'react';
import type { Player, PlayerState } from '../core/player';

/** Chỉ vẽ lại khi giá trị được chọn thay đổi, không phải ở mọi khung hình. */
export const usePlayer = <T extends string | number | boolean>(player: Player, pick: (s: PlayerState) => T): T =>
  useSyncExternalStore(player.subscribe, () => pick(player.getState()));
