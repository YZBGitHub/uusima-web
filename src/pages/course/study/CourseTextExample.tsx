import React, { useMemo, useState } from 'react';
import { AlignLeft, BookOpen, ChevronLeft, ChevronRight, Maximize2, Minus, Plus } from 'lucide-react';
import type { AiCourseTask } from '../TeacherCourseManagement/aiCourseModel';
import AiCourseTaskContent from '../TeacherCourseManagement/AiCourseTaskContent';
import { createCourseExampleTask } from '../../../data/courseStudyExamples';

interface Props { task: AiCourseTask; courseTitle: string }

/** Split teaching sections into the same paged reading pattern used by the course-study viewer. */
export function getLessonPages(content: string): { title: string; content: string }[] {
  const sections: string[] = [];
  let section: string[] = [];
  let fence: { marker: string; length: number } | null = null;
  for (const line of content.replace(/\r\n?/g, '\n').split('\n')) {
    const opening = line.match(/^\s*(`{3,}|~{3,})/);
    if (!fence && /^##\s/.test(line) && section.some(value => value.trim())) {
      sections.push(section.join('\n'));
      section = [];
    }
    section.push(line);
    if (fence) {
      const closing = line.match(/^\s*(`{3,}|~{3,})\s*$/);
      if (closing && closing[1][0] === fence.marker && closing[1].length >= fence.length) fence = null;
    } else if (opening) {
      fence = { marker: opening[1][0], length: opening[1].length };
    }
  }
  if (section.some(value => value.trim())) sections.push(section.join('\n'));
  return sections.map((value, index) => ({
    title: value.trimStart().split('\n')[0].match(/^#{1,6}\s+(.+)/)?.[1] || `学习内容 ${index + 1}`,
    content: value,
  }));
}

export default function CourseTextExample({ task, courseTitle }: Props) {
  const fallback = createCourseExampleTask('text', task.id, task.title);
  const isFallback = !task.content.trim();
  const content = isFallback ? fallback.content : task.content;
  const imageUrl = task.imageUrl || (isFallback ? fallback.imageUrl : undefined);
  const isSalesChart = imageUrl === '/course-examples/data-analysis.svg';
  const pages = useMemo(() => getLessonPages(content), [content]);
  const [page, setPage] = useState(0);
  const [zoom, setZoom] = useState(100);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const index = Math.min(page, Math.max(0, pages.length - 1));

  return (
    <div className="@container flex min-h-0 flex-1 flex-col overflow-hidden bg-[#c8ced8]" data-testid="course-text-example">
      <div className="flex min-h-10 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2">
        <h2 className="truncate text-xs font-semibold text-slate-700" title={task.title}>{task.title}</h2>
        <span className="shrink-0 rounded bg-blue-50 px-2 py-1 text-[10px] text-blue-600">{isFallback || task.isExample ? '图文示例' : '图文课件'}</span>
      </div>
      <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-slate-300 bg-[#fbfcfd] px-2 text-[11px] text-slate-500">
        <div className="flex items-center gap-1">
          <button type="button" aria-label="切换图文课件大纲" aria-expanded={outlineOpen} onClick={() => setOutlineOpen(!outlineOpen)} className={`rounded p-1.5 hover:bg-slate-100 ${outlineOpen ? 'text-blue-600 bg-blue-50' : ''}`}><AlignLeft size={14} /></button>
          <span className="mx-1 h-4 w-px bg-slate-200" />
          <button type="button" aria-label="图文上一页" disabled={index === 0} onClick={() => setPage(index - 1)} className="rounded p-1 hover:bg-slate-100 disabled:opacity-30"><ChevronLeft size={14} /></button>
          <span className="min-w-12 text-center tabular-nums">{index + 1} / {pages.length}</span>
          <button type="button" aria-label="图文下一页" disabled={index >= pages.length - 1} onClick={() => setPage(index + 1)} className="rounded p-1 hover:bg-slate-100 disabled:opacity-30"><ChevronRight size={14} /></button>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="缩小图文课件" disabled={zoom <= 70} onClick={() => setZoom(value => Math.max(70, value - 10))} className="rounded p-1 hover:bg-slate-100 disabled:opacity-30"><Minus size={13} /></button>
          <span className="w-9 text-center tabular-nums">{zoom}%</span>
          <button type="button" aria-label="放大图文课件" disabled={zoom >= 160} onClick={() => setZoom(value => Math.min(160, value + 10))} className="rounded p-1 hover:bg-slate-100 disabled:opacity-30"><Plus size={13} /></button>
          <button type="button" aria-label="适应图文阅读窗口" onClick={() => setZoom(100)} className="ml-1 rounded p-1 hover:bg-slate-100"><Maximize2 size={12} /></button>
        </div>
      </div>
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {outlineOpen && <aside aria-label="图文内容大纲" className="absolute inset-y-0 left-0 z-10 w-48 shrink-0 overflow-y-auto border-r border-slate-200 bg-slate-50 p-3 shadow-lg @min-[680px]:static @min-[680px]:shadow-none">
          <p className="mb-3 px-2 text-[10px] font-semibold text-slate-400">课件大纲 · {pages.length} 页</p>
          {pages.map((section, sectionIndex) => <button key={sectionIndex} type="button" onClick={() => { setPage(sectionIndex); setOutlineOpen(false); }} className={`mb-2 flex w-full items-start gap-2 rounded-lg px-2 py-3 text-left text-[11px] leading-5 ${sectionIndex === index ? 'bg-blue-100/70 text-blue-700' : 'text-slate-500 hover:bg-slate-100'}`}><span className="shrink-0 text-[10px]">{String(sectionIndex + 1).padStart(2, '0')}</span>{section.title}</button>)}
        </aside>}
        <div className="min-h-0 min-w-0 flex-1 overflow-auto p-4 @min-[600px]:p-6">
          <article className="mx-auto min-h-full max-w-4xl bg-white p-5 shadow-[0_2px_12px_#33415524] select-text @min-[600px]:p-8" style={{ zoom: zoom / 100 }}>
            <div className="mb-6 flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div><p className="text-[10px] text-blue-500">{courseTitle}</p><p className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-400"><BookOpen size={13} />图文学习 · 第 {index + 1} 页</p></div>
              {(isFallback || task.isExample) && <span className="rounded border border-blue-100 px-2 py-1 text-[10px] text-blue-500">销售数据分析示例</span>}
            </div>
            {isFallback && <p className="mb-5 rounded-lg bg-blue-50 px-3 py-2 text-[11px] leading-6 text-blue-600">本步骤尚未配置正文，以下提供可翻页的图文学习示例。</p>}
            <AiCourseTaskContent content={pages[index]?.content || content} />
            {imageUrl && index === 0 && <figure className="mt-6 overflow-hidden rounded-xl border border-slate-200"><img src={imageUrl} alt={isSalesChart ? '按商品汇总销售额的柱状图：Notebook 280，Pen 180，Bag 200' : `${task.title}配图`} className="h-auto w-full" /><figcaption className="border-t border-slate-100 bg-slate-50 px-4 py-2 text-[10px] leading-5 text-slate-500">{isSalesChart ? '图 1 · 有效数据共 5 行，按商品汇总销售额 660，Notebook 为 280、Pen 为 180、Bag 为 200。' : '图 1 · 课程图文资料'}</figcaption></figure>}
            <div className="mt-8 border-t border-slate-100 pt-3 text-right text-[10px] text-slate-400">{index + 1} / {pages.length}</div>
          </article>
        </div>
      </div>
    </div>
  );
}
