import React, { useEffect, useRef, useState } from 'react';
import { Box, ChevronLeft, ChevronRight, Plus, Search, X } from 'lucide-react';
import {
  applyAction, availableActions, getExecution, minute, samplePlans, statuses, tasks, validatePlan,
  type Action, type Plan, type Status,
} from './labPrestart';

const storageKey = 'uusima.lab-prestart.v1';
const pageSize = 10;
const button = 'inline-flex items-center justify-center gap-1.5 rounded-md px-4 py-2 text-sm font-medium text-white';
const primary = `${button} bg-blue-600 hover:bg-blue-700`;
const secondary = 'rounded-md border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50';
const input = 'w-full min-w-0 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100';
const colors: Record<Status, string> = {
  待执行: 'bg-amber-50 text-amber-700',
  预启动中: 'bg-blue-50 text-blue-700',
  已就绪: 'bg-emerald-50 text-emerald-700',
  部分失败: 'bg-red-50 text-red-600',
  已释放: 'bg-slate-100 text-slate-600',
  已取消: 'bg-slate-100 text-slate-500',
};

function localTime(time: number) {
  const date = new Date(time);
  return new Date(time - date.getTimezoneOffset() * minute).toISOString().slice(0, 16);
}

function formatTime(time: number) {
  return localTime(time).replace('T', ' ');
}

