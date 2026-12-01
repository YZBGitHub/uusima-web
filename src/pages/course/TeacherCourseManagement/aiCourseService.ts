import {
  AI_COURSE_MAX_FILE_SIZE,
  type AiCourseSource,
  type CourseGenerationRequest,
  type CourseGenerationResponse,
} from './aiCourseModel';
import { generateLocalCourse } from './localCourseGeneration';

export async function readCourseSource(file: File): Promise<AiCourseSource> {
  if (!file.size) throw new Error(`“${file.name}”是空文件，请上传包含内容的文件。`);
  if (file.size > AI_COURSE_MAX_FILE_SIZE) throw new Error('单个文件不能超过 10 MB。');
  const extension = file.name.split('.').pop()?.toLowerCase();
  const mimeTypes: Record<string, string> = {
    pdf: 'application/pdf',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    txt: 'text/plain',
    md: 'text/markdown',
  };
  const mimeType = mimeTypes[extension || ''];
  if (!mimeType) throw new Error('支持 PDF、DOCX、TXT、Markdown 文件，请将旧版 Word 文档另存为 DOCX。');
  let content: string;
  if (extension === 'txt' || extension === 'md') {
    content = await file.text();
  } else {
    content = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error(`读取“${file.name}”失败，请重试。`));
      reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
      reader.readAsDataURL(file);
    });
  }
  return { id: crypto.randomUUID(), name: file.name, size: file.size, mimeType, content };
}

/** All course creation/editing runs locally so the dist directory works on static hosting. */
export async function generateCoursePlan(
  request: CourseGenerationRequest,
  signal?: AbortSignal,
): Promise<CourseGenerationResponse> {
  signal?.throwIfAborted();
  return generateLocalCourse(request, signal);
}

export async function getCourseAiStatus(signal?: AbortSignal): Promise<{ mode: 'ai' | 'demo' }> {
  signal?.throwIfAborted();
  return { mode: 'demo' };
}
