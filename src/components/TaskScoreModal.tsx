import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Award, Clock, MessageSquare, X } from 'lucide-react';
import type { TaskScoreResult } from '../data/taskScores';

interface TaskScoreModalProps {
  taskTitle: string;
  courseName: string;
  result: TaskScoreResult | null;
  onClose: () => void;
}

export default function TaskScoreModal({ taskTitle, courseName, result, onClose }: TaskScoreModalProps) {
  const titleId = useId();
  const taskId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
      if (event.key !== 'Tab') return;

      const dialog = dialogRef.current;
      if (!dialog) return;
      const buttons = dialog.querySelectorAll<HTMLButtonElement>('button:not([disabled])');
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if (!first || !last) return;

      if (!dialog.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[250] flex items-center justify-center bg-black/45 p-4 backdrop-blur-2xs sm:p-6"
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={taskId}
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <Award className="h-4 w-4" />
            </span>
            <h2 id={titleId} className="text-base font-bold text-slate-800">评分结果</h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="关闭评分结果"
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto px-6 py-5">
          <div>
            <p className="text-xs text-slate-500">{courseName}</p>
            <p id={taskId} className="mt-1.5 text-sm font-semibold leading-6 text-slate-800">{taskTitle}</p>
          </div>

          {result ? (
            <>
              <div className="flex items-center justify-between rounded-xl border border-blue-100 bg-blue-50/70 px-5 py-4">
                <div>
                  <p className="text-xs font-medium text-slate-600">任务得分</p>
                  <p className="mt-1 text-[11px] text-slate-500">满分 {result.maxScore} 分</p>
                </div>
                <p className="text-blue-600">
                  <span className="text-4xl font-bold tabular-nums">{result.score}</span>
                  <span className="ml-1.5 text-sm font-medium">分</span>
                </p>
              </div>

              <div>
                <h3 className="mb-2.5 text-xs font-semibold text-slate-800">评分明细</h3>
                <div className="overflow-hidden rounded-lg border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-4 py-2.5 font-medium">评分维度</th>
                        <th className="px-4 py-2.5 text-right font-medium">得分 / 满分</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {result.dimensions.map(dimension => (
                        <tr key={dimension.name}>
                          <td className="px-4 py-3 text-slate-700">{dimension.name}</td>
                          <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                            <span className="font-semibold text-blue-600">{dimension.score}</span>
                            <span className="text-slate-400"> / {dimension.maxScore}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-lg bg-slate-50 p-4">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <MessageSquare className="h-3.5 w-3.5 text-slate-400" />
                  评分评语
                </h3>
                <p className="mt-2 text-xs leading-6 text-slate-600">{result.feedback}</p>
              </div>
              <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Clock className="h-3.5 w-3.5" />
                评分时间：{result.gradedAt}
              </p>
            </>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-10 text-center">
              <Clock className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-3 text-sm font-semibold text-slate-700">待评分</p>
              <p className="mt-2 text-xs text-slate-500">任务已提交，评分完成后可查看结果。</p>
            </div>
          )}
        </div>

        <div className="flex shrink-0 justify-end border-t border-slate-100 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg bg-blue-600 px-5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
          >
            我知道了
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