function Badge({ status }: { status: Status }) {
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${colors[status]}`}>
    <span className="size-1.5 rounded-full bg-current" />{status}
  </span>;
}

function Modal({ title, children, close }: { title: string; children: React.ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={close}
      className="m-auto max-h-[92vh] w-[560px] max-w-[94vw] rounded-xl bg-white text-slate-800 shadow-xl backdrop:bg-slate-900/35">
      <header className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
        <h2 className="text-base font-semibold">{title}</h2>
        <button onClick={close} aria-label="关闭" className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X size={18} /></button>
      </header>
      {children}
    </dialog>
  );
}

const footer = 'flex justify-end gap-3 border-t border-slate-100 px-6 py-4';

function CreatePlan({ save, close }: { save: (plan: Plan) => void; close: () => void }) {
  const [school, setSchool] = useState('');
  const [course, setCourse] = useState('');
  const [teacher, setTeacher] = useState('');
  const [taskId, setTaskId] = useState('');
  const [error, setError] = useState('');
  const [base] = useState(Date.now);
  // 仅手动选择的范围限制候选任务，直接选任务时允许跨学校改选。
  const schoolTasks = tasks.filter(t => !school || t.school === school);
  const courseTasks = schoolTasks.filter(t => !course || t.course === course);
  const options = courseTasks.filter(t => !teacher || t.teacher === teacher);
  const selected = options.find(t => t.id === taskId);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return setError('请选择关联任务');
    const data = new FormData(event.currentTarget);
    const plan: Plan = {
      id: crypto.randomUUID(),
      name: String(data.get('name')).trim(),
      task: selected,
      start: Date.parse(String(data.get('start'))),
      release: Date.parse(String(data.get('release'))),
    };
    const issue = validatePlan(plan, Date.now());
    if (issue) return setError(issue);
    save(plan);
  }

  return (
    <Modal title="新建预启动计划" close={close}>
      <form onSubmit={submit} onChange={() => setError('')}>
        <div className="space-y-4 px-6 py-5 text-sm">
          <label className="block space-y-2">
            <span>计划名称</span>
            <input name="name" className={input} required maxLength={80} placeholder="如 2027年人工智能训练师认证考试" />
          </label>
          <fieldset className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <legend className="mb-2">适用范围</legend>
            {[
              { label: '学校', value: selected?.school ?? school, choices: tasks.map(t => t.school),
                change: (value: string) => { setSchool(value); setCourse(''); setTeacher(''); } },
              { label: '课程', value: selected?.course ?? course, choices: schoolTasks.map(t => t.course),
                change: (value: string) => { setCourse(value); setTeacher(''); } },
              { label: '关联教师', value: selected?.teacher ?? teacher, choices: courseTasks.map(t => t.teacher),
                change: setTeacher },
            ].map(({ label, value, choices, change }) => (
              <label key={label} className="min-w-0 space-y-1.5">
                <span className="block text-xs text-slate-500">{label}</span>
                <select aria-label={label} className={input} value={value} onChange={e => {
                  change(e.target.value);
                  setTaskId('');
                }}>
                  <option value="">全部{label === '关联教师' ? '教师' : label}</option>
                  {[...new Set(choices)].map(choice => <option key={choice}>{choice}</option>)}
                </select>
              </label>
            ))}
          </fieldset>
          <label className="block space-y-2">
            <span>关联任务</span>
            <select aria-label="关联任务" className={input} value={taskId} required onChange={e => setTaskId(e.target.value)}>
              <option value="">请选择考试或实训任务</option>
              {options.map(t => <option key={t.id} value={t.id}>【{t.type}】{t.name}</option>)}
            </select>
          </label>
          {selected && <div className="flex items-center gap-2 rounded-md bg-blue-50 px-3 py-2 text-xs text-blue-700">
            <Box size={15} />关联实验环境：{selected.environment}
          </div>}
          <div className="space-y-3 border-t border-slate-100 pt-4">
            {([['start', '预启动时间', 30], ['release', '环境释放时间', 180]] as const).map(([key, label, offset]) =>
              <label key={key} className="flex items-center gap-4">
                <span className="w-24 shrink-0">{label}</span>
                <input className={input} name={key} type="datetime-local" required defaultValue={localTime(base + offset * minute)} />
              </label>
            )}
            <p className="text-xs text-slate-500">按本地时间启动容器，环境将在释放时间自动回收。</p>
          </div>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        </div>
        <div className={footer}>
          <button type="button" onClick={close} className={secondary}>取消</button>
          <button type="submit" className={primary}>创建计划</button>
        </div>
      </form>
    </Modal>
  );
}

type Execution = ReturnType<typeof getExecution>;

function Results({ execution, total }: { execution: Execution; total: number }) {
  const { success, failed, pending, ready, status } = execution;
  return (
    <div className="min-w-36 text-xs tabular-nums">
      {status !== '已取消' && <div className="mb-2 flex h-1 overflow-hidden rounded bg-slate-100">
        <div className={status === '已释放' ? 'bg-slate-300' : 'bg-emerald-500'} style={{ width: `${100 * success / total}%` }} />
        <div className="bg-red-500" style={{ width: `${100 * failed / total}%` }} />
      </div>}
      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 whitespace-nowrap text-slate-500">
        <span>成功 <b className="font-medium text-slate-800">{success}</b></span>
        <span>失败 <b className={failed ? 'text-red-600' : 'font-medium text-slate-800'}>{failed}</b></span>
        <span>待启动 <b className="font-medium text-slate-800">{pending}</b></span>
        <span>已就绪 <b className={ready ? 'text-emerald-700' : 'font-medium text-slate-800'}>{ready}</b></span>
      </div>
    </div>
  );
}

function Details({ plan, execution, close }: { plan: Plan; execution: Execution; close: () => void }) {
  const { task } = plan;
  return (
    <Modal title="预启动计划详情" close={close}>
      <div className="space-y-5 px-6 py-5 text-sm">
        <div className="flex items-start justify-between gap-3">
          <h3 className="break-all text-base font-semibold">{plan.name}</h3>
          <Badge status={execution.status} />
        </div>
        <dl className="grid grid-cols-[7rem_1fr] gap-y-3 text-slate-500 [&_dd]:text-slate-800">
          <dt>关联任务</dt><dd>{task.name}（{task.type}）</dd>
          <dt>适用范围</dt><dd>{task.school} / {task.course}</dd>
          <dt>关联教师</dt><dd>{task.teacher}</dd>
          <dt>实验环境</dt><dd>{task.environment}</dd>
          <dt>预启动时间</dt><dd>{formatTime(plan.start)}</dd>
          <dt>环境释放时间</dt><dd>{formatTime(plan.release)}</dd>
          {plan.cancelledAt && <><dt>取消时间</dt><dd>{formatTime(plan.cancelledAt)}</dd></>}
          {execution.status !== '待执行' && execution.status !== '已取消' &&
            <><dt>实际启动时间</dt><dd>{formatTime(plan.startedAt ?? plan.start)}</dd></>}
          {execution.status === '已释放' && <><dt>实际释放时间</dt><dd>{formatTime(plan.releasedAt ?? plan.release)}</dd></>}
        </dl>
        <div className="space-y-3 rounded-lg border border-slate-200 p-4">
          <h3 className="font-medium">执行结果</h3>
          <Results execution={execution} total={task.count} />
          <p className="text-xs text-slate-500">成功数累计已启动的环境，已就绪数仅统计当前可用的环境。</p>
        </div>
      </div>
      <div className={footer}><button onClick={close} className={secondary}>关闭</button></div>
    </Modal>
  );
}

const prompts: Record<Action, string> = {
  立即执行: '将提前启动全部实验环境，原定释放时间保持不变。',
  取消计划: '取消后将不再按计划启动实验环境。',
  释放环境: '将停止启动并回收本计划的所有环境，正在使用的实验会中断。',
};

function loadPlans(): Plan[] {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      const plans = JSON.parse(saved);
      if (Array.isArray(plans) && plans.every(p => p?.task?.count > 0 && [p.start, p.release].every(Number.isFinite))) {
        // 保留旧计划及其执行记录，按任务补全教师并移除旧时间字段。
        return plans.map(({ ready, task, ...plan }) => ({
          ...plan,
          task: { ...task, teacher: task.teacher || tasks.find(t => t.id === task.id)?.teacher || '未关联' },
        }));
      }
    }
  } catch {
    // 浏览器禁用存储时仍可在当前页面演示。
  }
  return samplePlans(Date.now());
}

type Panel = { type: '新建' } | { type: '查看详情' | Action; id: string };

export default function LabPrestartManagement() {
  const [plans, setPlans] = useState(loadPlans);
  const [storageError, setStorageError] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Status | '全部'>('全部');
  const [page, setPage] = useState(1);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(plans));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [plans]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 2500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const keyword = query.trim().toLowerCase();
  const rows = plans.filter(({ name, task }) =>
    [name, task.name, task.school, task.course, task.teacher].some(value => value.toLowerCase().includes(keyword))
  ).map(plan => ({ plan, execution: getExecution(plan, now) }));
  const filtered = filter === '全部' ? rows : rows.filter(row => row.execution.status === filter);
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pages);
  const selected = panel && 'id' in panel ? plans.find(p => p.id === panel.id) : undefined;
  const action = panel && panel.type !== '新建' && panel.type !== '查看详情' ? panel.type : null;

  function resetFilters() {
    setPage(1);
    setQuery('');
    setFilter('全部');
  }

  function close() {
    setPanel(null);
  }

  function save(plan: Plan) {
    setPlans([plan, ...plans]);
    resetFilters();
    close();
    setNotice('预启动计划已创建');
  }

  function confirm(plan: Plan, action: Action) {
    const time = Date.now();
    const updated = applyAction(plan, action, time);
    if (updated === plan) {
      setNotice('计划状态已变化，请查看最新执行结果');
    } else {
      setPlans(plans.map(p => p.id === plan.id ? updated : p));
      setNotice({ 立即执行: '已开始预启动', 取消计划: '计划已取消', 释放环境: '环境已释放' }[action]);
    }
    setNow(time);
    close();
  }

  return (
    <div className="space-y-5 p-5 text-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">实验环境预启动管理</h1>
          <p className="mt-1.5 text-xs text-slate-500">为考试和实训任务提前准备实验环境，到期自动释放。当前为本地模拟。</p>
        </div>
        <button className={primary} onClick={() => setPanel({ type: '新建' })}><Plus size={16} />新建预启动计划</button>
      </div>
      {storageError && <p role="alert" className="text-amber-700">浏览器无法保存计划，离开页面后本次更改将丢失。</p>}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5">
          <h2 className="text-base font-semibold">预启动计划列表</h2>
          <label className="relative w-72 max-w-full">
            <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
            <input type="search" aria-label="搜索计划" className={`${input} pl-9 text-xs`} placeholder="搜索计划、任务、学校、课程或教师"
              value={query} onChange={e => { setQuery(e.target.value); setPage(1); }} />
          </label>
        </div>
        <div className="flex gap-6 overflow-x-auto px-5 pt-2" role="group" aria-label="执行状态">
          {(['全部', ...statuses] as const).map(status => {
            const count = status === '全部' ? rows.length : rows.filter(row => row.execution.status === status).length;
            return <button key={status} aria-pressed={filter === status}
              onClick={() => { setFilter(status); setPage(1); }}
              className={`flex shrink-0 items-center gap-1.5 border-b-2 py-3 text-[13px] hover:text-blue-600 ${filter === status ? 'border-blue-600 font-medium text-blue-600' : 'border-transparent text-slate-500'}`}>
              {status}<span className={`rounded px-1.5 text-xs ${filter === status ? 'bg-blue-50' : 'bg-slate-100'}`}>{count}</span>
            </button>;
          })}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-xs text-slate-600">
            <thead className="border-y border-slate-100 bg-slate-50 text-slate-500">
              <tr>{['计划名称 / 关联任务', '适用范围', '时间安排', '执行状态', '执行结果', '操作'].map(label =>
                <th key={label} className="whitespace-nowrap px-3 py-3 font-medium first:pl-5 last:pr-5">{label}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.slice((current - 1) * pageSize, current * pageSize).map(({ plan, execution }) =>
                <tr key={plan.id} className="hover:bg-slate-50/60">
                  <td className="max-w-64 min-w-44 py-4 pl-5 pr-3">
                    <p className="break-all text-[13px] font-medium leading-5 text-slate-900">{plan.name}</p>
                    <p className="mt-1.5 leading-5 text-slate-500">{plan.task.type} · {plan.task.name}</p>
                  </td>
                  <td className="min-w-32 px-3 py-4 leading-5">
                    <p className="text-slate-800">{plan.task.school} · {plan.task.teacher}</p>
                    <p className="mt-1.5 text-slate-500">{plan.task.course}</p>
                  </td>
                  <td className="whitespace-nowrap px-3 py-4 leading-5 tabular-nums">
                    <div><span className="mr-2 text-slate-500">启动</span>{formatTime(plan.start)}</div>
                    <div><span className="mr-2 text-slate-500">释放</span>{formatTime(plan.release)}</div>
                  </td>
                  <td className="px-3 py-4"><Badge status={execution.status} /></td>
                  <td className="px-3 py-4"><Results execution={execution} total={plan.task.count} /></td>
                  <td className="py-4 pl-3 pr-5">
                    <div className="flex min-w-28 max-w-44 flex-wrap gap-x-3 gap-y-2 whitespace-nowrap">
                      <button className="text-blue-600 hover:underline" onClick={() => setPanel({ type: '查看详情', id: plan.id })}>查看详情</button>
                      {availableActions(execution.status).map(action =>
                        <button key={action} className={action === '立即执行' ? 'text-blue-600 hover:underline' : 'text-red-600 hover:underline'}
                          onClick={() => setPanel({ type: action, id: plan.id })}>{action}</button>)}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          {!filtered.length && <div className="py-16 text-center text-slate-500">
            暂无匹配的预启动计划<button onClick={resetFilters} className="ml-3 text-blue-600 hover:underline">重置筛选</button>
          </div>}
        </div>
        <div className="flex items-center justify-end gap-3 border-t border-slate-100 px-5 py-4 text-xs text-slate-500">
          共 {filtered.length} 条
          {pages > 1 && <>
            <button aria-label="上一页" disabled={current === 1} className="rounded border border-slate-200 p-1 disabled:opacity-40" onClick={() => setPage(current - 1)}><ChevronLeft size={15} /></button>
            {current} / {pages}
            <button aria-label="下一页" disabled={current === pages} className="rounded border border-slate-200 p-1 disabled:opacity-40" onClick={() => setPage(current + 1)}><ChevronRight size={15} /></button>
          </>}
        </div>
      </section>
      {notice && <div role="status" className="fixed left-1/2 top-20 z-50 -translate-x-1/2 rounded-md bg-slate-800 px-4 py-2 text-white shadow-lg">{notice}</div>}
      {panel?.type === '新建' && <CreatePlan save={save} close={close} />}
      {panel?.type === '查看详情' && selected && <Details plan={selected} execution={getExecution(selected, now)} close={close} />}
      {action && selected &&
        <Modal title={action} close={close}>
          <div className="space-y-2 px-6 py-5">
            <p className="break-all font-medium">{selected.name}</p>
            <p className="text-slate-600">{prompts[action]}</p>
          </div>
          <div className={footer}>
            <button className={secondary} onClick={close}>返回</button>
            <button className={action === '立即执行' ? primary : `${button} bg-red-600 hover:bg-red-700`}
              onClick={() => confirm(selected, action)}>确认{action}</button>
          </div>
        </Modal>}
    </div>
  );
}
