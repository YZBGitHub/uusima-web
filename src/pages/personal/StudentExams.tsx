import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Clock3, Copy, Hourglass, ListChecks, Search, Smartphone } from 'lucide-react';

export const examAppUrl = 'https://www.uusima.com/exam-app/home';
const categories = ['常规考试', '认证测评', '竞赛'] as const;
type Category = typeof categories[number];
interface Exam {
  category: Category;
  name: string;
  major: string;
  start: string;
  end: string;
  sessions: number;
}

const exams: Exam[] = [
  { category: '常规考试', name: '测试一下随机抽题', major: '传感器', start: '2026-11-23 00:00:00', end: '2027-11-01 23:59:59', sessions: 1 },
  { category: '认证测评', name: '人工智能训练师认证考试', major: '人工智能', start: '2027-01-15 09:00:00', end: '2027-01-15 11:00:00', sessions: 1 },
  { category: '竞赛', name: '全国大学生人工智能创新大赛校内选拔赛', major: '人工智能', start: '2026-11-15 09:00:00', end: '2026-11-15 18:00:00', sessions: 1 },
];

const pad = (n: number) => String(n).padStart(2, '0');
const dayKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const timestamp = (value: string) => Date.parse(value.replace(' ', 'T'));

export function examStatus(exam: Exam, now: number) {
  if (now < timestamp(exam.start)) return '未开始';
  if (now >= timestamp(exam.end) + 1000) return '已结束';
  return '进行中';
}

export function remainingTime(end: string, now: number) {
  const seconds = Math.max(0, Math.ceil((timestamp(end) - now) / 1000));
  const clock = [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60];
  return `${Math.floor(seconds / 86400)}天 ${clock.map(pad).join(' : ')}`;
}

