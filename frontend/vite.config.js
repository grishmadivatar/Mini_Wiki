import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite automatically loads VITE_-prefixed variables from .env files into
// import.meta.env. The API base URL defaults to http://localhost:8000/api/v1
// when VITE_API_BASE_URL is not set (see src/services/api.js).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/setupTests.js',
  },
});
