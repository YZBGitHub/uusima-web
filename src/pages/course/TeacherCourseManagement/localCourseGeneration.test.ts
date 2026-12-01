import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deflateRawSync } from 'node:zlib';
import { extractLocalDocxText, generateLocalCourse, normalizeExistingPlan, normalizeGeneratedPlan, validateCourseRequest } from './localCourseGeneration';
import type { AiCourseSource } from './aiCourseModel';

function textSource(content: string, name = '实训指导书.md'): AiCourseSource {
  return { id: 'text-source', name, size: new TextEncoder().encode(content).length, mimeType: name.endsWith('.txt') ? 'text/plain' : 'text/markdown', content };
}
function binarySource(bytes: Buffer, name: string, mimeType: string): AiCourseSource {
  return { id: 'binary-source', name, size: bytes.length, mimeType, content: bytes.toString('base64') };
}
function makeDocx(xml: string): Buffer {
  const name = Buffer.from('word/document.xml');
  const body = Buffer.from(xml);
  const compressed = deflateRawSync(body);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8);
  local.writeUInt32LE(compressed.length, 18); local.writeUInt32LE(body.length, 22); local.writeUInt16LE(name.length, 26);
  const directory = Buffer.alloc(46);
  directory.writeUInt32LE(0x02014b50, 0); directory.writeUInt16LE(8, 10);
  directory.writeUInt32LE(compressed.length, 20); directory.writeUInt32LE(body.length, 24); directory.writeUInt16LE(name.length, 28);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10);
  end.writeUInt32LE(directory.length + name.length, 12); end.writeUInt32LE(local.length + name.length + compressed.length, 16);
  return Buffer.concat([local, name, compressed, directory, name, end]);
}

test('静态创课不发网络请求，物联网与人工智能需求生成各自课程、课时和五类步骤', async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new Error('禁止网络'); };
  try {
    const iot = await generateLocalCourse({ requirement: '创建面向高职学生的《物联网技术与应用实训》，24课时，分4个章节：环境搭建、传感器采集、MQTT通信、智能家居综合项目。', sources: [] });
    const ai = await generateLocalCourse({ requirement: '创建《人工智能技术与应用实训》，32课时，4章', sources: [] });
    assert.equal(calls, 0);
    assert.equal(iot.mode, 'demo'); assert.equal(ai.mode, 'demo');
    assert.equal(iot.plan.title, '物联网技术与应用实训'); assert.equal(iot.plan.totalHours, 24);
    assert.equal(iot.plan.audience, '高职学生');
    assert.match(iot.plan.chapters[2].title, /MQTT通信/);
    assert.match(ai.plan.chapters[2].title, /模型训练与评估/); assert.equal(ai.plan.totalHours, 32);
    assert.deepEqual(iot.plan.chapters[0].tasks.map(task => task.type), ['text', 'video', 'exercise', 'experiment', 'report']);
    assert.match(iot.plan.chapters[0].tasks[2].questions![0].prompt, /MQTT/);
    assert.match(ai.plan.chapters[0].tasks[2].questions![0].prompt, /训练集/);
    assert.equal(iot.plan.chapters[0].tasks[1].videoUrl, '/course-examples/data-analysis.mp4');
    assert.ok(iot.plan.chapters.every(chapter => chapter.tasks.every(task => task.content.length > 100)));
    const ids = iot.plan.chapters.flatMap(chapter => chapter.tasks.map(task => task.id));
    assert.equal(new Set(ids).size, ids.length);
  } finally { globalThis.fetch = originalFetch; }
});

test('文本指导书在浏览器本地进入章节与教学正文，明确指定的章数优先', async () => {
  const source = textSource('## 第一章：设备接线\n确认三线传感器的电源与信号接口。\n## 第二章：发布数据\n使用 MQTT 主题采集数据。');
  const result = await generateLocalCourse({ requirement: '创建《物联网实训》', sources: [source] });
  assert.equal(result.plan.chapters.length, 2);
  assert.equal(result.plan.chapters[1].title, '第二章：发布数据');
  assert.match(result.plan.chapters[0].tasks[0].content, /三线传感器/);
  const four = await generateLocalCourse({ requirement: '创建《物联网实训》，4章', sources: [source] });
  assert.equal(four.plan.chapters.length, 4);
});

