/** Bộ phát từng bước, không phụ thuộc giao diện. Tiến trình p chạy từ 0 tới số bước. */
import { clamp } from './math';

export interface PlayerState {
  progress: number;
  step: number;
  playing: boolean;
  /** Đã xem hết bước hiện tại và đang chờ. */
  stepDone: boolean;
  /** Đã xem hết bài. */
  finished: boolean;
  slow: boolean;
  /** Tự chuyển sang bước sau thay vì dừng lại chờ. */
  autoNext: boolean;
}

const EPS = 1e-6;

export class Player {
  readonly count: number;
  private readonly seconds: number[];
  private readonly listeners = new Set<() => void>();
  private state: PlayerState = {
    progress: 0,
    step: 0,
    playing: false,
    stepDone: false,
    finished: false,
    slow: false,
    autoNext: false,
  };

  constructor(seconds: number[]) {
    this.seconds = seconds;
    this.count = seconds.length;
  }

  getState = () => this.state;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  play = () => {
    if (this.state.finished) this.set(0, true);
    else if (this.state.stepDone) this.set(this.state.step + 1, true);
    else this.set(this.state.progress, true);
  };
  pause = () => this.set(this.state.progress, false);
  replayStep = () => this.set(this.state.step, true);
  goTo = (step: number) => this.set(clamp(step, 0, this.count - 1), true);
  next = () => this.goTo(this.state.step + 1);
  previous = () => this.goTo(this.state.step - 1);
  seek = (progress: number) => this.set(progress, false);
  setSlow = (slow: boolean) => this.update({ slow });
  setAutoNext = (autoNext: boolean) => this.update({ autoNext });

  tick(dt: number) {
    const { playing, progress, step, slow, autoNext } = this.state;
    if (!playing) return;
    const p = progress + (dt * (slow ? 0.5 : 1)) / this.seconds[step];
    if (p < step + 1 - EPS) this.set(p, true);
    else if (autoNext && step < this.count - 1) this.set(step + 1, true);
    else this.set(step + 1 - EPS, false);
  }

  private set(value: number, playing: boolean) {
    const progress = clamp(value, 0, this.count - EPS);
    const step = Math.min(this.count - 1, Math.floor(progress));
    const stepDone = progress >= step + 1 - 2 * EPS;
    this.update({ progress, step, playing, stepDone, finished: stepDone && step === this.count - 1 });
  }

  private update(change: Partial<PlayerState>) {
    this.state = { ...this.state, ...change };
    for (const l of this.listeners) l();
  }
}
