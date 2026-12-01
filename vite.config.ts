import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';
import {createCourseAiRouter} from './server/courseGeneration';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [react(), tailwindcss(), {
      name: 'course-ai-api',
      configureServer(server) {
        server.middlewares.use('/api/courses', createCourseAiRouter({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL }));
      },
      configurePreviewServer(server) {
        server.middlewares.use('/api/courses', createCourseAiRouter({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL }));
      },
    }],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
    },
  };
});
