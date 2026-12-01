import React from 'react';
import { BookOpen, Layers, Sparkles } from 'lucide-react';

export default function AiCourseWelcome() {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-white" data-testid="ai-course-welcome">
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-slate-100 px-5">
        <span className="flex items-center gap-2 text-xs font-semibold text-slate-700"><Layers size={15} className="text-blue-500" />课程实时预览</span>
        <span className="flex items-center gap-1.5 text-[10px] text-slate-400"><span className="h-1.5 w-1.5 rounded-full bg-slate-300" />等待创建</span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto" style={{ backgroundImage: 'radial-gradient(#e2e8f0 1px, transparent 1px)', backgroundSize: '22px 22px' }}>
        <div className="flex min-h-full flex-col items-center justify-center p-6 text-center lg:p-10">
        <div className="relative mb-7 mt-4 shrink-0">
          <div className="absolute inset-0 scale-150 rounded-full bg-blue-200 opacity-40 blur-2xl" />
          <div className="relative flex h-24 w-20 -rotate-6 flex-col items-center justify-center rounded-2xl border border-blue-100 bg-white shadow-[0_8px_30px_#dbeafe]">
            <BookOpen size={29} className="text-blue-500" />
            <div className="mt-3 h-1 w-9 rounded-full bg-blue-100" />
            <div className="mt-1.5 h-1 w-6 rounded-full bg-blue-100" />
          </div>
          <div className="absolute -bottom-2 -right-5 rotate-6 rounded-xl bg-gradient-to-br from-blue-500 to-violet-500 p-2.5 text-white shadow-lg"><Sparkles size={21} /></div>
        </div>
        <h2 className="shrink-0 text-xl font-semibold tracking-tight text-slate-800 lg:text-2xl">从一个想法，到一门好课</h2>
        <p className="mt-3 max-w-sm shrink-0 text-xs leading-7 text-slate-400 lg:text-sm">上传教学资料，或在右侧描述你的课程设想。<br />AI 将为你搭建完整课程，让备课更轻松。</p>
        <div className="mt-7 flex shrink-0 flex-wrap justify-center gap-2">
          {['课程基本信息', '章节教学大纲', '实训操作步骤'].map((label, index) => <span key={label} className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-500 shadow-xs"><span className="text-[10px] text-blue-400">0{index + 1}</span>{label}</span>)}
        </div>
        <div className="mt-10 hidden w-full max-w-md shrink-0 rounded-xl border border-slate-200/80 bg-white/90 p-4 text-left shadow-xs lg:block">
          <p className="flex items-center gap-2 text-xs text-slate-400"><BookOpen size={14} />开始创课后，课程内容将在这里逐步呈现</p>
          <div className="mt-4 h-2 w-3/5 rounded-full bg-slate-100" />
          <div className="mt-3 h-2 w-4/5 rounded-full bg-slate-50" />
          <div className="mt-3 h-2 w-2/5 rounded-full bg-slate-50" />
        </div>
        </div>
      </div>
    </div>
  );
}