function ExamCard({ exam, now, compact = false }: { exam: Exam; now: number; compact?: boolean }) {
  const status = examStatus(exam, now);
  const active = status === '进行中';
  const color = active ? 'text-[#00b957]' : status === '未开始' ? 'text-[#3184ff]' : 'text-slate-500';
  return (
    <article className={`student-exam-card ${compact ? 'is-agenda' : ''} ${active ? 'is-active' : ''}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className={compact ? 'text-lg font-semibold' : 'border-l-[3px] border-[#3184ff] pl-2 text-base font-semibold leading-4 my-1'}>{exam.name}</h3>
          <p className="mt-2 text-xs text-[#3184ff]">{exam.major}</p>
        </div>
        <div className={`flex flex-wrap items-center gap-x-5 gap-y-1 ${color}`}>
          {!compact && active && <span className="inline-flex items-center gap-1 rounded-lg bg-[#e5fcf0] px-1.5 py-1 text-sm leading-5 tabular-nums">
            <Hourglass size={15} fill="currentColor" />剩余：{remainingTime(exam.end, now)}
          </span>}
          <span className="rounded-xl border border-current px-3 py-1 text-xs">{status}</span>
        </div>
      </div>
      <div className="exam-info">
        <div className="flex items-center gap-2">
          <ListChecks aria-hidden size={18} className="rounded-sm bg-[#76aaff] text-white" />
          <div><div className="text-[#888]">场次数</div>{exam.sessions}</div>
        </div>
        <div className="flex items-center gap-2">
          <Clock3 aria-hidden size={18} className="shrink-0 text-white" fill="#76aaff" />
          <div><div className="text-[#888]">考试时间</div><span className="whitespace-nowrap">{exam.start}</span> – <span className="whitespace-nowrap">{exam.end}</span></div>
        </div>
        {!compact && active && <a className="ml-auto rounded-xl bg-[#3184ff] px-7 py-2 text-base font-semibold text-white hover:bg-blue-600"
          href={examAppUrl} target="_blank" rel="noopener noreferrer" title="在新窗口打开考试系统">进入考试</a>}
      </div>
      {compact && <img className="exam-paper" src="/student-exam-paper.png" alt="" width="100" height="100" />}
    </article>
  );
}

export function monthDays(date: Date) {
  const year = date.getFullYear();
  const month = date.getMonth();
  const offset = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: Math.ceil((offset + days) / 7) * 7 }, (_, index) => new Date(year, month, index - offset + 1));
}

function ExamCalendar({ items, now }: { items: Exam[]; now: number }) {
  const today = new Date(now);
  const [chosen, setChosen] = useState<Date | null>(null);
  const selected = chosen ?? today;
  const year = selected.getFullYear();
  const month = selected.getMonth();
  const key = dayKey(selected);
  const onDay = (day: string) => items.filter(exam => exam.start.slice(0, 10) <= day && day <= exam.end.slice(0, 10));
  const agenda = onDay(key);

  function move(delta: number) {
    const last = new Date(year, month + delta + 1, 0).getDate();
    setChosen(new Date(year, month + delta, Math.min(selected.getDate(), last)));
  }

  return (
    <>
      <h2>考试日历</h2>
      <div className="exam-month">
        <strong className="font-normal">{year} 年 {pad(month + 1)} 月</strong>
        <div className="inline-flex divide-x divide-[#dcdfe6] rounded-sm border border-[#dcdfe6] text-xs">
          <button onClick={() => move(-1)}>上个月</button>
          <button onClick={() => setChosen(null)}>今天</button>
          <button onClick={() => move(1)}>下个月</button>
        </div>
      </div>
      <div className="exam-month-grid">
        {['日', '一', '二', '三', '四', '五', '六'].map(day => <span key={day}>{day}</span>)}
        {monthDays(selected).map(date => {
          const day = dayKey(date);
          const matches = onDay(day);
          const state = matches.find(exam => examStatus(exam, now) === '进行中') ?? matches[0];
          return <button key={day} onClick={() => setChosen(date)} aria-label={day} aria-pressed={day === key}
            aria-current={day === dayKey(today) ? 'date' : undefined} title={matches.map(exam => exam.name).join('、') || day}
            data-status={state && examStatus(state, now)} data-outside={date.getMonth() !== month}>
            {pad(date.getDate())}
          </button>;
        })}
      </div>
      <h2 className="mb-4 mt-2.5">{key === dayKey(today) ? '今日考试' : `${selected.getMonth() + 1} 月 ${selected.getDate()} 日考试`}</h2>
      {agenda.length ? agenda.map(exam => <React.Fragment key={exam.name}><ExamCard exam={exam} now={now} compact /></React.Fragment>)
        : <p className="rounded-md border border-[#e4e7ed] py-8 text-center text-sm text-slate-400">当日暂无考试</p>}
    </>
  );
}

function MobileExamEntry() {
  const [feedback, setFeedback] = useState('');
  const link = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(''), 3000);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(examAppUrl);
      setFeedback('已复制');
    } catch {
      const selection = window.getSelection();
      if (link.current && selection) selection.selectAllChildren(link.current);
      try {
        if (document.execCommand('copy')) {
          selection?.removeAllRanges();
          setFeedback('已复制');
          return;
        }
      } catch {
        // 链接保持选中，便于手动复制。
      }
      setFeedback('请手动复制链接');
    }
  }

  return (
    <section className="exam-mobile" aria-label="移动端考试系统">
      <a href={examAppUrl} target="_blank" rel="noopener noreferrer" aria-label="打开移动端考试系统">
        <img src="/exam-app-qr.png" width="111" height="111" alt="移动端考试系统二维码" />
      </a>
      <div className="min-w-0">
        <h2 className="flex items-center gap-1.5 text-base font-semibold text-[#303133]"><Smartphone size={17} className="text-[#3184ff]" />移动端考试系统</h2>
        <p className="my-1 text-xs">使用手机扫码进入考试系统</p>
        <a ref={link} className="block select-all break-all text-xs leading-5 text-[#3184ff] hover:underline" href={examAppUrl} target="_blank" rel="noopener noreferrer">{examAppUrl}</a>
        <button className="mt-1 inline-flex items-center gap-1 rounded border border-[#bed8ff] bg-[#f1f7ff] px-2.5 py-1 text-xs text-[#2378f1] hover:bg-blue-100"
          onClick={copyLink} aria-live="polite">
          {feedback === '已复制' ? <Check size={13} /> : <Copy size={13} />}{feedback || '复制链接'}
        </button>
      </div>
    </section>
  );
}

export default function StudentExams() {
  const [now, setNow] = useState(Date.now);
  const [category, setCategory] = useState<Category>('常规考试');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [major, setMajor] = useState('');
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const available = exams.filter(exam => exam.category === category);
  const matching = available.filter(exam =>
    exam.name.toLowerCase().includes(query.trim().toLowerCase()) &&
    (!status || examStatus(exam, now) === status) && (!major || exam.major === major)
  );

  function reset() {
    setQuery('');
    setStatus('');
    setMajor('');
  }

  return (
    <div className="student-exams">
      <div className="exam-layout">
        <section className="exam-panel" aria-label="我的考试">
          <div className="flex gap-10 border-b-2 border-[#e4e7ed]" role="group" aria-label="考试类别">
            {categories.map(tab => <button key={tab} onClick={() => { setCategory(tab); reset(); }} aria-pressed={category === tab}
              className={`-mb-0.5 h-10 border-b-2 font-medium hover:text-[#3184ff] ${category === tab ? 'border-[#3184ff] text-[#3184ff]' : 'border-transparent text-[#303133]'}`}>
              {tab}
            </button>)}
          </div>
          <div className="exam-filters">
            <label className="relative">
              <Search size={14} className="pointer-events-none absolute left-2.5 top-[9px] text-[#a8abb2]" />
              <input type="search" aria-label="考试名称" value={query} onChange={e => setQuery(e.target.value)} placeholder="请输入名称搜索" />
            </label>
            {[
              { name: '状态', value: status, change: setStatus, placeholder: '全部状态', options: ['未开始', '进行中', '已结束'] },
              { name: '专业', value: major, change: setMajor, placeholder: '请选择专业', options: [...new Set(available.map(item => item.major))] },
            ].map(filter => <label key={filter.name} className="relative flex min-w-0 items-center gap-3 whitespace-nowrap">
              {filter.name}
              <select aria-label={filter.name} value={filter.value} onChange={e => filter.change(e.target.value)}>
                <option value="">{filter.placeholder}</option>
                {filter.options.map(option => <option key={option}>{option}</option>)}
              </select>
              <ChevronDown size={15} className="pointer-events-none absolute right-3 text-[#bfc3ce]" />
            </label>)}
          </div>
          {matching.length ? matching.map(exam => <React.Fragment key={exam.name}><ExamCard exam={exam} now={now} /></React.Fragment>) :
            <div className="py-16 text-center text-slate-500">暂无符合条件的考试<button onClick={reset} className="ml-3 text-blue-600">重置筛选</button></div>}
        </section>
        <aside className="exam-panel">
          <ExamCalendar items={matching} now={now} />
          <MobileExamEntry />
        </aside>
      </div>
    </div>
  );
}
