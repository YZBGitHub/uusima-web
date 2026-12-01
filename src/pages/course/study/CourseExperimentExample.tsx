import React, { useState } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, Code2, Download, FileText, FlaskConical, Play, RotateCcw, Terminal } from 'lucide-react';
import type { AiCourseTask } from '../TeacherCourseManagement/aiCourseModel';
import AiCourseTaskContent from '../TeacherCourseManagement/AiCourseTaskContent';
import { createCourseExampleTask } from '../../../data/courseStudyExamples';
import { analyzeCourseCsv, courseLabResultsCsv, parseCourseCsv, type CourseLabResult } from './courseStudyLab';

interface Props { task: AiCourseTask; courseTitle: string; withinEnvironment?: boolean }
const number = (value: number) => Math.abs(value) >= 1e9 ? value.toExponential(2) : new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 }).format(value);

export default function CourseExperimentExample({ task, courseTitle, withinEnvironment = false }: Props) {
  const usesExample = !task.lab;
  const example = usesExample ? createCourseExampleTask('experiment', task.id, task.title) : task;
  const config = example.lab!;
  const [activeTab, setActiveTab] = useState<'guide' | 'workbench'>(withinEnvironment ? 'workbench' : 'guide');
  const [environmentOpen, setEnvironmentOpen] = useState(withinEnvironment);
  const [dataset, setDataset] = useState(config.dataset);
  const [labelColumn, setLabelColumn] = useState(config.labelColumn);
  const [valueColumn, setValueColumn] = useState(config.valueColumn);
  const [result, setResult] = useState<CourseLabResult | null>(null);
  const [error, setError] = useState('');
  let headers: string[] = [];
  try { headers = parseCourseCsv(dataset).headers; } catch { /* The Run action shows a complete format error after editing. */ }

  const enter = () => { setEnvironmentOpen(true); setActiveTab('workbench'); };
  const run = () => {
    setError('');
    try { setResult(analyzeCourseCsv(dataset, labelColumn, valueColumn)); }
    catch (caught) { setResult(null); setError(caught instanceof Error ? caught.message : '数据分析失败，请检查输入。'); }
  };
  const reset = () => {
    setDataset(config.dataset); setLabelColumn(config.labelColumn); setValueColumn(config.valueColumn);
    setResult(null); setError('');
  };
  const download = () => {
    if (!result) return;
    const url = URL.createObjectURL(new Blob(['\uFEFF', courseLabResultsCsv(result)], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url; link.download = '课程实验-数据分析结果.csv'; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const entryCard = <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
    <div className="flex items-start gap-3"><div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-500"><Terminal size={25} /></div><div className="flex-1"><h3 className="text-sm font-semibold text-slate-700">浏览器数据分析实验</h3><p className="mt-1 text-[11px] leading-6 text-slate-400">编辑 CSV 数据，完成缺失值清洗、统计汇总和可视化。计算在当前浏览器中完成。</p></div></div>
    <div className="mt-4 flex flex-wrap items-center gap-2 text-[10px] text-slate-400"><span className="rounded bg-slate-100 px-2 py-1">无需安装</span><span className="rounded bg-slate-100 px-2 py-1">可编辑数据</span><span className="rounded bg-slate-100 px-2 py-1">即时查看结果</span></div>
    <button onClick={enter} className="mt-5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-500 px-4 py-2.5 text-xs font-medium text-white hover:bg-blue-600">进入实验环境<ArrowRight size={14} /></button>
  </div>;

  const magnitude = result ? Math.max(1, ...result.groups.map(group => Math.abs(group.total))) : 1;
  const minimum = result ? Math.min(0, ...result.groups.map(group => group.total / magnitude)) : 0;
  const maximum = result ? Math.max(0, ...result.groups.map(group => group.total / magnitude)) : 1;
  const chartX = (value: number) => 130 + (value / magnitude - minimum) / (maximum - minimum || 1) * 410;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#f4f6f9]" data-testid="course-experiment-example">
      {!withinEnvironment && <header className="shrink-0 border-b border-slate-200 bg-white px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700"><FlaskConical size={17} className="text-blue-500" /><span className="min-w-0 flex-1 truncate">{task.title}</span>{(usesExample || task.isExample) && <span className="shrink-0 rounded bg-amber-50 px-2 py-1 text-[10px] font-normal text-amber-600">示例实验</span>}</div>
        <p className="mt-1.5 truncate text-[10px] text-slate-400">{courseTitle} · 数据清洗与可视化</p>
      </header>}
      {!withinEnvironment && <div className="flex h-10 shrink-0 items-stretch gap-5 border-b border-slate-200 bg-white px-4" role="tablist" aria-label="实验内容">
        <button role="tab" aria-selected={activeTab === 'guide'} onClick={() => setActiveTab('guide')} className={`flex items-center gap-1.5 border-b-2 text-xs ${activeTab === 'guide' ? 'border-blue-500 font-semibold text-blue-500' : 'border-transparent text-slate-500'}`}><FileText size={13} />实训指导</button>
        <button role="tab" aria-selected={activeTab === 'workbench'} onClick={() => setActiveTab('workbench')} className={`flex items-center gap-1.5 border-b-2 text-xs ${activeTab === 'workbench' ? 'border-blue-500 font-semibold text-blue-500' : 'border-transparent text-slate-500'}`}><Terminal size={13} />实验工作台</button>
        {environmentOpen && <span className="ml-auto flex items-center gap-1.5 text-[10px] text-emerald-500"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />环境已就绪</span>}
      </div>}
      <div className="min-h-0 flex-1 overflow-y-auto p-4 space-y-4" role="tabpanel">
        {activeTab === 'guide' ? <>
          {usesExample && <p className="rounded-lg border border-blue-100 bg-blue-50/70 px-3 py-2 text-[11px] leading-6 text-blue-600">当前步骤尚未配置实验数据，以下提供销售数据分析配套示例，可修改数据并运行验证。</p>}
          <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"><AiCourseTaskContent content={task.content.trim() || example.content} /></article>
          {entryCard}
        </> : !environmentOpen ? entryCard : <>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5"><span className="flex items-center gap-1.5 text-xs font-semibold text-slate-600"><Terminal size={14} className="text-blue-500" />数据分析工作台</span><div className="flex items-center gap-2"><button onClick={reset} className="flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-[11px] text-slate-500 hover:bg-slate-50"><RotateCcw size={12} />重置</button><button onClick={run} className="flex items-center gap-1 rounded-md bg-blue-500 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-blue-600"><Play size={12} />运行分析</button></div></div>
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2.5 text-xs font-medium text-slate-600"><span>输入数据 · dataset.csv</span><span className="text-[10px] font-normal text-slate-400">最多 500 行</span></div>
            <textarea aria-label="实验 CSV 数据" value={dataset} onChange={event => { setDataset(event.target.value); setResult(null); setError(''); }} spellCheck={false} className="min-h-48 w-full resize-y bg-slate-900 p-4 font-mono text-xs leading-6 text-slate-100 outline-none focus:ring-2 focus:ring-inset focus:ring-blue-400" />
            <div className="grid grid-cols-2 gap-3 p-4">
              <label className="text-[11px] text-slate-500">分类列<select aria-label="选择分类列" value={labelColumn} onChange={event => { setLabelColumn(event.target.value); setResult(null); setError(''); }} className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-700 outline-none focus:border-blue-400">{Array.from(new Set([labelColumn, ...headers])).map(header => <option key={header} value={header}>{header || '请选择'}</option>)}</select></label>
              <label className="text-[11px] text-slate-500">数值列<select aria-label="选择数值列" value={valueColumn} onChange={event => { setValueColumn(event.target.value); setResult(null); setError(''); }} className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-700 outline-none focus:border-blue-400">{Array.from(new Set([valueColumn, ...headers])).map(header => <option key={header} value={header}>{header || '请选择'}</option>)}</select></label>
            </div>
            <p className="border-t border-slate-100 px-4 py-2.5 text-[10px] leading-5 text-slate-400">处理规则：移除分类或数值为空的记录，校验数值，再计算汇总与分类合计。</p>
          </section>
          <details className="overflow-hidden rounded-xl border border-slate-200 bg-white"><summary className="flex cursor-pointer items-center gap-2 px-4 py-3 text-xs font-medium text-slate-600"><Code2 size={14} className="text-blue-500" />Python 参考代码（阅读）</summary><p className="px-4 pb-3 text-[10px] leading-5 text-slate-400">以下代码展示同类处理方法；上方“运行分析”使用浏览器内置的数据计算。</p><pre className="overflow-x-auto bg-slate-900 p-4 font-mono text-xs leading-6 text-slate-100"><code>{config.code}</code></pre></details>
          {error && <p role="alert" className="flex items-start gap-2 rounded-lg border border-red-100 bg-red-50 p-3 text-xs leading-6 text-red-600"><AlertCircle size={15} className="mt-1 shrink-0" />{error}</p>}
          {result ? <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs" aria-live="polite">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-emerald-50/50 px-4 py-3"><span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600"><CheckCircle2 size={14} />分析完成</span><button onClick={download} className="flex items-center gap-1 text-[11px] text-blue-500 hover:text-blue-700"><Download size={12} />导出结果 CSV</button></div>
            <div className="p-4 space-y-4">
              <p className="text-[11px] leading-6 text-slate-500">读取 {result.totalRows} 条记录，保留 {result.validRows} 条，移除 {result.removedRows} 条缺失记录（分类缺失 {result.missingLabels} 条，数值缺失 {result.missingValues} 条）。</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[{ label: '数值合计', value: result.sum }, { label: '平均值', value: result.mean }, { label: '最小值', value: result.min }, { label: '最大值', value: result.max }].map(item => <div key={item.label} className="rounded-lg border border-slate-100 bg-slate-50 p-3"><p className="text-[10px] text-slate-400">{item.label}</p><p className="mt-1 text-base font-semibold text-slate-700 tabular-nums">{number(item.value)}</p></div>)}</div>
              <div><h4 className="mb-3 text-xs font-semibold text-slate-600">按 {labelColumn} 分组汇总</h4><div className="max-h-72 overflow-auto rounded-lg border border-slate-100 bg-slate-50/50 p-2"><svg role="img" aria-label="分类汇总柱状图" viewBox={`0 0 600 ${result.groups.length * 34 + 20}`} className="w-full" style={{ minWidth: 360 }}><line x1={chartX(0)} y1={4} x2={chartX(0)} y2={result.groups.length * 34 + 8} stroke="#cbd5e1" />{result.groups.map((group, index) => <g key={group.label}><text x={4} y={index * 34 + 25} fontSize={11} fill="#64748b">{group.label.length > 16 ? `${group.label.slice(0, 15)}…` : group.label}</text><rect x={Math.min(chartX(0), chartX(group.total))} y={index * 34 + 10} width={Math.max(1, Math.abs(chartX(group.total) - chartX(0)))} height={21} rx={4} fill={group.total < 0 ? '#f87171' : '#60a5fa'} /><text x={Math.min(570, chartX(group.total) + 6)} y={index * 34 + 25} fontSize={10} fill="#475569">{number(group.total)}</text></g>)}</svg></div></div>
              <div className="max-h-64 overflow-auto rounded-lg border border-slate-100"><table className="w-full text-left text-[11px]"><thead className="bg-slate-50 text-slate-400"><tr><th className="px-3 py-2 font-medium">分类</th><th className="px-3 py-2 font-medium">有效记录</th><th className="px-3 py-2 font-medium">合计</th><th className="px-3 py-2 font-medium">均值</th></tr></thead><tbody className="divide-y divide-slate-100 text-slate-600">{result.groups.map(group => <tr key={group.label}><td className="max-w-36 break-words px-3 py-2">{group.label}</td><td className="px-3 py-2 tabular-nums">{group.count}</td><td className="px-3 py-2 tabular-nums">{number(group.total)}</td><td className="px-3 py-2 tabular-nums">{number(group.average)}</td></tr>)}</tbody></table></div>
            </div>
          </section> : !error && <div className="rounded-xl border border-dashed border-slate-200 bg-white p-6 text-center"><Terminal size={22} className="mx-auto mb-3 text-slate-300" /><p className="text-xs text-slate-400">修改输入数据后，点击“运行分析”查看真实计算结果。</p></div>}
        </>}
      </div>
    </div>
  );
}
