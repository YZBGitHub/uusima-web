import React from 'react';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import TeacherTaskConfigModal from './TeacherTaskConfigModal';
import TeacherTaskDispatchModal from './TeacherTaskDispatchModal';
import {
  DEFAULT_CLASS_OPTIONS,
  chapterAgentKey,
  getClassStudents,
  getDispatchedStudentIds,
  updateTaskConfiguration
} from './teacherTaskConfiguration';
import type { TaskConfiguration } from './teacherTaskConfiguration';

function createTask() {
  return {
    id: 'task-1',
    name: '已下发的实验任务',
    status: '进行中' as const,
    targetClass: DEFAULT_CLASS_OPTIONS[0],
    studentIds: getClassStudents(DEFAULT_CLASS_OPTIONS[0]).slice(0, 2).map(student => student.id),
    totalCount: 2,
    submittedCount: 1,
    duration: 90,
    courseTitle: '人工智能课程',
    type: '实训任务' as const,
    allowStudentViewScore: false,
    chapterProjects: [{
      id: 'project-1', title: '第一章', collapsed: false,
      tasks: [
        { id: 'experiment', code: '任务1.1', name: '已下发实验', type: 'experiment' as const, selected: true, agentEnabled: true },
        { id: 'theory', code: '任务1.2', name: '理论导读', type: 'theory' as const, selected: true, agentEnabled: false },
        { id: 'excluded', code: '任务1.3', name: '未下发实验', type: 'experiment' as const, selected: false, agentEnabled: true }
      ]
    }]
  } satisfies TaskConfiguration & Record<string, unknown>;
}

test('仅追加当前班级的新成员，重复保存不会重复计数，也不会丢失原成员和提交统计', () => {
  const task = createTask();
  const original = structuredClone(task);
  const classmates = getClassStudents(task.targetClass);
  const otherClassStudent = getClassStudents(DEFAULT_CLASS_OPTIONS[1])[0];
  const update = {
    allowStudentViewScore: true,
    chapterAgents: {},
    additionalStudentIds: [task.studentIds[0], classmates[2].id, classmates[2].id, otherClassStudent.id, 'unknown-student']
  };

  const updated = updateTaskConfiguration(task, update);
  assert.deepEqual(updated.studentIds, [...task.studentIds, classmates[2].id]);
  assert.equal(updated.totalCount, 3);
  assert.equal(updated.submittedCount, 1);
  assert.equal(updated.duration, 90);
  assert.equal(updated.courseTitle, task.courseTitle);
  assert.equal(updated.targetClass, task.targetClass);
  assert.equal(updated.allowStudentViewScore, true);
  assert.deepEqual(task, original);
  assert.deepEqual(updateTaskConfiguration(updated, update), updated);
});

test('只修改已下发实验小节的智能体权限，保留章节范围和理论小节', () => {
  const task = createTask();
  const updated = updateTaskConfiguration(task, {
    allowStudentViewScore: false,
    additionalStudentIds: [],
    chapterAgents: {
      [chapterAgentKey('project-1', 'experiment')]: false,
      [chapterAgentKey('project-1', 'theory')]: true,
      [chapterAgentKey('project-1', 'excluded')]: false,
      'unknown-project:unknown-step': true
    }
  });
  const steps = updated.chapterProjects[0].tasks;
  assert.equal(steps[0].agentEnabled, false);
  assert.deepEqual(steps[1], task.chapterProjects[0].tasks[1]);
  assert.deepEqual(steps[2], task.chapterProjects[0].tasks[2]);
  assert.deepEqual(steps.map(step => step.selected), [true, true, false]);
  assert.equal(task.chapterProjects[0].tasks[0].agentEnabled, true);
});

test('任务归档后，即使再次调用保存，也不改变权限、章节或学生名单', () => {
  const archivedTask = { ...createTask(), status: '已归档' as const };
  const updated = updateTaskConfiguration(archivedTask, {
    allowStudentViewScore: true,
    chapterAgents: { [chapterAgentKey('project-1', 'experiment')]: false },
    additionalStudentIds: getClassStudents(archivedTask.targetClass).map(student => student.id)
  });
  assert.equal(updated, archivedTask);
});

test('下发到指定小组时保留真实成员范围，供后续追加学生使用', () => {
  const className = DEFAULT_CLASS_OPTIONS[0];
  const firstGroup = getDispatchedStudentIds(className, '第一实验小组 (15人)');
  const secondGroup = getDispatchedStudentIds(className, '第二实验小组 (15人)');
  assert.equal(firstGroup.length, 15);
  assert.equal(secondGroup.length, 15);
  assert.ok(firstGroup.every(id => !secondGroup.includes(id)));
  assert.equal(getDispatchedStudentIds(className, '学业攻坚小组 (6人)').length, 6);
  assert.equal(getDispatchedStudentIds(className, '全选（当前班级全部学生 30人）').length, 30);
  assert.deepEqual(getClassStudents('不存在的班级'), []);
});

