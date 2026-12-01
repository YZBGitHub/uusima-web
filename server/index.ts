import dotenv from 'dotenv';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCourseAiRouter } from './courseGeneration';

dotenv.config({ path: '.env.local', quiet: true });
dotenv.config({ quiet: true });
const app = express();
app.disable('x-powered-by');
app.use('/api/courses', createCourseAiRouter({ apiKey: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL }));
app.use('/api', (_req, res) => { res.status(404).json({ error: '接口不存在' }); });
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
app.use(express.static(dist));
app.get('*', (_req, res) => { res.sendFile(path.join(dist, 'index.html')); });
const port = Number(process.env.PORT) || 3000;
app.listen(port, '0.0.0.0', () => { console.log(`课程平台已启动：http://localhost:${port}`); });
