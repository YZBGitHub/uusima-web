import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import CourseStudy from './CourseStudy';
import AiCourseCreator from './TeacherCourseManagement/AiCourseCreator';
import type { GeneratedCoursePlan } from './TeacherCourseManagement/aiCourseModel';

const plan: GeneratedCoursePlan = {
  title: '智能灌溉实训', category: '行业应用课', desc: '传感器与控制实训', audience: '高职二年级',
  objectives: ['完成传感器数据采集'], totalHours: 8,
  chapters: [{ id: 51, title: '第一章：传感器接入', tasks: [
    { id: 'irrigation-guide', title: '接入前准备', type: 'text', content: '# 接线要求\n\n检查电源与接口规格。' },
    { id: 'irrigation-lab', title: '采集土壤湿度', type: 'experiment', content: '# 湿度采集操作\n\n1. 连接传感器\n2. 记录采样结果\n\n<script>unsafe</script>', duration: 45 },
  ] }],
};

test('独立 course-study 页面继续保留原有课程和学习界面', () => {
  const html = renderToStaticMarkup(<CourseStudy />);
  assert.match(html, /Python可视化应用/);
  assert.match(html, /课程目录/);
  assert.match(html, /随堂笔记/);
  assert.match(html, /提交任务/);
});

test('嵌入同一个学习页面后，目录和正文取当前课程且不会提交学习任务', () => {
  const html = renderToStaticMarkup(<CourseStudy embedded coursePlan={plan} activeTaskId="irrigation-lab" />);
  assert.match(html, /智能灌溉实训/);
  assert.match(html, /采集土壤湿度/);
  assert.match(html, /湿度采集操作/);
  assert.match(html, /连接传感器/);
  assert.match(html, /随堂笔记/);
  assert.match(html, /课程资源/);
  assert.doesNotMatch(html, /Python可视化应用/);
  assert.doesNotMatch(html, /提交任务/);
  assert.doesNotMatch(html, /<script>unsafe/);
  assert.match(html, /&lt;script&gt;unsafe/);
});

test('空课程与空章节仍使用学习页面外框，等待生成而非展示默认演示课程', () => {
  for (const coursePlan of [null, { ...plan, chapters: [] }, { ...plan, chapters: [{ id: 51, title: '待创建章节', tasks: [] }] }]) {
    const html = renderToStaticMarkup(<CourseStudy embedded coursePlan={coursePlan} />);
    assert.match(html, /等待.*(?:学习任务|创建)/);
    assert.doesNotMatch(html, /Python可视化应用/);
  }
});

test('AI 创建初始显示引导提示，AI 编辑直接载入当前课程的学习页面', () => {
  let writes = 0;
  const callbacks = { onClose() {}, onSave() { writes++; return 77; }, onOpenCourse() {} };
  const creation = renderToStaticMarkup(<AiCourseCreator {...callbacks} />);
  assert.match(creation, /从一个想法，到一门好课/);
  assert.match(creation, /data-testid="ai-course-welcome"/);
  assert.doesNotMatch(creation, /data-testid="course-study-embedded"/);
  const editing = renderToStaticMarkup(<AiCourseCreator {...callbacks} initialCourse={{ id: 77, plan }} />);
  assert.match(editing, /随堂笔记/);
  assert.doesNotMatch(editing, /data-testid="ai-course-welcome"/);
  assert.match(editing, /智能灌溉实训/);
  assert.match(editing, /接线要求/);
  assert.equal(writes, 0);
});
