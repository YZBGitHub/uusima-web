export type AiCourseTaskType = 'text' | 'video' | 'exercise' | 'experiment' | 'report';

export interface CourseQuestion {
  id: string;
  prompt: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export interface CourseLabConfig {
  dataset: string;
  labelColumn: string;
  valueColumn: string;
  code: string;
}

export interface AiCourseTask {
  id: string;
  title: string;
  type: AiCourseTaskType;
  content: string;
  duration?: number;
  imageUrl?: string;
  videoUrl?: string;
  posterUrl?: string;
  subtitlesUrl?: string;
  questions?: CourseQuestion[];
  lab?: CourseLabConfig;
  isExample?: boolean;
}

export interface AiCourseChapter {
  id: number;
  title: string;
  remark?: string;
  resourceFolderId?: string;
  tasks: AiCourseTask[];
}

export interface GeneratedCoursePlan {
  title: string;
  category: string;
  desc: string;
  audience: string;
  objectives: string[];
  totalHours: number;
  chapters: AiCourseChapter[];
}

/** Text/Markdown use raw UTF-8 text. PDF/DOCX use base64 without a data URL prefix. */
export interface AiCourseSource {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  content: string;
}

export interface CourseGenerationRequest {
  requirement: string;
  sources: AiCourseSource[];
  previousPlan?: GeneratedCoursePlan;
}

export interface CourseGenerationResponse {
  plan: GeneratedCoursePlan;
  mode: 'ai' | 'demo';
  note?: string;
}

export const AI_COURSE_MAX_FILE_SIZE = 10 * 1024 * 1024;
export const AI_COURSE_MAX_TOTAL_SIZE = 20 * 1024 * 1024;
export const AI_COURSE_MAX_FILES = 5;
