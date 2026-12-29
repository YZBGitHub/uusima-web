import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, FileText, Search, X } from 'lucide-react';
import SubmissionProgress from '../personal/SubmissionProgress';
import { closeTask, gradeReport, submissionsFor, type CourseTaskStore, type TaskItem } from '../personal/courseTasks';

const field = 'min-w-0 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100';
const primary = 'rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700';
const secondary = 'rounded-md border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50';
const typeColor = {
  练习任务: 'bg-violet-50 text-violet-700',
  实训任务: 'bg-blue-50 text-blue-700',
  考试任务: 'bg-amber-50 text-amber-700',
};
type Action = '批阅报告' | '查看数据' | '归档' | '取消任务';
type Submission = ReturnType<typeof submissionsFor>[number];
const fields = [['school', '学校'], ['teacher', '教师'], ['courseTitle', '课程']] as const;
const blankFilters = { school: '', teacher: '', courseTitle: '', type: '' };

function ReportPanel({ task, submitted, save }: {
  task: TaskItem;
  submitted: Submission[];
  save: (id: string, score: number, comment: string) => void;
}) {
  const [studentId, setStudentId] = useState(() => submitted.find(row => row.score === null)?.id ?? submitted[0]?.id);
  const student = submitted.find(row => row.id === studentId);
  if (!student) return <p className="py-16 text-center text-slate-500">暂无学生提交报告</p>;
  const readOnly = task.status !== '进行中';

  return (
    <div className="grid gap-5 sm:grid-cols-[190px_1fr]">
      <div>
        <p className="mb-2 text-xs text-slate-500">已提交 {submitted.length} 人 · 待批阅 {submitted.filter(s => s.score === null).length} 人</p>
        <div className="max-h-40 overflow-y-auto rounded-lg border border-slate-200 p-1 sm:max-h-80">
          {submitted.map(row => (
            <button key={row.id} aria-pressed={studentId === row.id} onClick={() => setStudentId(row.id)}
              className={`flex w-full items-center justify-between rounded px-3 py-2 text-sm hover:bg-blue-50 ${studentId === row.id ? 'bg-blue-50 text-blue-700' : ''}`}>
              {row.name}<span className={`text-xs ${row.score === null ? 'text-amber-700' : 'text-emerald-700'}`}>{row.score === null ? '待批阅' : `${row.score} 分`}</span>
            </button>
          ))}
        </div>
      </div>
      <form key={student.id} className="space-y-4" onSubmit={event => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        save(student.id, Number(form.get('score')), String(form.get('comment')).trim());
      }}>
        <div>
          <h3 className="font-medium">{student.name} <span className="ml-2 text-xs text-slate-500">{student.id}</span></h3>
          <p className="mt-1 text-xs text-slate-500">提交时间　{student.submitTime}</p>
        </div>
        <div className="rounded-lg bg-slate-50 p-4">
          <h4 className="mb-1 font-medium">报告内容<span className="ml-2 text-xs font-normal text-slate-500">示例</span></h4>
          <p className="text-sm leading-6 text-slate-600">{task.reportSummary ?? `完成了《${task.name}》的任务要求，按步骤记录了操作过程，复核了运行结果并整理了遇到的问题。`}</p>
        </div>
        <label className="flex items-center gap-3">评分
          <input aria-label="评分" name="score" type="number" min={0} max={100} step="0.1" required readOnly={readOnly}
            defaultValue={student.score ?? ''} className={`${field} max-w-24`} />
          <span className="text-xs text-slate-500">满分 100 分</span>
        </label>
        <label className="block">评语
          <textarea name="comment" className={`${field} mt-2 block`} rows={3} maxLength={500} readOnly={readOnly}
            defaultValue={student.comment} placeholder={readOnly ? '暂无评语' : '填写评语（选填）'} />
        </label>
        {readOnly ? <p className="text-xs text-slate-500">任务{task.status}，报告仅供查阅。</p> :
          <div className="flex justify-end"><button className={primary}>保存批阅</button></div>}
      </form>
    </div>
  );
}

