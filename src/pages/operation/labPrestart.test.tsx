import React from 'react';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import LabPrestartManagement from './LabPrestartManagement';
import { applyAction, availableActions, getExecution, samplePlans, statuses, validatePlan } from './labPrestart';

const now = Date.parse('2027-01-01T08:00:00+08:00');
const plans = samplePlans(now);
const [plan] = plans;

test('列表展示六种状态和管理操作', () => {
  assert.deepEqual(plans.map(p => getExecution(p, now).status), statuses);
  const html = renderToStaticMarkup(<LabPrestartManagement />);
  assert.doesNotMatch(html, />就绪<|预计就绪时间/);
  for (const label of [plan.task.teacher, '实验环境预启动管理', '新建预启动计划', '预启动计划列表', '立即执行', '取消计划', '查看详情', '释放环境', ...statuses]) {
    assert.ok(html.includes(label), label);
  }
});

test('拒绝空名称、无效时间、过期或乱序的时间安排', () => {
  assert.equal(validatePlan(plan, now), '');
  for (const change of [{ name: '  ' }, { start: NaN }, { start: now }, { release: NaN }, { release: plan.start }, { release: plan.start - 1 }]) {
    assert.ok(validatePlan({ ...plan, ...change }, now));
  }
});

test('定时启动，到期后保留历史结果并清空当前就绪数', () => {
  const total = plan.task.count;
  assert.equal(getExecution(plan, plan.start - 1).pending, total);
  assert.equal(getExecution(plan, plan.start).status, '预启动中');
  assert.equal(getExecution(plan, plan.start + 30_000).ready, total);
  assert.deepEqual(getExecution(plan, plan.release), {
    status: '已释放', success: total, failed: 0, pending: 0, ready: 0,
  });
});

test('提前执行后可中途释放，跨页面恢复时执行进度不会继续增长', () => {
  const started = applyAction(plan, '立即执行', now);
  assert.equal(started.release, plan.release);
  const half = now + 15_000;
  const result = getExecution(started, half);
  assert.equal(result.status, '预启动中');
  assert.equal(result.pending, plan.task.count / 2);
  const stopped = applyAction(started, '释放环境', half);
  const restored = JSON.parse(JSON.stringify(stopped));
  assert.deepEqual(getExecution(restored, plan.release), {
    status: '已释放', success: result.success, failed: 0, pending: 0, ready: 0,
  });
});

test('取消后不会定时启动，确认时已过期的操作不改变计划', () => {
  const cancelled = applyAction(plan, '取消计划', now);
  assert.equal(getExecution(cancelled, plan.release).status, '已取消');
  assert.deepEqual(availableActions('已取消'), []);
  assert.deepEqual(availableActions('已释放'), []);
  assert.equal(applyAction(cancelled, '立即执行', now), cancelled);
  assert.equal(applyAction(plan, '取消计划', plan.start), plan);
  assert.equal(applyAction(plan, '立即执行', plan.start), plan);
  assert.equal(applyAction(plan, '释放环境', plan.release), plan);
});

test('部分失败时只统计成功的可用环境，释放后仍能查看失败数', () => {
  const failed = plans.find(p => p.demoFailures)!;
  const result = getExecution(failed, now);
  assert.equal(result.ready, failed.task.count - result.failed);
  assert.equal(result.pending, 0);
  const released = applyAction(failed, '释放环境', now);
  assert.equal(getExecution(released, now).failed, result.failed);
  assert.equal(getExecution(released, now).ready, 0);
});
