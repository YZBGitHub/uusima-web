import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { once } from 'node:events';
import express from 'express';
import { buildDemoCourse, createCourseAiRouter, createCoursePlan, extractDocxText, normalizeExistingPlan, normalizeGeneratedPlan, validateCourseRequest } from './courseGeneration';
import { createCourseExampleTask, COURSE_EXAMPLE_DATASET, COURSE_REPORT_EXAMPLE } from '../src/data/courseStudyExamples';
import type { AiCourseSource } from '../src/pages/course/TeacherCourseManagement/aiCourseModel';

function textSource(content: string, name = '实训指导书.md'): AiCourseSource {
  return { id: 'source-1', name, size: Buffer.byteLength(content), mimeType: 'text/markdown', content };
}

function makeDocx(xml: string): Buffer {
  const name = Buffer.from('word/document.xml');
  const body = Buffer.from(xml);
  const compressed = deflateRawSync(body);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(8, 8);
  local.writeUInt32LE(compressed.length, 18);
  local.writeUInt32LE(body.length, 22);
  local.writeUInt16LE(name.length, 26);
  const directory = Buffer.alloc(46);
  directory.writeUInt32LE(0x02014b50, 0);
  directory.writeUInt16LE(8, 10);
  directory.writeUInt32LE(compressed.length, 20);
  directory.writeUInt32LE(body.length, 24);
  directory.writeUInt16LE(name.length, 28);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 8);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(directory.length + name.length, 12);
  end.writeUInt32LE(local.length + name.length + compressed.length, 16);
  return Buffer.concat([local, name, compressed, directory, name, end]);
}

test('生成的演示课程有完整信息、指定章数、可编辑步骤正文和唯一标识', () => {
  const result = buildDemoCourse({ requirement: '创建《Python 数据分析实训》，面向高职二年级，6章，24学时', sources: [] });
  assert.equal(result.mode, 'demo');
  assert.match(result.note!, /演示模式/);
  assert.equal(result.plan.title, 'Python 数据分析实训');
  assert.equal(result.plan.totalHours, 24);
  assert.equal(result.plan.chapters.length, 6);
  assert.equal(result.plan.audience, '高职二年级');
  const tasks = result.plan.chapters.flatMap(chapter => chapter.tasks);
  assert.equal(new Set(tasks.map(task => task.id)).size, tasks.length);
  assert.ok(tasks.every(task => task.content.length > 50));
});

test('文本指导书的章节标题进入课程；教师明确章数优先', () => {
  const source = textSource('## 第一章：准备环境\n安装环境\n## 第二章：数据清洗\n清洗空值');
  const result = buildDemoCourse({ requirement: '创建《数据清洗》', sources: [source] });
  assert.equal(result.plan.chapters.length, 2);
  assert.equal(result.plan.chapters[1].title, '第二章：数据清洗');
  assert.match(result.plan.chapters[0].tasks[0].content, /安装环境/);
  const overridden = buildDemoCourse({ requirement: '创建《数据清洗》，4个章节', sources: [source] });
  assert.equal(overridden.plan.chapters.length, 4);
});