function TaskData({ task }: { task: TaskItem }) {
  const rows = submissionsFor(task);
  const scores = rows.flatMap(row => row.score === null ? [] : [row.score]);
  const average = scores.length ? (scores.reduce((sum, score) => sum + score, 0) / scores.length).toFixed(1) : '—';
  const metrics = [
    ['提交人数', `${task.submittedCount} / ${task.totalCount}`],
    ['未提交', task.totalCount - task.submittedCount],
    ['已批阅', scores.length],
    ['待批阅', task.submittedCount - scores.length],
    ['平均分', average],
  ];
  return <>
    <dl className="mb-5 grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-4 sm:grid-cols-5">
      {metrics.map(([label, value]) => <div key={label}>
        <dt className="text-xs text-slate-500">{label}</dt>
        <dd className="mt-1 text-lg font-semibold tabular-nums">{value}</dd>
      </div>)}
    </dl>
    <div className="max-h-[46vh] overflow-auto">
      <table className="w-full whitespace-nowrap text-left text-sm">
        <thead className="sticky top-0 bg-white text-xs text-slate-500">
          <tr>{['学号', '姓名', '提交时间', '状态', '评分'].map(title => <th key={title} className="p-2 font-medium">{title}</th>)}</tr>
        </thead>
        <tbody>{rows.map(row => <tr key={row.id} className="border-t border-slate-100 text-slate-600">
          <td className="p-2">{row.id}</td><td className="p-2">{row.name}</td><td className="p-2">{row.submitTime}</td>
          <td className="p-2">{row.status === '待批改' ? '待批阅' : row.status === '已批改' ? '已批阅' : '未提交'}</td>
          <td className="p-2">{row.score ?? '—'}</td>
        </tr>)}</tbody>
      </table>
    </div>
  </>;
}

