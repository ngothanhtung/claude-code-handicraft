import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Player } from '../core/player';
import type { Lesson } from '../core/types';
import type { FoldViewer } from '../core/viewer';
import { findLesson } from '../lessons';
import { PAPER_COLORS } from './colors';
import { Controls, PlayButtons } from './Controls';
import { FoldStage, ViewButtons } from './FoldStage';
import { Icon } from './Icon';
import './lesson.css';
import { StepPanel } from './StepPanel';

export default function LessonPage() {
  const { id } = useParams();
  const lesson = findLesson(id);
  if (!lesson)
    return (
      <div className="notice">
        <p>Không tìm thấy bài này.</p>
        <Link className="btn btn--main" to="/">
          Xem các bài
        </Link>
      </div>
    );
  return <LessonView key={lesson.id} lesson={lesson} />;
}

function LessonView({ lesson }: { lesson: Lesson }) {
  const player = useMemo(() => new Player(lesson.steps.map((s) => s.seconds)), [lesson]);
  const [viewer, setViewer] = useState<FoldViewer | null>(null);
  const [color, setColor] = useState(PAPER_COLORS[0].value);
  const [thumbnails, setThumbnails] = useState<string[]>([]);

  useEffect(() => {
    document.title = `${lesson.title} - Góc thủ công`;
  }, [lesson]);

  useEffect(() => {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) player.play();
    return player.pause;
  }, [player]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('input')) return;
      if (e.key === 'ArrowRight') player.next();
      else if (e.key === 'ArrowLeft') player.previous();
      else if (e.key === ' ' && !target.closest('button, a')) {
        e.preventDefault();
        if (player.getState().playing) player.pause();
        else player.play();
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [player]);

  return (
    <div className="lesson">
      <header className="lesson-head">
        <Link className="btn btn--small" to="/">
          <Icon name="back" />
          Các bài
        </Link>
        <div className="lesson-title">
          <h1>{lesson.title}</h1>
          <p>{lesson.source}</p>
        </div>
        <div className="lesson-tools">
          <PlayButtons player={player} />
          <ViewButtons viewer={viewer} />
        </div>
      </header>
      <FoldStage
        lesson={lesson}
        player={player}
        color={color}
        viewer={viewer}
        onViewer={setViewer}
        onThumbnails={setThumbnails}
      />
      <StepPanel lesson={lesson} player={player} color={color} onColor={setColor} />
      <Controls lesson={lesson} player={player} thumbnails={thumbnails} />
    </div>
  );
}
