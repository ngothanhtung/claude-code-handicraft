import { useEffect } from 'react';
import { Link } from 'react-router';
import { lessons } from '../lessons';
import './home.css';

export function HomePage() {
  useEffect(() => {
    document.title = 'Góc thủ công';
  }, []);

  return (
    <div className="home">
      <header className="home-head">
        <p className="brand">Góc thủ công</p>
        <h1>Hôm nay em gấp gì nào?</h1>
        <p className="home-lead">Chọn một bài, xem mô hình 3D gấp từng bước rồi gấp theo.</p>
      </header>
      <main className="lessons">
        {lessons.map((lesson) => (
          <Link key={lesson.id} to={`/bai/${lesson.id}`} className="lesson-card">
            <span className="lesson-picture">
              <img src={lesson.cover} alt="" width={960} height={640} />
            </span>
            <span className="lesson-info">
              <span className="lesson-meta">
                Lớp {lesson.grade}, {lesson.steps.length} bước
              </span>
              <h2>{lesson.title}</h2>
              <span className="lesson-summary">{lesson.summary}</span>
              <span className="lesson-needs">
                Em cần: {lesson.materials.join(', ')}
              </span>
              <span className="btn btn--main">Bắt đầu gấp</span>
            </span>
          </Link>
        ))}
      </main>
      <Hills />
    </div>
  );
}

/** Đồi cỏ cắt bằng giấy màu ở chân trang. */
function Hills() {
  return (
    <svg className="hills" viewBox="0 0 1440 260" preserveAspectRatio="none" aria-hidden="true">
      <path fill="#8be36f" d="M0 120C200 20 420 30 640 110s520 90 800-30v180H0z" />
      <path fill="#3ccf6e" d="M0 190c260-90 480-60 720-10s480 40 720-60v140H0z" />
      <path fill="#1f9e4c" d="M0 236c320-50 620-30 860-8s400 10 580-30v62H0z" />
    </svg>
  );
}
