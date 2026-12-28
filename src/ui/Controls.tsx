import { useEffect, useRef } from 'react';
import type { Player } from '../core/player';
import type { Lesson } from '../core/types';
import { Icon } from './Icon';
import { usePlayer } from './usePlayer';

interface Props {
  lesson: Lesson;
  player: Player;
  thumbnails: string[];
}

export function Controls({ lesson, player, thumbnails }: Props) {
  return (
    <footer className="controls">
      <SeekBar lesson={lesson} player={player} />
      <StepList lesson={lesson} player={player} thumbnails={thumbnails} />
    </footer>
  );
}

export function PlayButtons({ player }: { player: Player }) {
  const step = usePlayer(player, (s) => s.step);
  const playing = usePlayer(player, (s) => s.playing);
  const stepDone = usePlayer(player, (s) => s.stepDone);
  const slow = usePlayer(player, (s) => s.slow);
  const autoNext = usePlayer(player, (s) => s.autoNext);
  const last = step === player.count - 1;

  return (
    <div className="buttons">
      <div className="buttons-main">
        <button className="btn btn--round" aria-label="Bước trước" disabled={step === 0} onClick={player.previous}>
          <Icon name="previous" />
        </button>
        {playing ? (
          <button className="btn" onClick={player.pause}>
            <Icon name="pause" />
            Tạm dừng
          </button>
        ) : stepDone ? (
          <button className="btn" onClick={player.replayStep}>
            <Icon name="replay" />
            Xem lại
          </button>
        ) : (
          <button className="btn" onClick={player.play}>
            <Icon name="play" />
            Chạy tiếp
          </button>
        )}
        <button
          className={`btn btn--main ${stepDone && !last ? 'btn--calling' : ''}`}
          disabled={last}
          onClick={player.next}
        >
          Bước tiếp
          <Icon name="next" />
        </button>
      </div>
      <div className="buttons-options">
        <button className="btn btn--small" aria-pressed={slow} onClick={() => player.setSlow(!slow)}>
          Gấp chậm
        </button>
        <button className="btn btn--small" aria-pressed={autoNext} onClick={() => player.setAutoNext(!autoNext)}>
          Tự chuyển bước
        </button>
      </div>
    </div>
  );
}

function SeekBar({ lesson, player }: { lesson: Lesson; player: Player }) {
  const progress = usePlayer(player, (s) => Math.round(s.progress * 500) / 500);
  const step = usePlayer(player, (s) => s.step);
  return (
    <div className="seek">
      <div className="seek-track" aria-hidden="true">
        {lesson.steps.map((s, i) => (
          <i key={s.title}>
            <b style={{ transform: `scaleX(${Math.min(1, Math.max(0, progress - i))})` }} />
          </i>
        ))}
      </div>
      <input
        type="range"
        min={0}
        max={player.count}
        step={0.002}
        value={progress}
        aria-label="Tiến trình gấp"
        aria-valuetext={`Bước ${step + 1} trên ${player.count}: ${lesson.steps[step].title}`}
        onChange={(e) => player.seek(Number(e.target.value))}
      />
      <span className="seek-knob" style={{ left: `${(progress / player.count) * 100}%` }} aria-hidden="true" />
    </div>
  );
}

function StepList({ lesson, player, thumbnails }: Props) {
  const step = usePlayer(player, (s) => s.step);
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const ol = list.current!;
    const li = ol.children[step] as HTMLElement;
    ol.scrollTo({ left: li.offsetLeft - (ol.clientWidth - li.clientWidth) / 2, behavior: 'smooth' });
  }, [step]);

  return (
    <ol className="steps" ref={list}>
      {lesson.steps.map((s, i) => (
        <li key={s.title}>
          <button
            aria-label={`Bước ${i + 1}: ${s.title}`}
            aria-current={i === step ? 'step' : undefined}
            title={s.title}
            onClick={() => player.goTo(i)}
          >
            {thumbnails[i] && <img src={thumbnails[i]} alt="" />}
            <span>{i + 1}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}
