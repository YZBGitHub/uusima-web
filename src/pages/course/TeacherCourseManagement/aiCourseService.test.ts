import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generateCoursePlan, getCourseAiStatus, readCourseSource } from './aiCourseService';

test('Netlify 纯静态模式的创课、编课和状态检查不发起任何接口请求', async () => {
  const originalFetch = globalThis.fetch;
  let requests = 0;
  globalThis.fetch = (() => { requests++; throw new Error('测试禁止网络请求'); }) as typeof fetch;
  try {
    assert.deepEqual(await getCourseAiStatus(), { mode: 'demo' });
    const created = await generateCoursePlan({ requirement: '请创建《物联网技术与应用实训》，24课时，4个章节，包含传感器采集与MQTT通信。', sources: [] });
    assert.equal(created.mode, 'demo');
    assert.equal(created.plan.title, '物联网技术与应用实训');
    assert.equal(created.plan.totalHours, 24);
    assert.equal(created.plan.chapters.length, 4);
    assert.deepEqual(new Set(created.plan.chapters[0].tasks.map(task => task.type)), new Set(['text', 'video', 'exercise', 'experiment', 'report']));
    const revised = await generateCoursePlan({ requirement: '课程名称改为《物联网项目实训》，总课时改为32', sources: [], previousPlan: created.plan });
    assert.equal(revised.plan.title, '物联网项目实训');
    assert.equal(revised.plan.totalHours, 32);
    assert.equal(revised.plan.chapters[0].tasks[0].id, created.plan.chapters[0].tasks[0].id);
    assert.equal(requests, 0);
  } finally { globalThis.fetch = originalFetch; }
});

test('上传的文本资料直接在本地进入创课流程', async () => {
  const source = await readCourseSource(new File(['# 第一章：边缘设备连接\n检查传感器接线和供电。\n# 第二章：MQTT发布与订阅\n配置主题和消息格式。'], '物联网指导书.md', { type: 'text/markdown' }));
  const result = await generateCoursePlan({ requirement: '创建《物联网实践》', sources: [source] });
  assert.match(result.plan.chapters[0].title, /边缘设备连接/);
  assert.match(JSON.stringify(result.plan), /检查传感器接线和供电/);
});

test('停止后的创课和状态检查及时中断，不会退回网络调用', async () => {
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(generateCoursePlan({ requirement: '创建《人工智能实训》', sources: [] }, controller.signal), { name: 'AbortError' });
  await assert.rejects(getCourseAiStatus(controller.signal), { name: 'AbortError' });
});
