import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultHallCourses, filterHallCourses, getPublishedHallCourses, type CourseHallFilters } from './courseHallCatalog';

const filters: CourseHallFilters = { major: '', subcategory: '', type: '', level: '', tag: '', keyword: '', onlyPurchased: false, sort: '综合排序' };

test('课程搜索与专业、子类、类型和我的课程条件取交集', () => {
  const result = filterHallCourses(defaultHallCourses, { ...filters, major: '物联网', subcategory: '行业应用', type: '行业应用课', level: '高职', keyword: '  智慧  ', onlyPurchased: true });
  assert.deepEqual(result.map(course => course.id), [6]);
  assert.deepEqual(filterHallCourses(defaultHallCourses, { ...filters, major: '人工智能', subcategory: '行业应用' }), []);
  assert.equal(filterHallCourses(defaultHallCourses, { ...filters, keyword: 'ai学伴' })[0]?.id, 'ai-trainer');
  assert.equal(filterHallCourses(defaultHallCourses, { ...filters, tag: '仿真' }).length, 2);
});

test('使用最多排序不改变原课程列表，重置条件后保持原有顺序', () => {
  const ids = defaultHallCourses.map(course => course.id);
  const sorted = filterHallCourses(defaultHallCourses, { ...filters, sort: '使用最多' });
  assert.equal(sorted[0].id, 'ai-trainer');
  assert.equal(sorted[1].id, 4);
  assert.deepEqual(defaultHallCourses.map(course => course.id), ids);
  assert.deepEqual(filterHallCourses(defaultHallCourses, filters).map(course => course.id), ids);
});

test('仅载入已发布自建课程，保留真实封面并正确映射专业与课程类型', () => {
  const published = getPublishedHallCourses(JSON.stringify([
    { id: 1, title: '智能灌溉', status: '已发布', major: '物联网/行业应用', category: '行业应用课', cover: '/cover.png', createdAt: '2026-12-09' },
    { id: 2, title: '未完成课程', status: '草稿' },
    { id: 3, title: '待发布课程', status: '未发布' },
  ]));
  assert.equal(published.length, 1);
  assert.equal(published[0].cover, '/cover.png');
  assert.equal(published[0].major, '物联网');
  assert.equal(published[0].subcategory, '行业应用');
  assert.equal(published[0].type, '行业应用课');
  assert.equal(published[0].isPurchased, true);
  assert.equal(filterHallCourses([...defaultHallCourses, ...published], { ...filters, tag: '自建课程' })[0].title, '智能灌溉');
  assert.equal(filterHallCourses([...defaultHallCourses, ...published], { ...filters, sort: '最新' })[0].title, '智能灌溉');
  assert.deepEqual(getPublishedHallCourses(null), []);
  assert.deepEqual(getPublishedHallCourses('{}'), []);
});
