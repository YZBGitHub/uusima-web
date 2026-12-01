import React, { useRef, useState } from 'react';
import { AlertCircle, Check, CheckCircle2, ChevronLeft, ChevronRight, ClipboardCheck, RotateCcw } from 'lucide-react';
import type { AiCourseTask } from '../TeacherCourseManagement/aiCourseModel';
import AiCourseTaskContent from '../TeacherCourseManagement/AiCourseTaskContent';
import { createCourseExampleTask } from '../../../data/courseStudyExamples';
import { gradeCourseQuestions } from './courseExerciseGrading';

interface Props { task: AiCourseTask; courseTitle: string }

export default function CourseExerciseExample({ task, courseTitle }: Props) {
  const usesExample = !task.questions?.length;
  const example = usesExample ? createCourseExampleTask('exercise', task.id, task.title) : task;
  const questions = example.questions || [];
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const questionHeading = useRef<HTMLHeadingElement>(null);
  const question = questions[currentIndex] || questions[0];
  const { answeredCount, correctCount, score, unansweredIds } = gradeCourseQuestions(questions, answers);

  const submit = () => {
    const firstUnanswered = questions.findIndex(item => item.id === unansweredIds[0]);
    if (firstUnanswered >= 0) {
      setError(`还有 ${questions.length - answeredCount} 题未作答，请完成全部题目后查看结果。`);
      setCurrentIndex(firstUnanswered);
      questionHeading.current?.focus();
      return;
    }
    setError('');
    setSubmitted(true);
  };
  const retry = () => { setAnswers({}); setSubmitted(false); setError(''); setCurrentIndex(0); };
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#f5f7fa]" data-testid="course-exercise-example">
      <header className="shrink-0 border-b border-slate-200 bg-white px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700"><ClipboardCheck size={17} className="text-blue-500" /><span className="min-w-0 flex-1 truncate">{task.title}</span>{(usesExample || task.isExample) && <span className="shrink-0 rounded bg-amber-50 px-2 py-1 text-[10px] font-normal text-amber-600">示例练习</span>}</div>
        <p className="mt-1.5 truncate text-[10px] text-slate-400">{courseTitle} · {questions.length} 道单选题 · 本地练习</p>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto p-4 space-y-4">
        {usesExample && <p className="rounded-lg border border-blue-100 bg-blue-50/70 px-3 py-2 text-[11px] leading-6 text-blue-600">当前步骤尚未配置题目，以下以销售数据清洗与统计为例演示作答流程。</p>}
        {task.content.trim() && <details className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-600"><summary className="cursor-pointer font-medium">学习要求与任务说明</summary><div className="mt-3"><AiCourseTaskContent content={task.content} /></div></details>}
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs"><h3 className="font-semibold text-slate-700">答题卡</h3><span className="text-slate-400">已作答 {answeredCount} / {questions.length}</span></div>
          <div className="mt-3 flex flex-wrap gap-2">
            {questions.map((item, index) => {
              const answered = answers[item.id] !== undefined;
              const correct = answers[item.id] === item.answerIndex;
              return <button key={item.id} type="button" aria-label={`跳转第 ${index + 1} 题`} aria-current={index === currentIndex ? 'step' : undefined} onClick={() => setCurrentIndex(index)} className={`flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-medium transition-colors ${index === currentIndex ? 'ring-2 ring-blue-100' : ''} ${submitted ? correct ? 'border-emerald-200 bg-emerald-50 text-emerald-600' : 'border-red-200 bg-red-50 text-red-500' : answered ? 'border-blue-500 bg-blue-500 text-white' : 'border-slate-200 bg-white text-slate-500 hover:border-blue-300'}`}>{index + 1}</button>;
            })}
          </div>
        </section>
        {submitted && <section aria-live="polite" className="flex flex-wrap items-center gap-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4"><div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-4 border-emerald-200 bg-white text-lg font-bold text-emerald-600">{score}</div><div className="flex-1"><h3 className="text-sm font-semibold text-slate-700">练习结果已生成</h3><p className="mt-1 text-[11px] leading-6 text-slate-500">答对 {correctCount} / {questions.length} 题，得分 {score} / 100。可逐题查看答案和解析。</p><p className="text-[10px] text-slate-400">此结果仅用于当前练习预览。</p></div><button onClick={retry} className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs text-emerald-600 hover:bg-emerald-100"><RotateCcw size={13} />重新练习</button></section>}
        {question ? <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs">
          <div className="mb-3 flex items-center gap-2"><span className="rounded bg-blue-50 px-2 py-1 text-[10px] font-medium text-blue-600">单选题</span><span className="text-[10px] text-slate-400">第 {currentIndex + 1} 题 / 共 {questions.length} 题</span></div>
          <h3 ref={questionHeading} tabIndex={-1} className="text-sm font-semibold leading-7 text-slate-700 outline-none">{question.prompt}</h3>
          <fieldset disabled={submitted} className="mt-5 space-y-2.5"><legend className="sr-only">选择第 {currentIndex + 1} 题的答案</legend>{question.options.map((option, optionIndex) => {
            const chosen = answers[question.id] === optionIndex;
            const correct = submitted && optionIndex === question.answerIndex;
            const wrong = submitted && chosen && !correct;
            return <label key={optionIndex} className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-3 text-xs leading-6 transition-colors ${correct ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : wrong ? 'border-red-300 bg-red-50 text-red-600' : chosen ? 'border-blue-400 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'} ${submitted ? 'cursor-default' : ''}`}><input type="radio" name={`exercise-${task.id}-${question.id}`} value={optionIndex} checked={chosen} onChange={() => { setAnswers(previous => ({ ...previous, [question.id]: optionIndex })); setError(''); }} className="mt-1.5 h-3.5 w-3.5 shrink-0 accent-blue-600" /><span className="font-medium">{letters[optionIndex]}.</span><span className="min-w-0 flex-1">{option}</span>{correct && <Check size={14} className="mt-1.5 shrink-0" />}</label>;
          })}</fieldset>
          {submitted && <div className="mt-5 rounded-lg border border-emerald-100 bg-emerald-50/60 p-3 text-xs leading-7 text-slate-600"><p className="flex items-center gap-1.5 font-semibold text-emerald-700"><CheckCircle2 size={14} />正确答案：{letters[question.answerIndex]}</p><p className="mt-1 whitespace-pre-wrap">{question.explanation}</p></div>}
          <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4"><button onClick={() => setCurrentIndex(index => Math.max(0, index - 1))} disabled={currentIndex === 0} className="flex items-center gap-1 text-xs text-slate-500 hover:text-blue-600 disabled:opacity-35"><ChevronLeft size={14} />上一题</button><button onClick={() => setCurrentIndex(index => Math.min(questions.length - 1, index + 1))} disabled={currentIndex >= questions.length - 1} className="flex items-center gap-1 text-xs text-blue-500 disabled:text-slate-300">下一题<ChevronRight size={14} /></button></div>
        </section> : <p className="text-sm text-slate-400">暂未配置练习题目。</p>}
        {error && <p role="alert" className="flex items-start gap-2 rounded-lg border border-red-100 bg-red-50 p-3 text-xs leading-6 text-red-600"><AlertCircle size={15} className="mt-1 shrink-0" />{error}</p>}
      </div>
      {!submitted && <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3"><p className="text-[10px] text-slate-400">完成全部题目后可查看答案解析</p><button onClick={submit} disabled={!questions.length} className="shrink-0 rounded-lg bg-blue-500 px-4 py-2 text-xs font-medium text-white hover:bg-blue-600 disabled:opacity-40">提交练习</button></footer>}
    </div>
  );
}