test('重新打开配置时回显保存值，候选名单不再显示已加入的学生', () => {
  const task = createTask();
  const newStudent = getClassStudents(task.targetClass)[2];
  const updated = updateTaskConfiguration(task, {
    allowStudentViewScore: true,
    chapterAgents: { [chapterAgentKey('project-1', 'experiment')]: false },
    additionalStudentIds: [newStudent.id]
  });
  const html = renderToStaticMarkup(<TeacherTaskConfigModal task={updated} onClose={() => {}} onSave={() => {}} />);
  assert.match(html, /aria-label="允许学生查看评分" aria-checked="true"/);
  assert.match(html, /aria-label="任务1.1 已下发实验智能体" aria-checked="false"/);
  assert.doesNotMatch(html, /添加张子轩/);
  assert.doesNotMatch(html, /添加王俊杰/);
  assert.match(html, /添加陈思琪/);
  assert.match(html, /aria-label="选择任务1.3 未下发实验" disabled=""/);
  assert.match(html, /aria-label="任务1.3 未下发实验智能体" aria-checked="true" disabled=""/);
  assert.doesNotMatch(html, /创建并下发任务/);
});

test('班级全员加入后展示空状态，归档任务不展示编辑弹窗', () => {
  const task = createTask();
  const fullTask = { ...task, studentIds: getClassStudents(task.targetClass).map(student => student.id), totalCount: 30 };
  const html = renderToStaticMarkup(<TeacherTaskConfigModal task={fullTask} onClose={() => {}} onSave={() => {}} />);
  assert.match(html, /当前班级所有学生均已加入该任务/);
  const archivedHtml = renderToStaticMarkup(<TeacherTaskConfigModal task={{ ...task, status: '已归档' }} onClose={() => {}} onSave={() => {}} />);
  assert.equal(archivedHtml, '');
});

test('编辑复用新增的双栏表单，固定基础字段和章节范围，仅开放评分、智能体与追加学生', () => {
  const task = createTask();
  const editing = renderToStaticMarkup(<TeacherTaskConfigModal task={task} onClose={() => {}} onSave={() => {}} />);
  const creating = renderToStaticMarkup(<TeacherTaskDispatchModal isOpen onClose={() => {}} />);
  for (const html of [editing, creating]) {
    assert.match(html, /personal-dispatch-dialog/);
    assert.match(html, /lg:col-span-5/);
    assert.match(html, /lg:col-span-7/);
    assert.match(html, /基础信息配置/);
    assert.match(html, /教学章节树形列表/);
  }
  const field = (html: string, label: string) => html.match(new RegExp(`<(?:input|select|button)\\b[^>]*aria-label="${label}"[^>]*>`))?.[0] || '';
  for (const label of ['班级', '课程', '任务类型']) {
    assert.match(field(editing, label), /disabled=""/);
    assert.doesNotMatch(field(creating, label), /disabled=""/);
  }
  assert.match(field(editing, '任务名称'), /readOnly=""/);
  assert.match(field(editing, '任务名称'), /value="已下发的实验任务"/);
  assert.match(field(editing, '任务时长'), /readOnly=""/);
  assert.match(field(editing, '任务时长'), /value="90"/);
  assert.doesNotMatch(field(creating, '任务名称'), /readOnly=""/);
  assert.match(field(editing, '选择任务1.1 已下发实验'), /disabled=""/);
  assert.doesNotMatch(field(editing, '任务1.1 已下发实验智能体'), /disabled=""/);
  assert.doesNotMatch(field(editing, '允许学生查看评分'), /disabled=""/);
  assert.match(editing, /追加学生/);
  assert.match(editing, /保存配置/);
  assert.match(creating, /创建并下发任务/);
});

test('按截止时间下发的任务在编辑时回显原截止时间，并保持只读', () => {
  const task = { ...createTask(), timeType: 'deadline' as const, deadline: '2026-12-31T18:30' };
  const html = renderToStaticMarkup(<TeacherTaskConfigModal task={task} onClose={() => {}} onSave={() => {}} />);
  assert.match(html, /aria-label="任务截止时间" readOnly=""[^>]*value="2026-12-31T18:30"/);
  assert.doesNotMatch(html, /aria-label="任务时长"/);
});