test('DOCX 在本机解压并读取正文，PDF 和损坏 DOCX 采用文件名参考且不阻断模拟创建', async () => {
  const bytes = makeDocx('<w:document><w:p><w:r><w:t>第一章：传感器 &amp; 接线</w:t></w:r></w:p><w:p><w:r><w:t>核对温湿度采样周期。</w:t></w:r></w:p></w:document>');
  assert.equal(await extractLocalDocxText(bytes), '第一章：传感器 & 接线\n核对温湿度采样周期。');
  const word = binarySource(bytes, '物联网指导书.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  const parsed = await generateLocalCourse({ requirement: '创建《物联网实训》', sources: [word] });
  assert.match(parsed.plan.chapters[0].tasks[0].content, /温湿度采样周期/);
  const pdf = binarySource(Buffer.from('%PDF-1.7\nfixture'), '机器人实训指导书.pdf', 'application/pdf');
  const badWord = binarySource(Buffer.from('broken zip'), '课程指导书.docx', word.mimeType);
  const fallback = await generateLocalCourse({ requirement: '创建《机器人实训》', sources: [pdf, badWord] });
  assert.equal(fallback.plan.chapters.length, 4);
  assert.match(fallback.note!, /文件名作为参考/);
  assert.match(fallback.note!, /机器人实训指导书.pdf/);
  assert.match(fallback.note!, /课程指导书.docx/);
});

test('基本信息编辑保留已有章节、教学正文和媒体习题实验元数据', async () => {
  const previous = (await generateLocalCourse({ requirement: '创建《Python课程》，2章，16课时', sources: [] })).plan;
  previous.chapters[0].tasks[0].content = '# 教师原文\n\n## 补充学习指引\n教师原创段落不能被覆盖。';
  const original = structuredClone(previous);
  const edited = await generateLocalCourse({ requirement: '课程名称改为《Python项目实训》，总课时改为32，适用对象改为高职二年级', sources: [], previousPlan: previous });
  assert.equal(edited.plan.title, 'Python项目实训'); assert.equal(edited.plan.totalHours, 32);
  assert.equal(edited.plan.audience, '高职二年级');
  assert.deepEqual(edited.plan.chapters, original.chapters);
  assert.deepEqual(previous, original);
});

test('编课默认教学优化指令在本地生效，限定章节的修改不影响其它章节和任务标识', async () => {
  const original = (await generateLocalCourse({ requirement: '创建《物联网实训》，2章', sources: [] })).plan;
  const improved = await generateLocalCourse({ requirement: '请基于当前课程，优化课程简介与教学目标，补充必要的学习指引，保留未要求修改的内容。', sources: [], previousPlan: original });
  assert.ok(improved.plan.desc.length > original.desc.length);
  assert.ok(improved.plan.objectives.length > original.objectives.length);
  assert.match(improved.plan.chapters[0].tasks[0].content, /补充学习指引/);
  const targeted = await generateLocalCourse({ requirement: '完善第二章的实训任务操作步骤、预期成果和评价标准', sources: [], previousPlan: original });
  assert.deepEqual(targeted.plan.chapters[0], original.chapters[0]);
  const lab = targeted.plan.chapters[1].tasks.find(task => task.type === 'experiment')!;
  const oldLab = original.chapters[1].tasks.find(task => task.type === 'experiment')!;
  assert.equal(lab.id, oldLab.id); assert.deepEqual(lab.lab, oldLab.lab);
  assert.ok(lab.content.startsWith(oldLab.content));
  assert.match(lab.content, /成果与评价/);
});

test('新增章节分配唯一标识，缩减章节保留剩余内容，空课程允许只修改基本信息', async () => {
  const previous = (await generateLocalCourse({ requirement: '创建《原课程》，2章', sources: [] })).plan;
  const expanded = await generateLocalCourse({ requirement: '新增2个章节', sources: [], previousPlan: previous });
  assert.equal(expanded.plan.chapters.length, 4); assert.deepEqual(expanded.plan.chapters.slice(0, 2), previous.chapters);
  const ids = expanded.plan.chapters.flatMap(chapter => chapter.tasks.map(task => task.id));
  assert.equal(new Set(ids).size, ids.length);
  const reduced = await generateLocalCourse({ requirement: '改为1章', sources: [], previousPlan: expanded.plan });
  assert.deepEqual(reduced.plan.chapters, [previous.chapters[0]]);
  const blank = { title: '空课程', category: '', desc: '', audience: '', totalHours: 0, objectives: [], chapters: [] };
  const renamed = await generateLocalCourse({ requirement: '课程名称改为《空课程修订》', sources: [], previousPlan: blank });
  assert.equal(renamed.plan.title, '空课程修订'); assert.deepEqual(renamed.plan.chapters, []);
});

test('已有不完整课程可读取，生成结果、上传文件和结构化材料仍校验边界', async () => {
  const plan = (await generateLocalCourse({ requirement: '创建《验证课程》，1章', sources: [] })).plan;
  assert.throws(() => normalizeGeneratedPlan({ ...plan, chapters: [] }), /章节/);
  assert.throws(() => validateCourseRequest({ requirement: '', sources: [] }), /上传参考资料/);
  assert.throws(() => validateCourseRequest({ requirement: '课程', sources: [{ ...textSource('正文'), size: 1 }] }), /大小与内容不一致/);
  assert.throws(() => validateCourseRequest({ requirement: '课程', sources: Array(6).fill(textSource('正文')) }), /最多上传/);
  const invalid = structuredClone(plan);
  invalid.chapters[0].tasks[2].questions![0].answerIndex = 99;
  assert.throws(() => normalizeExistingPlan(invalid), /正确答案/);
  const badMedia = structuredClone(plan); badMedia.chapters[0].tasks[1].videoUrl = 'javascript:alert(1)';
  assert.throws(() => normalizeExistingPlan(badMedia), /教学资源地址/);
});

test('已取消和生成开始时的取消均立即结束，不返回课程或触发网络', async () => {
  const request = { requirement: '创建《取消测试》', sources: [] };
  const first = new AbortController(); first.abort();
  await assert.rejects(generateLocalCourse(request, first.signal), error => (error as Error).name === 'AbortError');
  const during = new AbortController();
  const pending = generateLocalCourse(request, during.signal); during.abort();
  await assert.rejects(pending, error => (error as Error).name === 'AbortError');
});
