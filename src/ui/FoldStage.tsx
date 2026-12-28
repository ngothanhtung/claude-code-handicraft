import { useEffect, useRef, useState } from 'react';
import type { Player } from '../core/player';
import type { Lesson } from '../core/types';
import { FoldViewer } from '../core/viewer';
import { PAPER_COLORS } from './colors';

interface Props {
  lesson: Lesson;
  player: Player;
  viewer: FoldViewer | null;
  onViewer: (viewer: FoldViewer | null) => void;
  onThumbnails: (images: string[]) => void;
}

/** Cầu nối giữa React và lõi 3D: gắn FoldViewer vào một thẻ div. */
export function FoldStage({ lesson, player, viewer, onViewer, onThumbnails }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [color, setColor] = useState(PAPER_COLORS[0].value);

  useEffect(() => {
    let created: FoldViewer;
    try {
      created = new FoldViewer(host.current!, lesson, player, PAPER_COLORS[0].value);
    } catch (error) {
      console.error(error);
      setFailed(true);
      return;
    }
    onViewer(created);
    // Dùng trong Console khi chụp ảnh bìa cho bài mới, xem README.
    if (import.meta.env.DEV) Object.assign(window, { viewer: created, player });
    return () => {
      onViewer(null);
      created.dispose();
    };
  }, [lesson, player, onViewer]);

  useEffect(() => {
    if (!viewer) return;
    let current = true;
    viewer.setColor(color);
    void viewer.thumbnails().then((images) => current && onThumbnails(images));
    return () => {
      current = false;
    };
  }, [viewer, color, onThumbnails]);

  return (
    <section className="stage" aria-label="Mô hình gấp giấy">
      <div ref={host} className="stage-host" />
      {failed ? (
        <p className="stage-fail">
          Máy này chưa vẽ được hình 3D. Em nhờ thầy cô hoặc bố mẹ mở bằng Chrome, Edge hay Firefox bản mới nhé.
        </p>
      ) : (
        <div className="papers" role="group" aria-label="Màu giấy">
          {PAPER_COLORS.map((c) => (
            <button
              key={c.value}
              className="paper-swatch"
              style={{ background: c.value }}
              aria-label={`Giấy màu ${c.name.toLowerCase()}`}
              aria-pressed={c.value === color}
              title={c.name}
              onClick={() => setColor(c.value)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

/** Nút góc nhìn, nằm trên topbar nên tách khỏi khung mô hình. */
export function ViewButtons({ viewer }: { viewer: FoldViewer | null }) {
  const [spinning, setSpinning] = useState(false);

  const spin = (on: boolean) => {
    setSpinning(on);
    viewer?.setSpinning(on);
  };

  return (
    <div className="view-buttons">
      <button className="btn btn--small" aria-pressed={spinning} disabled={!viewer} onClick={() => spin(!spinning)}>
        Xoay tròn
      </button>
      <button
        className="btn btn--small"
        disabled={!viewer}
        onClick={() => {
          setSpinning(false);
          viewer?.resetView();
        }}
      >
        Góc nhìn mẫu
      </button>
    </div>
  );
}
