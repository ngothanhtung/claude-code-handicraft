import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/700.css';
import '@fontsource/be-vietnam-pro/800.css';
import '@fontsource/noto-serif/700.css';
import './ui/theme.css';
import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Route, Routes } from 'react-router';
import { HomePage } from './ui/HomePage';

// Babylon.js chỉ được tải khi mở một bài.
const LessonPage = lazy(() => import('./ui/LessonPage'));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <Suspense fallback={<p className="notice">Đang lấy giấy màu…</p>}>
        <Routes>
          <Route path="/bai/:id" element={<LessonPage />} />
          <Route path="*" element={<HomePage />} />
        </Routes>
      </Suspense>
    </HashRouter>
  </StrictMode>,
);
