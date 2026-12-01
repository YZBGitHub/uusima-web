import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, ArrowUp, BookOpen, Check, CheckCircle2,
  ChevronRight, Clock, FileText, Loader2, Paperclip, ShieldCheck,
  Sparkles, Square, UploadCloud, X, AlertCircle,
} from 'lucide-react';
import {
  AI_COURSE_MAX_FILES, AI_COURSE_MAX_TOTAL_SIZE,
  type AiCourseSource, type AiCourseChapter, type GeneratedCoursePlan,
} from './aiCourseModel';
import { generateCoursePlan, getCourseAiStatus, readCourseSource } from './aiCourseService';
import CourseStudy from '../CourseStudy';
import AiCourseWelcome from './AiCourseWelcome';
import { DEMO_COURSE_TIMING, demoCourseStepDelay, waitForCourseProgress } from './courseCreationTiming';

export type CourseSourceMetadata = Omit<AiCourseSource, 'content'>;
interface Props {
  initialCourse?: { id: number; plan: GeneratedCoursePlan; sources?: CourseSourceMetadata[] };
  onClose: () => void;
  onSave: (plan: GeneratedCoursePlan, sources: CourseSourceMetadata[], existingId?: number) => number;
  onOpenCourse: (courseId: number) => void;
}
interface Message { id: number; role: 'user' | 'assistant'; text: string; files?: string[] }
const suggestions = [
  { title: '生成物联网课程', desc: '传感器采集 · MQTT 通信 · 智能控制', prompt: '请创建一门面向具备基础编程和网络知识的高职学生的《物联网技术与应用实训》课程，共24课时，分4个章节：物联网认知与环境搭建、传感器数据采集、MQTT通信与设备控制、智能家居综合项目。请完善课程简介、适用对象和教学目标，每章安排图文课件、视频示例、单选习题、实验操作和成果报告五类步骤，提供具体案例、操作指引、预期成果和考核要求。' },
  { title: '生成人工智能课程', desc: '数据处理 · 模型训练 · 图像识别', prompt: '请创建一门面向具备Python基础的高职计算机或人工智能专业学生的《人工智能技术与应用实训》课程，共32课时，分4个章节：人工智能基础与环境配置、数据预处理与特征工程、机器学习模型训练与评估、图像识别综合应用。请完善课程简介、适用对象和教学目标，每章安排图文课件、视频示例、单选习题、实验操作和成果报告五类步骤，提供示例数据、参考代码、结果验证方法和评价标准。' },
];
const creationStages = ['分析建课需求', '编排课程内容', '创建章节与步骤', '保存课程草稿'];
const editingStages = ['分析修改需求', '优化课程内容', '更新章节与步骤', '保存课程修改'];
const editingSuggestions = [
  { title: '完善实训步骤与评价要求', desc: '补充操作指引、预期成果和评价标准', prompt: '请保留当前课程名称和章节结构，完善各实训任务的操作步骤、预期成果和评价标准，保留其余已有内容。' },
  { title: '优化课程目标与教学安排', desc: '让教学目标与章节任务相互对应', prompt: '请基于当前课程，优化课程简介与教学目标，检查章节和任务的递进关系，补充必要的学习指引，保留未要求修改的内容。' },
];
const fileSize = (size: number) => size < 1024 * 1024 ? `${Math.max(1, Math.round(size / 1024))} KB` : `${(size / 1024 / 1024).toFixed(1)} MB`;

