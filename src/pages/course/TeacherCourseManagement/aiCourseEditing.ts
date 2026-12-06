import type { GeneratedCoursePlan, AiCourseTaskType, AiCourseSource } from './aiCourseModel';
import type { TeacherChapter } from './TeacherStepEditorModal';

export interface EditableTeacherCourse {
  id: number;
  title: string;
  category?: string;
  desc?: string;
  audience?: string;
  objectives?: string[];
  totalHours?: number;
  chapters?: TeacherChapter[];
  status?: '已发布' | '未发布';
  allowSelfStudy?: boolean;
  sources?: Omit<AiCourseSource, 'content'>[];
  [key: string]: unknown;
}

const taskTypes = new Set<AiCourseTaskType>(['text', 'video', 'exercise', 'experiment', 'report']);

/** Existing courses may have unfilled fields; do not invent teaching content when opening AI editing. */
export function toAiCoursePlan(course: EditableTeacherCourse): GeneratedCoursePlan {
  return {
    title: course.title,
    category: course.category || '',
    desc: course.desc || '',
    audience: course.audience || '',
    objectives: course.objectives || [],
    totalHours: course.totalHours || 0,
    chapters: (course.chapters || []).map(chapter => ({
      id: chapter.id,
      title: chapter.title,
      ...(chapter.remark === undefined ? {} : { remark: chapter.remark }),
      ...(chapter.resourceFolderId === undefined ? {} : { resourceFolderId: chapter.resourceFolderId }),
      tasks: chapter.tasks.map(task => ({
        id: task.id,
        title: task.title,
        type: taskTypes.has(task.type as AiCourseTaskType) ? task.type as AiCourseTaskType : 'text',
        content: task.content || '',
        imageUrl: task.imageUrl,
        videoUrl: task.videoUrl,
        posterUrl: task.posterUrl,
        subtitlesUrl: task.subtitlesUrl,
        questions: task.questions,
        lab: task.lab,
        isExample: task.isExample,
        ...(task.duration === undefined ? {} : { duration: task.duration }),
      })),
    })),
  };
}

/** Keep course identity and existing step configuration while applying the returned curriculum. */
export function applyAiCoursePlan(course: EditableTeacherCourse, plan: GeneratedCoursePlan) {
  const previousChapters = new Map((course.chapters || []).map(chapter => [chapter.id, chapter]));
  const previousTasks = new Map((course.chapters || []).flatMap(chapter => chapter.tasks.map(task => [task.id, task] as const)));
  return {
    ...course,
    ...plan,
    id: course.id,
    chapters: plan.chapters.map(chapter => ({
      ...previousChapters.get(chapter.id),
      ...chapter,
      tasks: chapter.tasks.map(task => ({ ...previousTasks.get(task.id), ...task })),
    })),
    tasksCount: plan.chapters.reduce((sum, chapter) => sum + chapter.tasks.length, 0),
  };
}
