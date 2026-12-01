import {
  AI_COURSE_MAX_FILE_SIZE,
  type AiCourseSource,
  type CourseGenerationRequest,
  type CourseGenerationResponse,
} from './aiCourseModel';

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

export async function generateCoursePlan(
  request: CourseGenerationRequest,
  signal?: AbortSignal,
): Promise<CourseGenerationResponse> {
  let response: Response;
  try {
    response = await fetch('/api/courses/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error('无法连接建课服务，请检查网络后重试。');
  }
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.error || '课程生成失败，请稍后重试。');
  if (!Array.isArray(result?.plan?.chapters) || (!request.previousPlan && !result.plan.chapters.length) || !['ai', 'demo'].includes(result.mode)) {
    throw new Error('建课服务返回的数据不完整，请重试。');
  }
  return result;
}

export async function getCourseAiStatus(signal?: AbortSignal): Promise<{ mode: 'ai' | 'demo' }> {
  const response = await fetch('/api/courses/status', { signal });
  if (!response.ok) throw new Error('建课服务暂时不可用。');
  return response.json();
}
