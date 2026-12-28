import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // Đường dẫn tương đối: thư mục dist đặt ở đâu trên máy chủ cũng chạy được.
  base: './',
  plugins: [react()],
  // Babylon.js khá nặng nhưng chỉ tải khi mở một bài gấp.
  build: { chunkSizeWarningLimit: 1500 },
});
