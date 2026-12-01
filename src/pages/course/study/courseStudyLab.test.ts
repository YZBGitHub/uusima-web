import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeCourseCsv, courseLabResultsCsv, parseCourseCsv } from './courseStudyLab';

const sample = 'product,sales\nNotebook,120\nPen,80\nNotebook,\nPen,100\nBag,200\nNotebook,160';

test('销售实验对真实输入清洗、统计和分组汇总，修改数据会改变结果', () => {
  const result = analyzeCourseCsv(sample, 'product', 'sales');
  assert.equal(result.totalRows, 6);
  assert.equal(result.validRows, 5);
  assert.equal(result.removedRows, 1);
  assert.equal(result.missingValues, 1);
  assert.equal(result.sum, 660);
  assert.equal(result.mean, 132);
  assert.equal(result.min, 80);
  assert.equal(result.max, 200);
  assert.deepEqual(result.groups, [
    { label: 'Notebook', total: 280, count: 2, average: 140 },
    { label: 'Pen', total: 180, count: 2, average: 90 },
    { label: 'Bag', total: 200, count: 1, average: 200 },
  ]);
  assert.equal(analyzeCourseCsv(sample.replace('Notebook,120', 'Notebook,220'), 'product', 'sales').sum, 760);
});

test('CSV 支持带逗号、换行及转义引号的分类，空行跳过而缺失记录被清洗', () => {
  const csv = '\uFEFFproduct,sales\r\n"Notebook, A",10\r\n"Pen ""Blue""",20\r\n"Two\nlines",30\r\n\r\n,40\r\nBag,\r\n';
  const result = analyzeCourseCsv(csv, 'product', 'sales');
  assert.equal(result.totalRows, 5);
  assert.equal(result.validRows, 3);
  assert.equal(result.sum, 60);
  assert.equal(result.missingLabels, 1);
  assert.equal(result.missingValues, 1);
  assert.deepEqual(result.groups.map(group => group.label), ['Notebook, A', 'Pen "Blue"', 'Two\nlines']);
});

test('无效 CSV、列选择和数值有可读错误，零及负数属于有效观测', () => {
  for (const bad of ['', 'product,sales', 'product,product\nA,1', 'product,\nA,1', 'product,sales\nA,1,2', 'product,sales\n"A,2']) assert.throws(() => parseCourseCsv(bad));
  assert.throws(() => analyzeCourseCsv('product,sales\nA,NaN', 'product', 'sales'), /有限数值/);
  assert.throws(() => analyzeCourseCsv('product,sales\nA,Infinity', 'product', 'sales'), /有限数值/);
  assert.throws(() => analyzeCourseCsv('product,sales\nA,1e309', 'product', 'sales'), /有限数值/);
  assert.throws(() => analyzeCourseCsv('product,sales\nA,0x10', 'product', 'sales'), /有限数值/);
  assert.throws(() => analyzeCourseCsv(sample, 'unknown', 'sales'), /找不到分类列/);
  assert.throws(() => analyzeCourseCsv(sample, 'product', 'product'), /不同列/);
  assert.throws(() => analyzeCourseCsv('product,sales\nA,\n,1', 'product', 'sales'), /没有有效数据/);
  const result = analyzeCourseCsv('product,sales\nA,0\nB,-12.5\nB,2.5', 'product', 'sales');
  assert.equal(result.sum, -10);
  assert.equal(result.min, -12.5);
  assert.equal(result.validRows, 3);
});

test('限制过大输入与数值溢出，导出 CSV 保留真实汇总并转义公式分类', () => {
  assert.throws(() => parseCourseCsv('x'.repeat(50001)), /50000/);
  assert.throws(() => parseCourseCsv(`product,sales\n${Array(501).fill('A,1').join('\n')}`), /500 行/);
  assert.throws(() => analyzeCourseCsv('product,sales\nA,1e308\nB,1e308', 'product', 'sales'), /数值范围/);
  const result = analyzeCourseCsv('product,sales\n"=HYPERLINK(""bad"")",10\nBag,20', 'product', 'sales');
  const exported = courseLabResultsCsv(result);
  assert.match(exported, /"'=HYPERLINK/);
  assert.match(exported, /"Bag","20","1","20"/);
});
