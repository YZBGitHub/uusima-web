import React, { useRef, useState } from 'react';
import { BookOpen, CheckCircle2, Clock, Play, RotateCcw, Video } from 'lucide-react';
import type { AiCourseTask } from '../TeacherCourseManagement/aiCourseModel';
import AiCourseTaskContent from '../TeacherCourseManagement/AiCourseTaskContent';
import { createCourseExampleTask } from '../../../data/courseStudyExamples';

interface Props { task: AiCourseTask; courseTitle: string }
const chapters = [
  { time: 0, title: '读取销售数据', desc: '确认 product 与 sales 字段，检查 6 行原始记录。' },
  { time: 5, title: '处理缺失值', desc: '识别并移除 1 行 sales 缺失值，保留 5 行有效数据。' },
  { time: 10, title: '分组汇总', desc: '按商品分组求和：Notebook 280、Pen 180、Bag 200。' },
  { time: 15, title: '可视化与验证', desc: '使用柱状图比较各商品销售额，核对总额 660。' },
];
const stamp = (seconds: number) => `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`;

export default function CourseVideoExample({ task, courseTitle }: Props) {
  const fallback = createCourseExampleTask('video', task.id, task.title);
  const isExample = !task.videoUrl || Boolean(task.isExample);
  const source = task.videoUrl || fallback.videoUrl;
  const isBundled = source === '/course-examples/data-analysis.mp4';
  const poster = task.posterUrl || (isBundled ? fallback.posterUrl : undefined);
  const subtitles = task.subtitlesUrl || (isBundled ? fallback.subtitlesUrl : undefined);
  const [failed, setFailed] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const [activeTab, setActiveTab] = useState<'chapters' | 'guide'>('chapters');
  const chapterIndex = chapters.reduce((result, chapter, index) => elapsed >= chapter.time ? index : result, 0);

  const seek = (seconds: number) => {
    if (!video.current || video.current.readyState < 1 || failed) return;
    video.current.currentTime = seconds;
    setElapsed(seconds);
  };

  return (
    <div className="@container flex min-h-0 flex-1 flex-col overflow-hidden bg-[#f3f5f8]" data-testid="course-video-example">
      <div className="flex min-h-10 shrink-0 items-center gap-2 border-b border-slate-200 bg-white px-4 py-2"><Video size={15} className="shrink-0 text-blue-500" /><h2 className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-700">{task.title}</h2><span className="shrink-0 rounded bg-violet-50 px-2 py-1 text-[10px] text-violet-600">{isExample ? '示例视频' : '视频学习'}</span></div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="relative bg-[#181a20]">
          <video ref={video} key={source} controls playsInline preload="metadata" poster={poster} onError={() => setFailed(true)} onLoadedMetadata={() => { setFailed(false); setDuration(video.current?.duration || 0); }} onTimeUpdate={() => setElapsed(video.current?.currentTime || 0)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} className="mx-auto aspect-video w-full max-h-[52vh] bg-slate-950" aria-label={isBundled ? '销售数据分析教学示例视频' : task.title}>
            <source src={source} type={source?.split('?')[0].endsWith('.mp4') ? 'video/mp4' : undefined} />
            {subtitles && <track kind="captions" src={subtitles} srcLang="zh" label="中文字幕" default />}
            你的浏览器不支持视频播放，请更换支持 HTML5 视频的浏览器。
          </video>
          {failed && <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/95 p-5 text-center text-white"><Video size={32} className="mb-3 text-slate-400" /><p className="text-sm">视频暂时无法载入</p><p className="mt-2 text-xs text-slate-400">可稍后重试，并先阅读下方学习指引。</p><button type="button" onClick={() => { setFailed(false); video.current?.load(); }} className="mt-4 flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs"><RotateCcw size={13} />重新载入</button></div>}
        </div>
        <div className="border-b border-slate-200 bg-white px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-[10px] text-slate-400">{courseTitle}</p><h3 className="mt-1 text-sm font-semibold text-slate-800">{isBundled ? 'Python 销售数据分析：从数据到图表' : task.title}</h3></div><span className="flex items-center gap-1 text-[11px] text-slate-400"><Clock size={12} />{stamp(elapsed)} / {duration ? stamp(duration) : isBundled ? '00:20' : '--:--'}</span></div>
          {isBundled && <p className="mt-2 text-[11px] leading-6 text-slate-500">20 秒图文教学短片，配有中文字幕。该示例演示数据读取、缺失值处理、分组汇总与柱状图。</p>}
        </div>
        <div className="m-3 overflow-hidden rounded-xl border border-slate-200 bg-white @min-[600px]:m-5">
          <div className="flex gap-5 border-b border-slate-100 px-4" role="tablist" aria-label="视频配套学习内容">
            {isBundled && <button type="button" role="tab" aria-selected={activeTab === 'chapters'} onClick={() => setActiveTab('chapters')} className={`border-b-2 py-3 text-xs font-medium ${activeTab === 'chapters' ? 'border-blue-500 text-blue-600' : 'border-transparent text-slate-500'}`}>视频章节</button>}
            <button type="button" role="tab" aria-selected={!isBundled || activeTab === 'guide'} onClick={() => setActiveTab('guide')} className={`border-b-2 py-3 text-xs font-medium ${!isBundled || activeTab === 'guide' ? 'border-blue-500 text-blue-600' : 'border-transparent text-slate-500'}`}>学习指引</button>
          </div>
          {isBundled && activeTab === 'chapters' ? <div className="divide-y divide-slate-100">{chapters.map((chapter, index) => <button type="button" key={chapter.time} onClick={() => seek(chapter.time)} disabled={failed || !duration} className={`flex w-full items-start gap-3 px-4 py-3 text-left disabled:opacity-50 ${index === chapterIndex ? 'bg-blue-50/70' : 'hover:bg-slate-50'}`}><span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${index === chapterIndex ? 'bg-blue-100 text-blue-600' : 'bg-slate-100 text-slate-400'}`}>{index === chapterIndex && playing ? <Play size={11} fill="currentColor" /> : index < chapterIndex ? <CheckCircle2 size={13} /> : <span className="text-[10px]">{index + 1}</span>}</span><span className="flex-1"><span className="block text-xs font-medium text-slate-700">{chapter.title}</span><span className="mt-1 block text-[11px] leading-5 text-slate-400">{chapter.desc}</span></span><span className="mt-1 text-[10px] tabular-nums text-slate-400">{stamp(chapter.time)}</span></button>)}</div> : <div className="p-4"><div className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-slate-700"><BookOpen size={14} className="text-blue-500" />本节学习内容</div><AiCourseTaskContent content={task.content.trim() || fallback.content} /></div>}
        </div>
      </div>
    </div>
  );
}
