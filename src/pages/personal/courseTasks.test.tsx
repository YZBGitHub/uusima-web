import React from 'react';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import CourseTaskManagement from '../course/CourseTaskManagement';
import { closeTask, createTask, gradeReport, initialTasks, isMyTask, submissionsFor } from './courseTasks';

const tasks = initialTasks();
const example = tasks.find(task => !isMyTask(task) && task.submittedCount > 1 && task.totalCount > task.submittedCount)!;

test('超管端展示跨校任务、四个搜索项和四项操作', () => {
  assert.ok(new Set(tasks.map(task => task.school)).size > 1);
  const html = renderToStaticMarkup(<CourseTaskManagement store={{
    tasks, setTasks() {}, dispatchTask() {}, storageError: false,
  }} />);
  for (const label of ['学校', '教师', '课程', '任务类型']) assert.ok(html.includes(`aria-label="${label}"`));
  for (const text of ['练习', '考试', '实训', '批阅报告', '查看数据', '归档', '取消任务', example.school, example.teacher, example.courseTitle]) {
    assert.ok(html.includes(text), text);
  }
});

test('教师新增的任务有独立的学生名单，归属当前教师，初始无人提交', () => {
  const task = createTask({
    taskType: '练习任务', taskName: '随堂练习', courseTitle: '基础课程', studentGroup: '第一小组', chaptersCount: 1,
    timeType: 'duration', duration: 60, allowStudentViewScore: true, targetClass: example.targetClass,
    studentIds: example.studentIds.slice(2, 5), chapterProjects: example.chapterProjects,
  });
  assert.ok(isMyTask(task));
  assert.equal(task.totalCount, 3);
  assert.deepEqual(submissionsFor(task).map(row => row.id), task.studentIds);
  assert.ok(submissionsFor(task).every(row => !row.submitted && row.score === null));
  assert.ok(!isMyTask(example));
});

test('保存批阅后统计随之更新，修改成绩不重复计数，零分和评语可以恢复', () => {
  const before = submissionsFor(example);
  const student = before.find(row => row.submitted && row.score === null)!;
  const graded = gradeReport(example, student.id, { score: 86.5, comment: '已读' });
  const revised = gradeReport(graded, student.id, { score: 0, comment: '请补充结果' });
  const after = submissionsFor(JSON.parse(JSON.stringify(revised)));
  const result = after.find(row => row.id === student.id)!;
  assert.equal(result.score, 0);
  assert.equal(result.comment, '请补充结果');
  assert.equal(after.filter(row => row.score !== null).length, before.filter(row => row.score !== null).length + 1);
  assert.equal(revised.submittedCount, example.submittedCount);
});

test('未提交、名单以外或评分无效时无法保存', () => {
  const grade = { score: 90, comment: '' };
  assert.equal(gradeReport(example, example.studentIds.at(-1)!, grade), example);
  assert.equal(gradeReport(example, 'unknown', grade), example);
  for (const score of [NaN, -1, 101]) {
    assert.equal(gradeReport(example, example.studentIds[0], { ...grade, score }), example);
  }
});

test('归档和取消保留报告及评分，不能再次结束任务或修改成绩', () => {
  const grade = { score: 85, comment: '已完成' };
  const id = example.studentIds[0];
  const graded = gradeReport(example, id, grade);
  for (const status of ['已取消', '已归档'] as const) {
    const closed = closeTask(graded, status);
    assert.equal(closed.status, status);
    assert.deepEqual(submissionsFor(closed), submissionsFor(graded));
    assert.equal(gradeReport(closed, id, { score: 100, comment: '' }), closed);
    assert.equal(closeTask(closed, '已取消'), closed);
    assert.equal(closeTask(closed, '已归档'), closed);
  }
});
