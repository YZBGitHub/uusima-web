import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import CourseStudy from '../CourseStudy';
import CourseReportExample from './CourseReportExample';
import CourseExperimentExample from './CourseExperimentExample';
import { createCourseExampleTask } from '../../../data/courseStudyExamples';
import type { AiCourseTaskType, GeneratedCoursePlan } from '../TeacherCourseManagement/aiCourseModel';

const types: AiCourseTaskType[] = ['text', 'video', 'exercise', 'experiment', 'report'];
const plan: GeneratedCoursePlan = {
  title: '销售数据分析示例', category: '专业基础课', desc: '五类学习示例', audience: '高职学生', objectives: ['处理缺失数据并分析商品销售额'], totalHours: 8,
  chapters: [{ id: 1, title: '从数据到成果', tasks: types.map(type => createCourseExampleTask(type, `example-${type}`)) }],
};

test('五种步骤在共享学习页面中分别呈现阅读器、播放器、答题卡、实验入口和报告编辑器', () => {
  for (const type of types) {
    const html = renderToStaticMarkup(<CourseStudy embedded courseId={800} coursePlan={plan} activeTaskId={`example-${type}`} />);
    assert.match(html, new RegExp(`data-testid="course-${type}-example"`));
    assert.match(html, /销售数据分析示例/);
    if (type === 'text') {
      assert.match(html, /data-analysis\.svg/);
      assert.match(html, /图文下一页/);
    }
    if (type === 'video') {
      assert.match(html, /<video[^>]*controls/);
      assert.match(html, /<source[^>]*data-analysis\.mp4/);
      assert.match(html, /<track[^>]*data-analysis\.vtt/);
    }
    if (type === 'exercise') {
      assert.match(html, /答题卡/);
      assert.match(html, /type="radio"/);
      assert.match(html, /提交练习/);
      assert.doesNotMatch(html, /正确答案：/);
    }
    if (type === 'experiment') {
      assert.match(html, /进入实验环境/);
      assert.match(html, /虚拟仿真/);
      assert.match(html, /Jupyter/);
      assert.match(html, /平台型/);
      assert.match(html, /容器型/);
      assert.match(html, /660/);
    }
    if (type === 'report') {
      assert.match(html, /aria-label="实验报告正文"/);
      assert.match(html, /保存草稿/);
      assert.match(html, /载入示例报告/);
      assert.match(html, /效果预览/);
    }
  }
});

test('未配置专用材料的旧课程可体验带明确标记的示例，保留原有指导内容', () => {
  const tasks = types.map(type => ({ id: `legacy-${type}`, title: `已有${type}任务`, type, content: '# 教师原有指导\n\n保留这段教学要求。' }));
  for (const task of tasks) {
    const course = { ...plan, chapters: [{ id: 1, title: '旧课程', tasks: [task] }] };
    const html = renderToStaticMarkup(<CourseStudy embedded coursePlan={course} activeTaskId={task.id} />);
    assert.match(html, /已有/);
    if (['video', 'exercise', 'experiment'].includes(task.type)) assert.match(html, /示例/);
    if (task.type === 'text' || task.type === 'experiment') assert.match(html, /保留这段教学要求/);
  }
});

test('报告草稿按课程 ID 隔离，同名课程和相同步骤 ID 不会互相读取', () => {
  const task = createCourseExampleTask('report', 'shared-task');
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const memory = new Map([['uusima_course_report:800:shared-task', '# 课程 A 的真实草稿\n\n仅课程 A 可读取']]);
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => memory.set(key, value) } });
  try {
    const first = renderToStaticMarkup(<CourseReportExample task={task} courseTitle="同名课程" courseKey="800" />);
    const second = renderToStaticMarkup(<CourseReportExample task={task} courseTitle="同名课程" courseKey="801" />);
    assert.match(first, /课程 A 的真实草稿/);
    assert.doesNotMatch(second, /课程 A 的真实草稿/);
    assert.equal(memory.size, 1);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete (globalThis as { localStorage?: unknown }).localStorage;
  }
});

test('视频、字幕和图文配图均为随项目提供的实际资源', () => {
  const base = new URL('../../../../public/course-examples/', import.meta.url);
  const video = readFileSync(new URL('data-analysis.mp4', base));
  assert.equal(video.subarray(4, 8).toString(), 'ftyp');
  assert.ok(video.length > 10000);
  assert.match(readFileSync(new URL('data-analysis.svg', base), 'utf8'), /<svg/);
  const captions = readFileSync(new URL('data-analysis.vtt', base), 'utf8');
  assert.match(captions, /^WEBVTT/);
  assert.match(captions, /-->/);
});


test('Jupyter Notebook 中直接打开计算工作区，无需再次启动实验环境', () => {
  const task = createCourseExampleTask('experiment', 'notebook-lab');
  const html = renderToStaticMarkup(<CourseExperimentExample withinEnvironment task={task} courseTitle="销售数据实训" />);
  assert.match(html, /aria-label="实验 CSV 数据"/);
  assert.match(html, /运行分析/);
  assert.match(html, /Notebook,120/);
  assert.match(html, /Python 参考代码/);
  assert.doesNotMatch(html, /进入实验环境/);
});
