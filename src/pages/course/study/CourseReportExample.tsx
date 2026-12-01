import React, { useRef, useState } from 'react';
import { AlignLeft, Bold, CheckCircle2, ClipboardCopy, Code, Columns2, Download, Eye, FileText, Heading, List, Save, X } from 'lucide-react';
import type { AiCourseTask } from '../TeacherCourseManagement/aiCourseModel';
import AiCourseTaskContent from '../TeacherCourseManagement/AiCourseTaskContent';
import { COURSE_REPORT_EXAMPLE, createCourseExampleTask } from '../../../data/courseStudyExamples';

interface Props { task: AiCourseTask; courseTitle: string; courseKey?: string }
const template = (title: string) => `# ${title}\n\n## 实验目的\n请说明本次任务的目标与需要验证的问题。\n\n## 实验环境\n请记录使用的工具、数据来源和关键配置。\n\n## 实验过程\n1. 数据或材料准备\n2. 操作步骤与关键记录\n3. 结果验证\n\n## 结果与分析\n请填写实际结果，并结合数据解释发现。\n\n## 问题与改进\n请记录遇到的问题、处理方法及改进建议。\n\n## 实验总结\n请总结完成的任务与掌握的技能。\n`;

export default function CourseReportExample({ task, courseTitle, courseKey = courseTitle }: Props) {
  const key = `uusima_course_report:${courseKey}:${task.id}`;
  const [draft, setDraft] = useState(() => {
    try { return localStorage.getItem(key) ?? template(task.title); }
    catch { return template(task.title); }
  });
  const [savedAt, setSavedAt] = useState('');
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'write' | 'requirements'>('write');
  const [view, setView] = useState<'both' | 'edit' | 'preview'>('both');
  const [showOutline, setShowOutline] = useState(false);
  const [notice, setNotice] = useState('');
  const editor = useRef<HTMLTextAreaElement>(null);
  const requirements = task.content || createCourseExampleTask('report', task.id).content;
  const outline = Array.from(draft.matchAll(/^##\s+(.+)$/gm), match => match[1]);

  const save = (value = draft) => {
    try {
      localStorage.setItem(key, value);
      setSavedAt(new Date().toLocaleTimeString('zh-CN', { hour12: false }));
      setError('');
    } catch { setError('本地草稿保存失败，请先下载报告保存当前内容。'); }
  };
  const update = (value: string) => { setDraft(value); save(value); };
  const insert = (prefix: string, suffix = '') => {
    const start = editor.current?.selectionStart ?? draft.length;
    const end = editor.current?.selectionEnd ?? start;
    const next = draft.slice(0, start) + prefix + draft.slice(start, end) + suffix + draft.slice(end);
    update(next);
    requestAnimationFrame(() => { editor.current?.focus(); editor.current?.setSelectionRange(start + prefix.length, end + prefix.length); });
  };
  const jump = (heading: string) => {
    setTab('write'); setView('edit'); setShowOutline(false);
    requestAnimationFrame(() => {
      const start = draft.indexOf(`## ${heading}`);
      editor.current?.focus();
      if (start >= 0) editor.current?.setSelectionRange(start, start + heading.length + 3);
    });
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([draft], { type: 'text/markdown;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url; link.download = `${task.title.replace(/[\\/:*?"<>|]/g, '_')}.md`; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="@container relative flex min-h-0 flex-1 flex-col overflow-hidden bg-white" data-testid="course-report-example">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#f8fafc] px-3 py-2">
        <div className="flex items-center gap-2"><button onClick={() => setShowOutline(!showOutline)} aria-label="切换报告大纲" className="rounded p-1.5 text-slate-500 hover:bg-white"><AlignLeft size={15} /></button><h3 className="text-xs font-semibold text-slate-700">实验报告</h3></div>
        <div className="flex items-center gap-2">
          <button onClick={() => { if (window.confirm('载入示例会替换当前编辑区内容，是否继续？')) { update(COURSE_REPORT_EXAMPLE); setNotice('已载入数据分析示例报告，请按自己的实验结果修改。'); } }} className="flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1.5 text-[10px] text-slate-600 hover:border-blue-300"><ClipboardCopy size={12} />载入示例报告</button>
          <button onClick={() => save()} className="flex items-center gap-1 rounded bg-blue-600 px-2 py-1.5 text-[10px] text-white hover:bg-blue-700"><Save size={12} />保存草稿</button>
          <button onClick={download} className="rounded border border-slate-200 bg-white p-1.5 text-slate-500 hover:text-blue-600" aria-label="下载实验报告"><Download size={13} /></button>
        </div>
      </header>
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-slate-100 px-3">
        <div className="flex h-full items-stretch gap-4">
          <button onClick={() => setTab('write')} className={`border-b-2 text-[11px] ${tab === 'write' ? 'border-blue-500 text-blue-600' : 'border-transparent text-slate-400'}`}>撰写报告</button>
          <button onClick={() => setTab('requirements')} className={`border-b-2 text-[11px] ${tab === 'requirements' ? 'border-blue-500 text-blue-600' : 'border-transparent text-slate-400'}`}>报告要求与评价</button>
        </div>
        {tab === 'write' && <div className="flex items-center gap-1">{([{ id: 'edit', label: '仅编辑', icon: FileText }, { id: 'both', label: '分栏预览', icon: Columns2 }, { id: 'preview', label: '仅预览', icon: Eye }] as const).map(item => <button key={item.id} onClick={() => setView(item.id)} title={item.label} aria-label={item.label} aria-pressed={view === item.id} className={`rounded p-1.5 ${view === item.id ? 'bg-blue-50 text-blue-600' : 'text-slate-400 hover:bg-slate-50'}`}><item.icon size={13} /></button>)}</div>}
      </div>
      {(error || notice) && <div role={error ? 'alert' : 'status'} className={`flex shrink-0 items-start gap-2 px-4 py-2 text-[11px] leading-5 ${error ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-600'}`}><span className="flex-1">{error || notice}</span>{!error && <button onClick={() => setNotice('')} aria-label="关闭报告提示"><X size={12} /></button>}</div>}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {showOutline && <aside className="absolute inset-y-0 left-0 z-10 w-44 border-r border-slate-200 bg-[#fcfdfe] p-3 shadow-lg"><h4 className="mb-3 text-[11px] font-semibold text-slate-600">报告大纲</h4>{outline.map((heading, index) => <button key={heading} onClick={() => jump(heading)} className="mb-1 w-full rounded-lg px-2 py-2.5 text-left text-xs text-slate-500 hover:bg-blue-50 hover:text-blue-600">{index + 1}. {heading}</button>)}</aside>}
        {tab === 'requirements' ? <div className="flex-1 overflow-y-auto p-5"><AiCourseTaskContent content={requirements} /></div> : (
          <div className="flex min-h-0 min-w-0 flex-1 flex-col @min-[650px]:flex-row">
            {view !== 'preview' && <div className="flex min-h-[180px] min-w-0 flex-1 flex-col border-slate-200 @min-[650px]:border-r">
              <div className="flex h-9 shrink-0 items-center gap-1 border-b border-slate-100 px-3 text-slate-500">
                <button onClick={() => insert('## ')} title="插入标题" aria-label="插入报告标题" className="rounded p-1.5 hover:bg-slate-100"><Heading size={14} /></button>
                <button onClick={() => insert('**', '**')} title="加粗" aria-label="加粗报告内容" className="rounded p-1.5 hover:bg-slate-100"><Bold size={13} /></button>
                <button onClick={() => insert('\n- ')} title="插入列表" aria-label="插入报告列表" className="rounded p-1.5 hover:bg-slate-100"><List size={14} /></button>
                <button onClick={() => insert('\n```python\n', '\n```\n')} title="插入代码块" aria-label="插入报告代码块" className="rounded p-1.5 hover:bg-slate-100"><Code size={14} /></button>
                <span className="ml-auto text-[10px] text-slate-400">报告编辑</span>
              </div>
              <textarea ref={editor} aria-label="实验报告正文" value={draft} maxLength={50000} onChange={event => update(event.target.value)} className="min-h-0 flex-1 resize-none p-4 font-mono text-xs leading-7 text-slate-600 outline-none" spellCheck={false} />
            </div>}
            {view !== 'edit' && <div className="flex min-h-[180px] min-w-0 flex-1 flex-col bg-slate-50/30"><div className="flex h-9 shrink-0 items-center gap-1.5 border-b border-slate-100 px-4 text-[10px] text-slate-400"><Eye size={12} />效果预览</div><div className="min-h-0 flex-1 overflow-auto p-4"><AiCourseTaskContent content={draft} /></div></div>}
          </div>
        )}
      </div>
      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-1 border-t border-slate-200 bg-slate-50 px-4 py-2 text-[10px] text-slate-400"><span>{draft.length} 字符 · {draft.split('\n').length} 行</span><span className="flex items-center gap-1">{savedAt ? <><CheckCircle2 size={11} className="text-emerald-500" />草稿已保存于本机 {savedAt}</> : '填写后自动保存到本机'}</span></footer>
    </div>
  );
}