test('演示模式读取 DOCX 正文并解码 XML 字符，拒绝损坏或解压超限的 DOCX', () => {
  const bytes = makeDocx('<w:document><w:p><w:r><w:t>第一章：环境 &amp; 工具</w:t></w:r></w:p><w:p><w:r><w:t>Python 实训</w:t></w:r></w:p></w:document>');
  assert.equal(extractDocxText(bytes), '第一章：环境 & 工具\nPython 实训');
  const source = { id: 'word', name: '指导书.docx', size: bytes.length, mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', content: bytes.toString('base64') };
  const result = buildDemoCourse({ requirement: '课程名称：开发实训', sources: [source] });
  assert.match(result.plan.chapters[0].tasks[0].content, /Python 实训/);
  assert.throws(() => extractDocxText(Buffer.from('not a zip')), /无法读取 DOCX/);
  const bomb = makeDocx('x'.repeat(2 * 1024 * 1024 + 1));
  assert.throws(() => extractDocxText(bomb), /无法读取 DOCX/);
});

test('没有配置密钥时明确返回演示模式，PDF 不会伪称已经解析', async () => {
  const bytes = Buffer.from('%PDF-1.7\nlocal demo fixture');
  const result = await createCoursePlan({ requirement: '', sources: [{ id: 'pdf', name: '机器人实训指导书.pdf', size: bytes.length, mimeType: 'application/pdf', content: bytes.toString('base64') }] });
  assert.equal(result.mode, 'demo');
  assert.equal(result.plan.title, '机器人');
  assert.match(result.note!, /PDF 正文尚未解析/);
});

test('建课请求拒绝空请求、过多资料、伪造格式、文件大小不符及超大文件', () => {
  assert.throws(() => validateCourseRequest({ requirement: '', sources: [] }), /上传参考资料或输入/);
  assert.throws(() => validateCourseRequest({ requirement: '课程', sources: Array(6).fill(textSource('正文')) }), /最多上传/);
  assert.throws(() => validateCourseRequest({ requirement: '课程', sources: [{ ...textSource('正文'), size: 10 * 1024 * 1024 + 1 }] }), /10MB/);
  assert.throws(() => validateCourseRequest({ requirement: '课程', sources: [{ ...textSource('正文'), name: '假文件.pdf' }] }), /仅支持/);
  assert.throws(() => validateCourseRequest({ requirement: '课程', sources: [{ ...textSource('正文'), size: 1 }] }), /不一致/);
  assert.throws(() => validateCourseRequest({ requirement: '课程', sources: [{ id: 'bad-pdf', name: '坏文件.pdf', size: 4, mimeType: 'application/pdf', content: Buffer.from('oops').toString('base64') }] }), /不是有效的 PDF/);
});

test('不完整的 AI 输出不能变成空课程，模型返回的任意标识会被规范化', () => {
  const plan = buildDemoCourse({ requirement: '创建《网络实训》，2章', sources: [] }).plan;
  assert.throws(() => normalizeGeneratedPlan({ ...plan, chapters: [] }), /章节/);
  assert.throws(() => normalizeGeneratedPlan({ ...plan, chapters: [{ title: '章节', tasks: [{ title: '任务', type: 'experiment', content: '' }] }] }), /步骤正文/);
  assert.throws(() => normalizeGeneratedPlan({ ...plan, totalHours: NaN }), /总学时/);
  const normalized = normalizeGeneratedPlan({ ...plan, chapters: plan.chapters.map(chapter => ({ ...chapter, id: 999, tasks: chapter.tasks.map(task => ({ ...task, id: 'duplicate' })) })) });
  assert.deepEqual(normalized.chapters.map(chapter => chapter.id), [1, 2]);
  assert.equal(new Set(normalized.chapters.flatMap(chapter => chapter.tasks.map(task => task.id))).size, 10);
});

test('后续修改保留课程名称并更新学时与章节数量', () => {
  const previousPlan = buildDemoCourse({ requirement: '创建《Python 实训》，4章，16学时', sources: [] }).plan;
  const revised = buildDemoCourse({ requirement: '改为6章，32学时', sources: [], previousPlan }).plan;
  assert.equal(revised.title, previousPlan.title);
  assert.equal(revised.chapters.length, 6);
  assert.equal(revised.totalHours, 32);
});

test('HTTP 服务返回状态、完整课程以及可读的校验错误；拒绝跨站请求', async () => {
  const app = express();
  app.use('/api/courses', createCourseAiRouter());
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const base = `http://127.0.0.1:${address.port}/api/courses`;
  try {
    assert.deepEqual(await (await fetch(`${base}/status`)).json(), { mode: 'demo' });
    const response = await fetch(`${base}/generate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requirement: '创建《测试课程》，3章', sources: [] }) });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).plan.chapters.length, 3);
    const invalid = await fetch(`${base}/generate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    assert.equal(invalid.status, 400);
    assert.ok((await invalid.json()).error);
    const crossSite = await fetch(`${base}/generate`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://example.com' }, body: JSON.stringify({ requirement: '课程', sources: [] }) });
    assert.equal(crossSite.status, 403);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});


test('已有课程可以缺少正文和基本信息，校验保留实际章节标识且不会放宽新建结果要求', () => {
  const incomplete = {
    title: '教师校本课程', category: '专业核心课', desc: '', audience: '', objectives: [], totalHours: 0,
    chapters: [
      { id: 1700000000001, title: '待完善章节', tasks: [{ id: 'legacy-task-1', title: '待完善实训', type: 'experiment', content: '', duration: 0 }] },
      { id: 1700000000002, title: '空章节', tasks: [] },
    ],
  };
  const request = validateCourseRequest({ requirement: '课程名称改为《更新的校本课程》', sources: [], previousPlan: incomplete });
  assert.deepEqual(request.previousPlan, incomplete);
  assert.throws(() => normalizeGeneratedPlan(incomplete), /教学目标/);
  const empty = { ...incomplete, chapters: [] };
  assert.deepEqual(normalizeExistingPlan(empty), empty);
  assert.throws(() => normalizeExistingPlan({ ...incomplete, totalHours: -1 }), /总学时/);
  assert.throws(() => normalizeExistingPlan({ ...incomplete, chapters: [incomplete.chapters[0], incomplete.chapters[0]] }), /标识/);
  assert.throws(() => normalizeExistingPlan({ ...incomplete, chapters: [{ ...incomplete.chapters[0], tasks: [{ ...incomplete.chapters[0].tasks[0], type: 'unknown' }] }] }), /步骤类型/);
  assert.throws(() => normalizeExistingPlan({ ...incomplete, chapters: [{ ...incomplete.chapters[0], tasks: [incomplete.chapters[0].tasks[0], incomplete.chapters[0].tasks[0]] }] }), /标识重复/);
});

test('AI 编辑结果沿用已有章节与步骤标识，新增项目和重复标识得到互不冲突的新标识', () => {
  const previous = buildDemoCourse({ requirement: '创建《数据实训》，2章', sources: [] }).plan;
  previous.chapters[0].id = 800;
  previous.chapters[0].tasks[0].id = 'saved-environment-task';
  const updated = structuredClone(previous);
  updated.chapters[0].title = '更新后的章节名称';
  updated.chapters[0].tasks[0].content = '更新正文，原步骤标识必须保留以便关联实验配置。';
  updated.chapters[0].tasks.push({ ...updated.chapters[0].tasks[0], title: '新任务但重复了原标识' });
  updated.chapters.push({ id: 800, title: '新增章但重复了原标识', tasks: [{ ...updated.chapters[0].tasks[0] }] });
  const normalized = normalizeGeneratedPlan(updated, previous);
  assert.equal(normalized.chapters[0].id, 800);
  assert.equal(normalized.chapters[0].tasks[0].id, 'saved-environment-task');
  assert.equal(normalized.chapters[1].id, previous.chapters[1].id);
  assert.notEqual(normalized.chapters[2].id, 800);
  assert.ok(normalized.chapters[2].id > 800);
  const taskIds = normalized.chapters.flatMap(chapter => chapter.tasks.map(task => task.id));
  assert.equal(new Set(taskIds).size, taskIds.length);
  assert.notEqual(normalized.chapters[0].tasks.at(-1)!.id, 'saved-environment-task');
});

test('演示编辑仅更新指定基本信息，未涉及的章节和正文逐项保持原样', async () => {
  const previous = buildDemoCourse({ requirement: '创建《Python 实训》，2章，16课时', sources: [] }).plan;
  previous.chapters[0].id = 101;
  previous.chapters[0].tasks[0].id = 'teacher-custom-step';
  previous.chapters[0].tasks[0].content = '# 教师原创内容\n\n保持原有代码、实验说明与评价要求。\n';
  const original = structuredClone(previous);
  const edited = await createCoursePlan({ requirement: '课程名称改为《Python 项目实训》，总课时改为32，适用对象改为高职二年级', sources: [], previousPlan: previous });
  assert.equal(edited.mode, 'demo');
  assert.equal(edited.plan.title, 'Python 项目实训');
  assert.equal(edited.plan.totalHours, 32);
  assert.equal(edited.plan.audience, '高职二年级');
  assert.equal(edited.plan.desc, original.desc);
  assert.deepEqual(edited.plan.objectives, original.objectives);
  assert.deepEqual(edited.plan.chapters, original.chapters);
  assert.deepEqual(previous, original);
  assert.match(edited.note!, /本次仅应用/);
});

test('演示编辑添加章节保留旧任务，缩减章节保留剩余标识，不支持的正文重写会明确失败', () => {
  const previous = buildDemoCourse({ requirement: '创建《原课程》，2章', sources: [] }).plan;
  const expanded = buildDemoCourse({ requirement: '新增2个章节', sources: [], previousPlan: previous });
  assert.equal(expanded.plan.chapters.length, 4);
  assert.deepEqual(expanded.plan.chapters.slice(0, 2), previous.chapters);
  const taskIds = expanded.plan.chapters.flatMap(chapter => chapter.tasks.map(task => task.id));
  assert.equal(new Set(taskIds).size, taskIds.length);
  const reduced = buildDemoCourse({ requirement: '改为1章', sources: [], previousPlan: expanded.plan });
  assert.deepEqual(reduced.plan.chapters, [previous.chapters[0]]);
  assert.throws(() => buildDemoCourse({ requirement: '完善第二章的实验操作步骤', sources: [], previousPlan: previous }), /需启用 AI 服务/);
});

test('空课程的演示基本信息编辑不会擅自生成章节或正文', async () => {
  const previous = { title: '空白课程', category: '专业核心课', desc: '', audience: '', objectives: [], totalHours: 0, chapters: [] };
  const result = await createCoursePlan({ requirement: '课程名称改为《空白课程修订》', sources: [], previousPlan: previous });
  assert.equal(result.plan.title, '空白课程修订');
  assert.deepEqual(result.plan.chapters, []);
  assert.equal(result.plan.desc, '');
  assert.equal(result.plan.totalHours, 0);
});


test('每个演示章节包含五种具体教学步骤及可播放视频、可作答习题、可运行数据', () => {
  const result = buildDemoCourse({ requirement: '创建《Python 销售数据分析》，2章', sources: [] });
  for (const chapter of result.plan.chapters) {
    assert.deepEqual(chapter.tasks.map(task => task.type), ['text', 'video', 'exercise', 'experiment', 'report']);
    assert.ok(chapter.tasks.every(task => task.isExample));
    assert.equal(chapter.tasks[0].imageUrl, '/course-examples/data-analysis.svg');
    assert.equal(chapter.tasks[1].videoUrl, '/course-examples/data-analysis.mp4');
    assert.equal(chapter.tasks[1].subtitlesUrl, '/course-examples/data-analysis.vtt');
    assert.equal(chapter.tasks[2].questions?.length, 4);
    assert.equal(chapter.tasks[3].lab?.dataset, COURSE_EXAMPLE_DATASET);
    assert.match(chapter.tasks[4].content, /评分标准/);
  }
  assert.match(COURSE_REPORT_EXAMPLE, /总销售额：660/);
  assert.match(COURSE_REPORT_EXAMPLE, /平均销售额：132/);
});

test('教学媒体、习题和实验配置在保存、重新打开及 AI 改写后完整保留', () => {
  const original = buildDemoCourse({ requirement: '创建《数据分析》，1章', sources: [] }).plan;
  assert.deepEqual(normalizeExistingPlan(original), original);
  assert.deepEqual(normalizeGeneratedPlan(original), original);
  const revised = structuredClone(original);
  revised.title = '修订的数据分析';
  revised.chapters[0].tasks.forEach(task => {
    delete task.videoUrl; delete task.posterUrl; delete task.subtitlesUrl; delete task.imageUrl;
    delete task.questions; delete task.lab; delete task.isExample;
  });
  const normalized = normalizeGeneratedPlan(revised, original);
  assert.equal(normalized.title, '修订的数据分析');
  assert.deepEqual(normalized.chapters, original.chapters);
  const fallback = createCourseExampleTask('exercise', 'fresh-task');
  const second = createCourseExampleTask('exercise', 'fresh-task');
  fallback.questions![0].options[0] = '独立修改';
  assert.notEqual(fallback.questions![0].options[0], second.questions![0].options[0]);
});

test('拒绝无效题目答案、重复题号、危险媒体地址和不匹配的实验字段', () => {
  const plan = buildDemoCourse({ requirement: '创建《数据分析》，1章', sources: [] }).plan;
  const withQuestion = (patch: Record<string, unknown>) => ({ ...plan, chapters: [{ ...plan.chapters[0], tasks: [{ ...plan.chapters[0].tasks[2], questions: [{ ...plan.chapters[0].tasks[2].questions![0], ...patch }] }] }] });
  assert.throws(() => normalizeGeneratedPlan(withQuestion({ answerIndex: 9 })), /答案超出/);
  assert.throws(() => normalizeExistingPlan(withQuestion({ options: ['仅有一个选项'] })), /2 至 8/);
  const repeated = structuredClone(plan);
  repeated.chapters[0].tasks[2].questions!.push(repeated.chapters[0].tasks[2].questions![0]);
  assert.throws(() => normalizeGeneratedPlan(repeated), /习题标识重复/);
  for (const videoUrl of ['javascript:alert(1)', 'data:video/mp4;base64,AA==', '//evil.example/media.mp4', '/course-examples/../secret']) {
    const unsafe = structuredClone(plan);
    unsafe.chapters[0].tasks[1].videoUrl = videoUrl;
    assert.throws(() => normalizeGeneratedPlan(unsafe), /教学资源地址/);
  }
  const invalidLab = structuredClone(plan);
  invalidLab.chapters[0].tasks[3].lab!.valueColumn = 'unknown_column';
  assert.throws(() => normalizeExistingPlan(invalidLab), /实验字段/);
});
