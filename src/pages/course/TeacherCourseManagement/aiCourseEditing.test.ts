import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyAiCoursePlan, toAiCoursePlan, type EditableTeacherCourse } from './aiCourseEditing';

const existing: EditableTeacherCourse = {
  id: 9001,
  title: '现有课程',
  status: '已发布',
  allowSelfStudy: true,
  sources: [{ id: 'manual', name: '原指导书.pdf', size: 500, mimeType: 'application/pdf' }],
  chapters: [{
    id: 42, title: '原章节', tasks: [
      { id: 'existing-lab', title: '原实训', type: 'experiment', content: '原指导内容', skillIds: ['skill-1'], labEnvIds: ['lab-1'], labGradingConfig: { enabled: true, totalScore: 100 } },
      { id: 'existing-report', title: '原报告', type: 'report', content: '报告要求' },
    ],
  }],
};

test('打开 AI 编辑保留原课程结构，未填写字段不被伪造', () => {
  const plan = toAiCoursePlan(existing);
  assert.equal(plan.title, existing.title);
  assert.equal(plan.desc, '');
  assert.equal(plan.audience, '');
  assert.deepEqual(plan.objectives, []);
  assert.equal(plan.totalHours, 0);
  assert.equal(plan.chapters[0].id, 42);
  assert.equal(plan.chapters[0].tasks[0].id, 'existing-lab');
  assert.equal(plan.chapters[0].tasks[0].content, '原指导内容');
  const empty = toAiCoursePlan({ id: 5, title: '空课程', chapters: [{ id: 1, title: '章节', tasks: [{ id: 't', title: '待补充任务', type: 'text' }] }] });
  assert.equal(empty.chapters[0].tasks[0].content, '');
});

test('AI 修改更新同一门课程，保留原发布状态、自学权限、资料和步骤配置', () => {
  const plan = toAiCoursePlan(existing);
  plan.title = '修改后的课程';
  plan.chapters[0].tasks[0].title = '修改后的实训';
  plan.chapters[0].tasks[0].content = '修改后的指导内容';
  const updated = applyAiCoursePlan(existing, plan);
  assert.equal(updated.id, existing.id);
  assert.equal(updated.status, '已发布');
  assert.equal(updated.allowSelfStudy, true);
  assert.deepEqual(updated.sources, existing.sources);
  assert.deepEqual(updated.chapters[0].tasks[0].skillIds, ['skill-1']);
  assert.deepEqual(updated.chapters[0].tasks[0].labEnvIds, ['lab-1']);
  assert.deepEqual(updated.chapters[0].tasks[0].labGradingConfig, { enabled: true, totalScore: 100 });
  assert.equal(updated.chapters[0].tasks[0].content, '修改后的指导内容');
  assert.equal(existing.chapters![0].tasks[0].content, '原指导内容');
});

test('步骤跨章节移动后保留原配置，新增步骤不会继承其它任务配置，删除步骤不恢复', () => {
  const plan = toAiCoursePlan(existing);
  const lab = plan.chapters[0].tasks[0];
  plan.chapters = [{ id: 88, title: '重新编排的章节', tasks: [lab, { id: 'brand-new-task', title: '新增步骤', type: 'text', content: '新正文' }] }];
  const updated = applyAiCoursePlan(existing, plan);
  assert.equal(updated.chapters.length, 1);
  assert.equal(updated.chapters[0].id, 88);
  assert.deepEqual(updated.chapters[0].tasks[0].labEnvIds, ['lab-1']);
  assert.equal(updated.chapters[0].tasks[1].labEnvIds, undefined);
  assert.ok(!updated.chapters[0].tasks.some(task => task.id === 'existing-report'));
  assert.equal(updated.tasksCount, 2);
});


test('重新进入 AI 编辑保留视频、习题和实验数据，避免退回只有正文的任务', () => {
  const course: EditableTeacherCourse = {
    id: 9010, title: '五类课程', chapters: [{ id: 1, title: '示例', tasks: [
      { id: 'v', title: '视频', type: 'video', videoUrl: '/course-examples/data-analysis.mp4', subtitlesUrl: '/course-examples/data-analysis.vtt', isExample: true },
      { id: 'q', title: '习题', type: 'exercise', questions: [{ id: 'q1', prompt: '均值？', options: ['132', '110'], answerIndex: 0, explanation: '660/5=132' }] },
      { id: 'lab', title: '实验', type: 'experiment', lab: { dataset: 'product,sales\nA,10', labelColumn: 'product', valueColumn: 'sales', code: 'print(10)' } },
    ] }],
  };
  const plan = toAiCoursePlan(course);
  assert.equal(plan.chapters[0].tasks[0].videoUrl, '/course-examples/data-analysis.mp4');
  assert.equal(plan.chapters[0].tasks[0].isExample, true);
  assert.deepEqual(plan.chapters[0].tasks[1].questions, course.chapters![0].tasks[1].questions);
  assert.deepEqual(plan.chapters[0].tasks[2].lab, course.chapters![0].tasks[2].lab);
  const updated = applyAiCoursePlan(course, plan);
  assert.equal(updated.chapters[0].tasks[0].subtitlesUrl, '/course-examples/data-analysis.vtt');
});

test('章节备注和课程资源关联在 AI 编辑往返后保持，旧响应省略字段时不丢失绑定', () => {
  const course = { ...existing, chapters: existing.chapters!.map(chapter => ({ ...chapter, remark: '保留本章实验要求', resourceFolderId: 'root-folder' })) };
  const plan = toAiCoursePlan(course);
  assert.equal(plan.chapters[0].remark, '保留本章实验要求');
  assert.equal(plan.chapters[0].resourceFolderId, 'root-folder');
  delete plan.chapters[0].remark;
  delete plan.chapters[0].resourceFolderId;
  const saved = applyAiCoursePlan(course, plan);
  assert.equal(saved.chapters[0].remark, '保留本章实验要求');
  assert.equal(saved.chapters[0].resourceFolderId, 'root-folder');
});