/** A separate workspace keeps generation drafts out of the course library until the final save succeeds. */
export default function AiCourseCreator({ initialCourse, onClose, onSave, onOpenCourse }: Props) {
  const isEditing = Boolean(initialCourse);
  const stages = isEditing ? editingStages : creationStages;
  const promptSuggestions = isEditing ? editingSuggestions : suggestions;
  const [input, setInput] = useState('');
  const [sources, setSources] = useState<AiCourseSource[]>([]);
  const [reading, setReading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [plan, setPlan] = useState<GeneratedCoursePlan | null>(() => initialCourse?.plan || null);
  const [savedId, setSavedId] = useState<number | undefined>(initialCourse?.id);
  const [hasSavedChanges, setHasSavedChanges] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState(0);
  const [createdCount, setCreatedCount] = useState(0);
  const [chapterTotal, setChapterTotal] = useState(0);
  const [createdStepCount, setCreatedStepCount] = useState(0);
  const [stepTotal, setStepTotal] = useState(0);
  const [currentAction, setCurrentAction] = useState('');
  const [error, setError] = useState('');
  const [mode, setMode] = useState<'ai' | 'demo' | null>(null);
  const [serviceReady, setServiceReady] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [activeTask, setActiveTask] = useState<string | undefined>(initialCourse?.plan.chapters[0]?.tasks[0]?.id);
  const abortRef = useRef<AbortController | null>(null);
  const readingRef = useRef(false);
  const busyRef = useRef(false);
  const mounted = useRef(true);
  const fileInput = useRef<HTMLInputElement>(null);
  const textInput = useRef<HTMLTextAreaElement>(null);
  const chatEnd = useRef<HTMLDivElement>(null);
  const previousPlan = useRef<GeneratedCoursePlan | null>(initialCourse?.plan || null);

  useEffect(() => {
    mounted.current = true;
    const controller = new AbortController();
    getCourseAiStatus(controller.signal).then(status => { setMode(status.mode); setServiceReady(true); }).catch(() => {});
    return () => { mounted.current = false; controller.abort(); abortRef.current?.abort(); };
  }, []);
  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, busy]);

  const addFiles = async (files: File[]) => {
    if (busyRef.current || readingRef.current || !files.length) return;
    setError('');
    const seen = new Set(sources.map(source => `${source.name}:${source.size}`));
    const uniqueFiles = files.filter(file => {
      const key = `${file.name}:${file.size}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (sources.length + uniqueFiles.length > AI_COURSE_MAX_FILES) { setError('最多上传 5 个文件，请移除部分文件后重试。'); return; }
    if (sources.reduce((sum, file) => sum + file.size, 0) + uniqueFiles.reduce((sum, file) => sum + file.size, 0) > AI_COURSE_MAX_TOTAL_SIZE) {
      setError('文件总大小不能超过 20 MB。'); return;
    }
    readingRef.current = true;
    setReading(true);
    const results = await Promise.allSettled(uniqueFiles.map(readCourseSource));
    if (mounted.current) {
      setSources(prev => [...prev, ...results.flatMap(result => result.status === 'fulfilled' ? [result.value] : [])]);
      const failures = results.flatMap(result => result.status === 'rejected' ? [result.reason.message] : []);
      if (failures.length) setError(failures.join(' '));
      setReading(false);
    }
    readingRef.current = false;
  };

  const cancel = () => {
    abortRef.current?.abort();
  };

  const submit = async () => {
    if (busyRef.current || readingRef.current || (!input.trim() && !sources.length)) return;
    const requirement = input.trim() || (isEditing
      ? '请根据上传的参考资料更新当前课程，保留未要求修改的内容，完善课程信息、章节、教学步骤和考核要求。'
      : '请根据上传的实训指导书创建完整课程，保留原有章节结构、教学目标、实训操作步骤和考核要求。');
    const controller = new AbortController();
    abortRef.current = controller;
    busyRef.current = true;
    setBusy(true); setError(''); setStage(0); setCreatedCount(0); setCreatedStepCount(0); setStepTotal(0); setCurrentAction('正在梳理课程主题、教学目标与参考资料…'); setActiveTask(undefined);
    setMessages(prev => [...prev, { id: Date.now(), role: 'user', text: requirement, files: sources.map(source => source.name) }]);
    const before = previousPlan.current;
    try {
      if (mode === 'ai' || isEditing) setStage(1);
      const result = await generateCoursePlan({ requirement, sources, previousPlan: before || undefined }, controller.signal);
      if (controller.signal.aborted || !mounted.current) return;
      setMode(result.mode); setServiceReady(true);
      const demonstrateCreation = result.mode === 'demo' && !isEditing;
      if (demonstrateCreation) {
        await waitForCourseProgress(DEMO_COURSE_TIMING.analysis, controller.signal);
        setStage(1);
        setCurrentAction('正在编排教学章节，设计图文、视频、习题、实验与报告…');
        await waitForCourseProgress(DEMO_COURSE_TIMING.arrangement, controller.signal);
      }
      setStage(2);
      setChapterTotal(result.plan.chapters.length);
      const totalSteps = result.plan.chapters.reduce((sum, chapter) => sum + chapter.tasks.length, 0);
      setStepTotal(totalSteps);
      setPlan({ ...result.plan, chapters: [] });
      const visibleChapters: AiCourseChapter[] = [];
      let completedSteps = 0;
      for (const chapter of result.plan.chapters) {
        setCurrentAction(`正在创建章节：${chapter.title}`);
        await waitForCourseProgress(demonstrateCreation ? DEMO_COURSE_TIMING.chapter : 180, controller.signal);
        if (controller.signal.aborted || !mounted.current) return;
        if (demonstrateCreation) {
          let visibleChapter: AiCourseChapter = { ...chapter, tasks: [] };
          visibleChapters.push(visibleChapter);
          setPlan({ ...result.plan, chapters: [...visibleChapters] });
          for (const task of chapter.tasks) {
            const label = { text: '图文', video: '视频', exercise: '习题', experiment: '实验', report: '报告' }[task.type];
            setCurrentAction(`正在生成${label}：${task.title}`);
            await waitForCourseProgress(demoCourseStepDelay(totalSteps), controller.signal);
            if (controller.signal.aborted || !mounted.current) return;
            visibleChapter = { ...visibleChapter, tasks: [...visibleChapter.tasks, task] };
            visibleChapters[visibleChapters.length - 1] = visibleChapter;
            setPlan({ ...result.plan, chapters: [...visibleChapters] });
            setCreatedStepCount(++completedSteps);
            setActiveTask(task.id);
          }
        } else {
          visibleChapters.push(chapter);
          setPlan({ ...result.plan, chapters: [...visibleChapters] });
          completedSteps += chapter.tasks.length;
          setCreatedStepCount(completedSteps);
          setActiveTask(chapter.tasks[0]?.id);
        }
        setCreatedCount(visibleChapters.length);
      }
      setStage(3);
      setCurrentAction('正在核对课程信息，保存完整章节与教学步骤…');
      await waitForCourseProgress(demonstrateCreation ? DEMO_COURSE_TIMING.save : 100, controller.signal);
      if (controller.signal.aborted || !mounted.current) return;
      const id = onSave(result.plan, sources.map(({ content, ...metadata }) => metadata), savedId);
      previousPlan.current = result.plan;
      setSavedId(id); setHasSavedChanges(true); setPlan(result.plan); setInput(''); setActiveTask(result.plan.chapters[0]?.tasks[0]?.id);
      const count = result.plan.chapters.reduce((sum, chapter) => sum + chapter.tasks.length, 0);
      const appliedChanges = result.note?.match(/本次仅应用：([^。]+)/)?.[1];
      const completionNote = isEditing && result.mode === 'demo'
        ? appliedChanges ? `本次更新：${appliedChanges}。` : ''
        : result.note;
      setMessages(prev => [...prev, { id: Date.now(), role: 'assistant', text: `${before ? '课程已按新需求更新' : '课程已创建完成'}，已保存到「我的课程 → 自建课程」。\n\n${result.plan.chapters.length} 个章节 · ${count} 个教学步骤 · ${result.plan.totalHours} 课时\n\n${isEditing ? '修改已保存回当前课程。你可以继续提出调整需求，或返回课程编辑。' : '已包含课程简介、教学目标与步骤内容，当前为未发布草稿。你可以继续告诉我需要调整的内容，或进入课程编辑。'}${completionNote ? `\n\n${completionNote}` : ''}` }]);
    } catch (caught) {
      if (!controller.signal.aborted && mounted.current) {
        const message = caught instanceof Error ? caught.message : isEditing ? '课程修改失败，请重试。' : '课程创建失败，请重试。';
        setError(isEditing && message.includes('当前为演示模式')
          ? '暂时无法自动调整这些教学内容，请尝试明确课程名称、总课时、适用对象、课程简介或章节数量。'
          : message);
        setPlan(before);
      }
    } finally {
      if (mounted.current) {
        if (controller.signal.aborted) {
          setPlan(before);
          setMessages(prev => [...prev, { id: Date.now(), role: 'assistant', text: isEditing ? '已停止本次编辑，尚未保存的修改已撤回。你可以调整需求后继续编辑。' : '已停止本次创建。尚未保存的内容已撤回，你可以修改需求后重新开始。' }]);
        }
        setBusy(false);
      }
      busyRef.current = false;
    }
  };

  const progress = stage === 0 ? 8 : stage === 1 ? 24 : stage === 3 ? 96 : 35 + Math.round((stepTotal ? createdStepCount / stepTotal : createdCount / Math.max(chapterTotal, 1)) * 55);

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[#f5f7fc] overflow-hidden" data-testid="ai-course-workspace">
      <div className="h-14 px-5 border-b border-slate-200/80 bg-white flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button onClick={() => { cancel(); onClose(); }} className="p-2 rounded-lg text-slate-500 hover:bg-slate-100" aria-label={isEditing ? '返回课程编辑' : '返回我的课程'}><ArrowLeft size={17} /></button>
          <span className="text-xs text-slate-400 hidden sm:inline">{isEditing ? '课程编辑' : '我的课程'}</span><ChevronRight size={14} className="text-slate-300 hidden sm:block" />
          <h1 className="text-sm font-semibold text-slate-800">{isEditing ? 'AI 编课' : 'AI 创课'}</h1>
          {!isEditing && <span className="rounded-full bg-violet-50 border border-violet-100 text-violet-600 px-2 py-0.5 text-[10px]">{mode === 'demo' ? '演示模式' : '智能备课'}</span>}
        </div>
        <span className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-400"><ShieldCheck size={14} />{isEditing ? '完成后自动保存到当前课程' : '完成后自动保存为草稿'}</span>
      </div>

      <div className="flex-1 min-h-0 flex flex-col md:flex-row gap-4 p-3 lg:p-5">
        <section className="relative isolate flex flex-col flex-1 min-w-0 min-h-[200px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs" aria-label="课程任务学习界面" style={{ contain: 'layout paint' }}>
          {isEditing || busy || plan !== null ? (
            <CourseStudy embedded courseId={savedId} coursePlan={plan} activeTaskId={activeTask} onActiveTaskChange={setActiveTask} />
          ) : <AiCourseWelcome />}
          {busy && <div className="absolute inset-0 z-[100] flex items-center justify-center bg-white/45 backdrop-blur-[1.5px] p-4" role="status" aria-live="polite"><div className="w-full max-w-[340px] rounded-2xl border border-white bg-white/90 p-6 shadow-[0_16px_60px_#1e40af22]"><div className="flex items-center gap-3 mb-5"><div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center"><Sparkles size={20} className="animate-pulse" /></div><div><h3 className="text-sm font-semibold">{isEditing ? 'AI 正在为你更新课程' : 'AI 正在为你构建课程'}</h3><p className="text-[11px] text-slate-400 mt-1">课程内容会实时呈现在下方</p></div></div><div className="space-y-4">{stages.map((label, index) => <div key={label} className={`flex items-center gap-3 text-xs ${index === stage ? 'text-blue-600 font-medium' : index < stage ? 'text-slate-600' : 'text-slate-400'}`}><span className={`w-5 h-5 rounded-full flex items-center justify-center ${index < stage ? 'bg-emerald-50 text-emerald-500' : index === stage ? 'bg-blue-50' : 'bg-slate-100'}`}>{index < stage ? <Check size={12} /> : index === stage ? <Loader2 size={13} className="animate-spin" /> : <span className="text-[10px]">{index + 1}</span>}</span>{label}{index === 2 && stage === 2 && <span className="ml-auto text-[10px]">{createdCount}/{chapterTotal} 章 · {createdStepCount}/{stepTotal} 步</span>}</div>)}</div><div className="h-1 bg-slate-100 rounded-full overflow-hidden mt-6"><div className={`h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-500 transition-all duration-500 ${stage < 2 ? 'animate-pulse' : ''}`} style={{ width: `${progress}%` }} /></div><p className="mt-3 min-h-8 line-clamp-2 text-[10px] leading-4 text-slate-400" title={currentAction}>{currentAction}</p></div></div>}
          {savedId !== undefined && !busy && <div className="px-4 py-3 border-t border-emerald-100 bg-emerald-50/60 flex items-center gap-2 shrink-0"><CheckCircle2 size={16} className="text-emerald-500" /><span className="text-xs text-emerald-700 flex-1">{isEditing ? hasSavedChanges ? '课程修改已保存' : '当前课程已载入' : '课程草稿已保存'}</span><button onClick={() => onOpenCourse(savedId)} className="text-xs font-medium text-blue-600 flex items-center gap-1">{isEditing ? '返回课程编辑' : '进入课程编辑'}<ArrowRight size={13} /></button></div>}
        </section>

        <aside className={`w-full md:w-[370px] lg:w-[400px] shrink-0 h-[52%] md:h-auto flex flex-col min-h-[310px] rounded-2xl border shadow-[0_8px_32px_#3341550c] bg-white overflow-hidden ${dragging ? 'border-blue-500 ring-2 ring-blue-100' : 'border-slate-200'}`} aria-label={isEditing ? 'AI 编课对话' : 'AI 创课对话'} onDragOver={event => { event.preventDefault(); if (!busy) setDragging(true); }} onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false); }} onDrop={event => { event.preventDefault(); setDragging(false); void addFiles(Array.from(event.dataTransfer.files)); }}>
          <div className="px-4 py-4 bg-gradient-to-r from-blue-50/80 via-white to-violet-50/70 border-b border-slate-100 flex items-center gap-3 shrink-0"><div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-violet-500 text-white flex items-center justify-center shadow-sm"><Sparkles size={19} /></div><div className="flex-1"><h2 className="text-sm font-semibold">{isEditing ? 'AI 编课助手' : 'AI 创课助手'}</h2><p className="text-[10px] text-slate-400 mt-0.5">你的专属课程设计伙伴</p></div><button onClick={() => { cancel(); onClose(); }} className="p-1.5 rounded-lg text-slate-400 hover:bg-white hover:text-slate-600" aria-label={isEditing ? '关闭 AI 编课助手' : '关闭 AI 创课助手'}><X size={17} /></button></div>
          <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-5">
            <div className="flex gap-2.5"><div className="w-6 h-6 rounded-lg text-blue-500 bg-blue-50 flex items-center justify-center shrink-0"><Sparkles size={13} /></div><div className="min-w-0 flex-1"><p className="text-xs font-semibold text-slate-700 mb-2">{isEditing ? '你好，来优化这门课程吧' : '你好，让我们一起创建新课程'}</p><div className="bg-slate-50 rounded-xl rounded-tl-none p-3.5 text-xs leading-6 text-slate-600">{isEditing ? `已加载《${initialCourse?.plan.title}》的当前内容。你可以告诉我需要调整的课程信息、章节或任务，也可以补充上传实训指导书等资料。修改会实时呈现在左侧，并保存回当前课程。` : '上传实训指导书、教学大纲等资料，或者直接告诉我课程名称、面向学生和教学要求。我会帮你完善课程信息、编排章节，并生成教学步骤。'}</div></div></div>
            {isEditing && initialCourse?.sources?.length > 0 && !messages.length && (
              <details className="rounded-xl border border-slate-200 px-3 py-2.5 text-[11px] text-slate-500">
                <summary className="cursor-pointer font-medium text-slate-600">原有参考资料（已保留）· {initialCourse.sources.length} 份</summary>
                <div className="mt-3 space-y-2">
                  {initialCourse.sources.map(source => <div key={source.id} className="flex min-w-0 items-center gap-2"><FileText size={13} className="shrink-0 text-blue-500" /><span className="truncate" title={source.name}>{source.name}</span></div>)}
                  <p className="text-[10px] leading-5 text-slate-400">需要根据原文件进一步修改时，请重新上传。</p>
                </div>
              </details>
            )}
            {!messages.length && <><button onClick={() => fileInput.current?.click()} disabled={reading || busy} className="w-full p-4 border border-dashed border-blue-200 rounded-xl bg-blue-50/30 hover:bg-blue-50 text-center transition-colors"><UploadCloud size={24} className="mx-auto text-blue-500 mb-2" /><p className="text-xs font-medium text-slate-700">点击上传或拖拽教学资料</p><p className="text-[10px] text-slate-400 mt-1.5">PDF、Word (.docx)、TXT、Markdown</p><p className="text-[10px] text-slate-400 mt-1">单个 10 MB · 最多 5 个文件</p></button><div><p className="text-[11px] text-slate-400 mb-2.5">{isEditing ? '试试这样调整当前课程' : '还没有资料？试试这样开始'}</p><div className="space-y-2">{promptSuggestions.map(suggestion => <button key={suggestion.title} onClick={() => { setInput(suggestion.prompt); textInput.current?.focus(); }} className="w-full border border-slate-200 rounded-xl p-3 text-left flex items-center gap-2 hover:border-blue-300 hover:bg-blue-50/30 transition-colors"><BookOpen size={15} className="text-blue-500" /><span className="flex-1"><span className="block text-xs text-slate-600 font-medium">{suggestion.title}</span><span className="block text-[10px] text-slate-400 mt-1">{suggestion.desc}</span></span><ArrowUp size={13} className="text-slate-400 rotate-45" /></button>)}</div></div></>}
            {messages.map(message => <div key={message.id} className={`flex gap-2 ${message.role === 'user' ? 'justify-end' : ''}`}>{message.role === 'assistant' && <div className="w-6 h-6 rounded-lg text-blue-500 bg-blue-50 flex items-center justify-center shrink-0"><Sparkles size={13} /></div>}<div className={`max-w-[92%] rounded-xl px-3.5 py-3 text-xs leading-6 whitespace-pre-wrap ${message.role === 'user' ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-slate-50 text-slate-600 rounded-tl-none'}`}>{message.text}{message.files?.length > 0 && <div className="mt-2 pt-2 border-t border-white/20 space-y-1">{message.files.map((file, index) => <span key={index} className="flex items-center gap-1.5 text-[10px] text-blue-100"><FileText size={12} />{file}</span>)}</div>}</div></div>)}
            {busy && <div className="text-[11px] text-blue-500 flex items-center gap-2 pl-8"><Loader2 size={13} className="animate-spin" />{stages[stage]}…</div>}
            <div ref={chatEnd} />
          </div>
          <div className="px-4 pb-4 pt-2 shrink-0 border-t border-slate-100">
            {mode === 'demo' && !isEditing && <p className="text-[10px] leading-5 text-amber-600 mb-2 bg-amber-50 px-2.5 py-1.5 rounded-lg">当前为演示模式，使用本地模板创建草稿；PDF 正文解析需启用 AI 服务。</p>}
            {error && <div role="alert" className="text-[11px] leading-5 text-red-600 mb-2 flex gap-1.5"><AlertCircle size={14} className="shrink-0 mt-0.5" /><span>{error}</span></div>}
            {sources.length > 0 && <div className="max-h-28 overflow-y-auto space-y-1.5 mb-2">{sources.map(source => <div key={source.id} className="bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-2 flex items-center gap-2"><FileText size={15} className="text-blue-500 shrink-0" /><span className="flex-1 text-[11px] truncate text-slate-600" title={source.name}>{source.name}</span><span className="text-[10px] text-slate-400">{fileSize(source.size)}</span><button disabled={busy || reading} onClick={() => setSources(prev => prev.filter(item => item.id !== source.id))} className="text-slate-400 hover:text-red-500 disabled:opacity-40" aria-label={`移除 ${source.name}`}><X size={13} /></button></div>)}</div>}
            <div className="border border-slate-200 focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-50 rounded-xl bg-white transition-all overflow-hidden"><textarea ref={textInput} aria-label={isEditing ? '描述课程修改需求' : '描述建课需求'} value={input} disabled={busy} maxLength={12000} onChange={event => setInput(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void submit(); } }} rows={3} placeholder={savedId !== undefined ? '告诉我你想调整的内容…' : '描述课程主题、学生基础、课时和教学要求…'} className="w-full resize-none outline-none p-3 pb-1 text-xs text-slate-700 placeholder:text-slate-400 leading-6 disabled:bg-slate-50" /><div className="flex items-center justify-between px-2.5 pb-2"><button disabled={busy || reading} onClick={() => fileInput.current?.click()} className="flex items-center gap-1.5 text-[11px] text-slate-500 hover:text-blue-600 p-1 disabled:opacity-50" aria-label="上传教学资料">{reading ? <Loader2 size={14} className="animate-spin" /> : <Paperclip size={14} />}{reading ? '读取中' : '添加资料'}</button>{busy ? <button onClick={cancel} className="rounded-lg py-1.5 px-2.5 text-[11px] bg-slate-100 text-slate-600 flex items-center gap-1.5"><Square size={11} />{isEditing ? '停止编课' : '停止创课'}</button> : <button onClick={() => void submit()} disabled={reading || (!input.trim() && !sources.length)} className="rounded-lg py-2 px-3 text-[11px] font-medium bg-blue-600 text-white disabled:bg-slate-100 disabled:text-slate-400 hover:enabled:bg-blue-700 flex items-center gap-1.5">{savedId !== undefined ? '更新课程' : '开始创课'}<ArrowUp size={13} /></button>}</div></div>
            <p className="text-[10px] text-center text-slate-400 mt-2.5">{!serviceReady && mode === null ? 'Enter 发送 · Shift + Enter 换行' : 'AI 生成内容请在发布前检查和完善'}</p>
            <input ref={fileInput} type="file" multiple accept=".pdf,.docx,.txt,.md" className="hidden" aria-label="选择教学资料文件" onChange={event => { void addFiles(Array.from(event.target.files || [])); event.target.value = ''; }} />
          </div>
        </aside>
      </div>
    </div>
  );
}
