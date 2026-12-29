import React from 'react';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import StudentExams, { examAppUrl, examStatus, monthDays, remainingTime } from './StudentExams';

test('学生考试列表、今日考试及移动端入口使用截图对应的状态和链接', t => {
  t.mock.method(Date, 'now', () => new Date(2027, 10, 1, 23, 59, 59).getTime() - (307 * 86400 + 7 * 3600 + 105) * 1000);
  const html = renderToStaticMarkup(<StudentExams />);
  assert.equal(examAppUrl, 'https://www.uusima.com/exam-app/home');
  for (const label of ['常规考试', '认证测评', '竞赛', '考试日历', '今日考试', '307天 07 : 01 : 45', '进入考试', '复制链接']) {
    assert.ok(html.includes(label), label);
  }
  assert.equal(html.match(/>测试一下随机抽题<\/h3>/g)?.length, 2);
  assert.equal(html.split(`href="${examAppUrl}"`).length - 1, 3);
  assert.match(html, /src="\/exam-app-qr.png"/);
});

test('按当地日期显示完整周，处理跨年、闰月和六行日历', () => {
  const days = monthDays(new Date(2026, 11, 29));
  assert.equal(days.length, 35);
  assert.deepEqual(days[0], new Date(2026, 10, 29));
  assert.deepEqual(days.at(-1), new Date(2027, 0, 2));
  assert.equal(monthDays(new Date(2026, 7, 1)).length, 42);
  assert.ok(monthDays(new Date(2028, 1, 1)).some(day => day.getMonth() === 1 && day.getDate() === 29));
});

test('考试状态在起止秒切换，倒计时不会出现负值', () => {
  const exam = { category: '常规考试' as const, name: '测试', major: '传感器', sessions: 1,
    start: '2026-12-29 10:00:00', end: '2026-12-29 10:59:59' };
  const start = new Date(2026, 11, 29, 10).getTime();
  const end = new Date(2026, 11, 29, 11).getTime();
  assert.equal(examStatus(exam, start - 1), '未开始');
  assert.equal(examStatus(exam, start), '进行中');
  assert.equal(examStatus(exam, end - 1), '进行中');
  assert.equal(examStatus(exam, end), '已结束');
  assert.equal(remainingTime(exam.end, end + 1000), '0天 00 : 00 : 00');
});