function TaskDialog({ task, action, close, save }: {
  task: TaskItem;
  action: Action;
  close: () => void;
  save: (updated: TaskItem, notice: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const confirm = action === '取消任务' || action === '归档';
  const title = action === '批阅报告' && task.status !== '进行中' ? '查看报告' : action;
  return (
    <dialog ref={ref} onCancel={close} aria-label={title}
      className={`m-auto max-h-[90vh] max-w-[94vw] rounded-xl bg-white text-sm text-slate-800 shadow-xl backdrop:bg-slate-900/35 ${confirm ? 'w-[460px]' : 'w-[780px]'}`}>
      <header className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
        <h2 className="text-base font-semibold">{title}</h2>
        <button aria-label="关闭" className="rounded p-1 text-slate-500 hover:bg-slate-100" onClick={close}><X size={18} /></button>
      </header>
      <div className="p-6">
        <p className="break-all font-semibold">{task.name}</p>
        <p className="mb-5 mt-1 text-xs leading-5 text-slate-500">{task.school} · {task.teacher} · {task.courseTitle} · {task.targetClass}</p>
        {action === '查看数据' && <TaskData task={task} />}
        {action === '批阅报告' && <ReportPanel task={task} submitted={submissionsFor(task).filter(row => row.submitted)}
          save={(id, score, comment) => save(gradeReport(task, id, { score, comment }), '批阅已保存')} />}
        {confirm && <>
          <p className="leading-6 text-slate-600">{action === '归档' ? '归档后，任务将移入“已归档”，保留报告和成绩供查阅。' : '取消后，任务将停止，无法恢复。已提交的报告和成绩将保留在“已取消”中。'}</p>
          <div className="mt-6 flex justify-end gap-3">
            <button className={secondary} onClick={close}>返回</button>
            <button className={action === '归档' ? primary : 'rounded-md bg-red-600 px-4 py-2 text-white hover:bg-red-700'}
              onClick={() => {
                const status = action === '归档' ? '已归档' : '已取消';
                save(closeTask(task, status), `任务${status}`);
              }}>确认{action}</button>
          </div>
        </>}
      </div>
    </dialog>
  );
}

export default function CourseTaskManagement({ store }: { store: CourseTaskStore }) {
  const { tasks, setTasks, storageError } = store;
  const [filters, setFilters] = useState(blankFilters);
  const [status, setStatus] = useState<TaskItem['status']>('进行中');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(9);
  const [panel, setPanel] = useState<{ id: string; action: Action } | null>(null);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 2500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const matched = tasks.filter(task =>
    (!filters.type || task.type === filters.type) &&
    fields.every(([key]) => task[key].toLowerCase().includes(filters[key].trim().toLowerCase()))
  );
  const filtered = matched.filter(task => task.status === status);
  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const current = Math.min(page, pages);
  const selected = tasks.find(task => task.id === panel?.id);

  function reset() {
    setFilters(blankFilters);
    setPage(1);
  }

  return (
    <div className="min-h-full text-sm text-slate-800">
      <header className="space-y-5 border-b border-slate-200 bg-white px-6 pt-5">
        <h1 className="text-xl font-semibold">课程任务管理</h1>
        <div className="flex flex-wrap items-end gap-4">
          {fields.map(([key, label]) => (
            <label key={key} className="min-w-36 flex-1">
              <span className="mb-1.5 block text-xs text-slate-600">{label}</span>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-3 text-slate-400" size={14} />
                <input type="search" aria-label={label} list={key} value={filters[key]} placeholder={label === '教师' ? '搜索教师姓名' : `搜索${label}名称`}
                  className={`${field} pl-9`} onChange={e => { setFilters({ ...filters, [key]: e.target.value }); setPage(1); }} />
                <datalist id={key}>{[...new Set(tasks.map(task => task[key]))].map(value => <option value={value} key={value} />)}</datalist>
              </div>
            </label>
          ))}
          <label className="min-w-32 flex-1">
            <span className="mb-1.5 block text-xs text-slate-600">任务类型</span>
            <select aria-label="任务类型" className={field} value={filters.type} onChange={e => { setFilters({ ...filters, type: e.target.value }); setPage(1); }}>
              <option value="">全部类型</option>
              {Object.keys(typeColor).map(type => <option key={type} value={type}>{type.slice(0, 2)}</option>)}
            </select>
          </label>
          <button className={secondary} onClick={reset}>重置</button>
        </div>
        <div className="flex gap-7 overflow-x-auto">
          {(['进行中', '已归档', '已取消'] as const).map(tab => (
            <button key={tab} aria-pressed={status === tab} onClick={() => { setStatus(tab); setPage(1); }}
              className={`whitespace-nowrap border-b-2 pb-3 hover:text-blue-600 ${status === tab ? 'border-blue-600 font-medium text-blue-600' : 'border-transparent text-slate-500'}`}>
              {tab} ({matched.filter(task => task.status === tab).length})
            </button>
          ))}
        </div>
      </header>
      {storageError && <p role="alert" className="px-6 pt-4 text-amber-700">浏览器无法保存任务，更改仅在当前页面有效。</p>}
      <section aria-label="课程任务列表" className="personal-teaching-grid grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-5 p-6 xl:grid-cols-3">
        {filtered.slice((current - 1) * size, current * size).map(task =>
          <article key={task.id} className="personal-teaching-card min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <header className="personal-teaching-card-heading flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <h2 className="truncate font-semibold" title={task.name}>{task.name}</h2>
              <span className={`shrink-0 rounded px-2 py-1 text-xs ${typeColor[task.type]}`}>{task.type}</span>
            </header>
            <div className="flex items-center justify-between gap-3 py-4">
              <dl className="personal-teaching-card-meta grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 text-xs text-slate-500 [&_dd]:truncate [&_dd]:text-slate-700">
                <dt>学校</dt><dd>{task.school}</dd>
                <dt>教师</dt><dd>{task.teacher}</dd>
                <dt>课程</dt><dd title={task.courseTitle}>{task.courseTitle}</dd>
                <dt>班级</dt><dd>{task.targetClass}</dd>
                <dt>下发时间</dt><dd title={task.dispatchTime}>{task.dispatchTime}</dd>
                {task.timeType === 'deadline' ? <><dt>截止时间</dt><dd>{task.deadline}</dd></> : <><dt>任务时长</dt><dd>{task.duration} 分钟</dd></>}
              </dl>
              <div className="shrink-0"><SubmissionProgress submitted={task.submittedCount} total={task.totalCount} /></div>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-100 pt-3 text-xs [&_button:hover]:underline">
              <button className="text-blue-600" onClick={() => setPanel({ id: task.id, action: '批阅报告' })}>{status === '进行中' ? '批阅报告' : '查看报告'}</button>
              <button className="text-blue-600" onClick={() => setPanel({ id: task.id, action: '查看数据' })}>查看数据</button>
              {status === '进行中' && <>
                <button className="ml-auto text-slate-600" onClick={() => setPanel({ id: task.id, action: '归档' })}>归档</button>
                <button className="text-red-600" onClick={() => setPanel({ id: task.id, action: '取消任务' })}>取消任务</button>
              </>}
            </div>
          </article>
        )}
        {!filtered.length && <div className="col-span-full rounded-xl border border-slate-200 bg-white py-20 text-center text-slate-500">
          <FileText size={36} className="mx-auto mb-3 text-slate-300" />暂无符合条件的课程任务
        </div>}
      </section>
      <footer className="flex flex-wrap items-center justify-end gap-3 px-6 pb-6 text-xs text-slate-600">
        共 {filtered.length} 条
        <select aria-label="每页条数" className="rounded border border-slate-200 bg-white p-1.5" value={size} onChange={e => { setSize(Number(e.target.value)); setPage(1); }}>
          {[9, 18, 30].map(n => <option key={n} value={n}>{n} 条/页</option>)}
        </select>
        <button aria-label="上一页" disabled={current <= 1} className="rounded border border-slate-200 bg-white p-1.5 disabled:opacity-40" onClick={() => setPage(current - 1)}><ChevronLeft size={14} /></button>
        {current} / {pages}
        <button aria-label="下一页" disabled={current >= pages} className="rounded border border-slate-200 bg-white p-1.5 disabled:opacity-40" onClick={() => setPage(current + 1)}><ChevronRight size={14} /></button>
      </footer>
      {panel && selected && <TaskDialog task={selected} action={panel.action} close={() => setPanel(null)}
        save={(updated, message) => {
          setTasks(previous => previous.map(task => task.id === updated.id ? updated : task));
          setPanel(null);
          setNotice(message);
        }} />}
      {notice && <div role="status" className="fixed left-1/2 top-20 z-50 -translate-x-1/2 rounded-md bg-slate-800 px-4 py-2 text-white shadow-lg">{notice}</div>}
    </div>
  );
}
