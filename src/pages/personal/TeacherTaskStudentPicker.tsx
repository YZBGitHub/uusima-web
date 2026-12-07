import React, { useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { getClassStudents } from './teacherTaskConfiguration';

interface TeacherTaskStudentPickerProps {
  className: string;
  enrolledStudentIds: string[];
  additionalStudentIds: string[];
  onChange: (ids: string[]) => void;
}

export default function TeacherTaskStudentPicker({ className, enrolledStudentIds, additionalStudentIds, onChange }: TeacherTaskStudentPickerProps) {
  const [search, setSearch] = useState('');
  const enrolledIds = new Set(enrolledStudentIds);
  const availableStudents = getClassStudents(className).filter(student => !enrolledIds.has(student.id));
  const keyword = search.trim().toLowerCase();
  const filteredStudents = availableStudents.filter(student =>
    student.name.toLowerCase().includes(keyword) || student.studentNo.includes(keyword));
  const allFilteredSelected = filteredStudents.length > 0 && filteredStudents.every(student => additionalStudentIds.includes(student.id));

  return (
    <details className="relative">
      <summary aria-label="追加学生" className="flex items-center gap-1 h-9 pl-3 pr-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-700 cursor-pointer shadow-2xs list-none [&::-webkit-details-marker]:hidden">
        <span className="flex-1 truncate">已加入 {enrolledStudentIds.length} 人{additionalStudentIds.length > 0 ? `，新增 ${additionalStudentIds.length} 人` : ''}</span>
        <span className="text-blue-600 shrink-0">追加学生</span>
        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
      </summary>
      <div className="absolute right-0 top-full mt-1 z-30 w-80 max-w-[80vw] rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden">
        <div className="p-3 border-b border-slate-100 bg-slate-50 space-y-3">
          <p className="text-[11px] text-slate-500">{className} · 未加入 {availableStudents.length} 人 · 已选 {additionalStudentIds.length} 人</p>
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="search"
              aria-label="搜索未加入任务的学生"
              placeholder="搜索学生姓名或学号"
              value={search}
              onChange={event => setSearch(event.target.value)}
              className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-md outline-none focus:border-blue-500"
            />
          </div>
          {filteredStudents.length > 0 && (
            <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={allFilteredSelected}
                onChange={() => onChange(allFilteredSelected
                  ? additionalStudentIds.filter(id => !filteredStudents.some(student => student.id === id))
                  : [...new Set([...additionalStudentIds, ...filteredStudents.map(student => student.id)])])}
                className="h-4 w-4 rounded accent-blue-600"
              />
              全选当前筛选结果（{filteredStudents.length} 人）
            </label>
          )}
        </div>
        <div className="max-h-52 overflow-y-auto divide-y divide-slate-100">
          {filteredStudents.map(student => (
            <label key={student.id} className="flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-blue-50/50">
              <input
                type="checkbox"
                aria-label={`添加${student.name}（${student.studentNo}）`}
                checked={additionalStudentIds.includes(student.id)}
                onChange={() => onChange(additionalStudentIds.includes(student.id)
                  ? additionalStudentIds.filter(id => id !== student.id)
                  : [...additionalStudentIds, student.id])}
                className="h-4 w-4 rounded accent-blue-600"
              />
              <span className="text-xs text-slate-700">{student.name}</span>
              <span className="ml-auto font-mono text-[11px] text-slate-400">{student.studentNo}</span>
            </label>
          ))}
          {filteredStudents.length === 0 && (
            <p className="px-3 py-8 text-center text-xs text-slate-400">{availableStudents.length === 0 ? '当前班级所有学生均已加入该任务' : '未找到匹配的学生'}</p>
          )}
        </div>
        <p className="px-3 py-2 text-[11px] text-slate-500 border-t border-slate-100">已加入的学生保持不变，仅追加本班学生。</p>
      </div>
    </details>
  );
}
