import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base: './' agar aset berjalan mulus di GitHub Pages (https://username.github.io/nama-repo/)
export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    port: 5174,
  },
});
