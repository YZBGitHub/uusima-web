import React from 'react';
import { BookOpen, FileText } from 'lucide-react';
import type { GeneratedCoursePlan } from './TeacherCourseManagement/aiCourseModel';
import CourseTextExample from './study/CourseTextExample';
import CourseVideoExample from './study/CourseVideoExample';
import CourseExerciseExample from './study/CourseExerciseExample';
import CourseExperimentExample from './study/CourseExperimentExample';
import CourseReportExample from './study/CourseReportExample';

interface Props {
  plan: GeneratedCoursePlan | null;
  taskId?: string;
  courseId?: number | string;
}

const labels = { text: '图文课件', video: '视频学习', experiment: '实验实训', exercise: '随堂习题', report: '实验报告' };

/** Type-specific learning examples within the shared course-study shell. */
export default function CourseStudyTaskPreview({ plan, taskId, courseId }: Props) {
  const tasks = plan?.chapters.flatMap(chapter => chapter.tasks.map(task => ({ chapter, task }))) || [];
  const selected = tasks.find(item => item.task.id === taskId) || tasks[0];
  if (!selected) return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#c8ced8]" data-testid="course-study-task-preview">
      <div className="flex h-10 shrink-0 items-center gap-2 border-b border-slate-200 bg-white px-4 text-xs text-slate-500"><BookOpen size={15} className="text-blue-500" />课程学习视窗</div>
      <div className="min-h-0 flex-1 overflow-auto p-4"><article className="mx-auto flex min-h-full max-w-4xl flex-col items-center justify-center bg-white p-6 text-center shadow-sm"><FileText size={38} strokeWidth={1.2} className="mb-5 text-blue-200" /><h2 className="text-base font-semibold text-slate-700">等待 AI 生成学习任务</h2><p className="mt-3 max-w-xs text-xs leading-7 text-slate-400">上传实训指导书或描述课程需求后，图文、视频、习题、实验和报告将在当前学习界面中呈现。</p></article></div>
    </div>
  );

  const props = { task: selected.task, courseTitle: plan?.title || '自建课程', courseKey: String(courseId ?? plan?.title ?? 'draft') };
  const components = {
    text: CourseTextExample,
    video: CourseVideoExample,
    exercise: CourseExerciseExample,
    experiment: CourseExperimentExample,
    report: CourseReportExample,
  };
  const Content = components[selected.task.type];
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-slate-100" data-testid="course-study-task-preview">
      <div className="flex min-h-10 shrink-0 flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-4 py-2">
        <BookOpen size={15} className="shrink-0 text-blue-500" />
        <span className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-700" title={selected.task.title}>{selected.task.title}</span>
        <span className="shrink-0 rounded bg-blue-50 px-2 py-1 text-[10px] text-blue-600">{labels[selected.task.type]}</span>
      </div>
      <div key={`${props.courseKey}:${selected.task.id}`} className="flex min-h-0 min-w-0 flex-1 flex-col"><Content {...props} /></div>
    </div>
  );
}
