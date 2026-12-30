import { Link } from 'react-router';
import type { Player } from '../core/player';
import type { Lesson } from '../core/types';
import { PAPER_COLORS } from './colors';
import { Icon } from './Icon';
import { usePlayer } from './usePlayer';

interface Props {
  lesson: Lesson;
  player: Player;
  color: string;
  onColor: (color: string) => void;
}

export function StepPanel({ lesson, player, color, onColor }: Props) {
  const index = usePlayer(player, (s) => s.step);
  const finished = usePlayer(player, (s) => s.finished);
  const step = lesson.steps[index];

  return (
    <section className="panel" aria-live="polite">
      {finished ? (
        <>
          <Confetti />
          <h2>Hoan hô, em gấp xong rồi!</h2>
          <p>{step.tip}</p>
          <div className="panel-actions">
            <button className="btn" onClick={player.play}>
              <Icon name="replay" />
              Gấp lại từ đầu
            </button>
            <Link className="btn" to="/">
              Chọn bài khác
            </Link>
          </div>
        </>
      ) : (
        <>
          <p className="panel-figure">
            Bước {index + 1}
            {step.figure.startsWith('Hình') && <span> ({step.figure.toLowerCase()} trong sách)</span>}
          </p>
          <h2>{step.title}</h2>
          {index === 0 && (
            <PaperPicker
              color={color}
              onPick={(value) => {
                onColor(value);
                // Cuối bước 1 mặt màu đã úp xuống, xem lại từ đầu bước để thấy màu vừa chọn.
                player.replayStep();
              }}
            />
          )}
          <p>{step.text}</p>
          <p className="panel-tip">
            <strong>Mẹo nhỏ:</strong> {step.tip}
          </p>
        </>
      )}
    </section>
  );
}

function PaperPicker({ color, onPick }: { color: string; onPick: (color: string) => void }) {
  return (
    <div className="papers" role="group" aria-labelledby="papers-title">
      <p id="papers-title">Em chọn giấy màu gì?</p>
      {PAPER_COLORS.map((c) => (
        <button
          key={c.value}
          className="paper-swatch"
          style={{ background: c.value }}
          aria-label={`Giấy màu ${c.name.toLowerCase()}`}
          aria-pressed={c.value === color}
          title={c.name}
          onClick={() => onPick(c.value)}
        />
      ))}
    </div>
  );
}

const PIECES = Array.from({ length: 26 }, (_, i) => ({
  left: `${(i * 37) % 100}%`,
  background: ['#ff4f81', '#ffd43b', '#4fc3f7', '#3ccf6e', '#8a5bd6', '#ff8a1f'][i % 6],
  animationDelay: `${(i % 9) * 0.09}s`,
  rotate: `${(i * 53) % 90}deg`,
}));

const Confetti = () => (
  <div className="confetti" aria-hidden="true">
    {PIECES.map((style, i) => (
      <i key={i} style={style} />
    ))}
  </div>
);
