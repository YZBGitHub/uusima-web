import React from 'react';

export default function SubmissionProgress({ submitted, total }: { submitted: number; total: number }) {
  const percentage = total > 0 ? Math.round((submitted / total) * 100) : 0;
  const radius = 21;
  const strokeWidth = 3.5;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  return (
    <div className="relative w-12 h-12 flex items-center justify-center">
      <svg className="w-12 h-12 -rotate-90 transform" viewBox="0 0 50 50">
        {/* 背景圆环 */}
        <circle
          cx="25"
          cy="25"
          r={radius}
          stroke="#e2e8f0"
          strokeWidth={strokeWidth}
          fill="none"
        />
        {/* 进度圆环 - 截图中的绿色环形 */}
        <circle
          cx="25"
          cy="25"
          r={radius}
          stroke="#52c41a"
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          className="transition-all duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none text-center">
        <span className="text-[10px] font-semibold text-slate-700 tracking-tighter">
          {submitted}/{total}
        </span>
        <span className="text-[8px] text-slate-400 mt-0.5 scale-90 origin-center">
          已提交
        </span>
      </div>
    </div>
  );
}
