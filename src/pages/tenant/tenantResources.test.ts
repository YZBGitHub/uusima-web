import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultQuotas, readQuotas, resources, validLimit } from './tenantResources';

test('各项用量明细与总览一致，实验时长仅展示用量', () => {
  assert.deepEqual(Object.values(resources).map(item => [item.remaining, item.used]), [
    [11426011788, 198990212], [5208236, 11558], [0, 5], [20, 0],
  ]);
  for (const item of Object.values(resources)) {
    assert.equal(item.total, item.remaining + item.used);
  }
  assert.ok(!('duration' in defaultQuotas));
  assert.equal(defaultQuotas.token.enabled, false);
  assert.equal(defaultQuotas.ppt.limit, 5);
  assert.equal(defaultQuotas.industry.limit, 1000);
});

test('限额接受零和安全整数，拒绝负值、小数和非法数值', () => {
  for (const value of [0, 5, 5000000, 11426011788]) assert.ok(validLimit(value));
  for (const value of [-1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) assert.ok(!validLimit(value));
});

test('按租户恢复账号限额，不可用或损坏的配置回退到默认值', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const saved = { ...defaultQuotas, ppt: { enabled: true, limit: 11, accounts: { '1': 0 } } };
  const values: Record<string, string> = {
    first: JSON.stringify(saved),
    invalid: JSON.stringify({ ...saved, ppt: { ...saved.ppt, accounts: { '1': -1 } } }),
    broken: '{',
  };
  try {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true, value: { getItem: (key: string) => values[key] },
    });
    assert.deepEqual(readQuotas('first'), saved);
    for (const key of ['second', 'invalid', 'broken']) assert.deepEqual(readQuotas(key), defaultQuotas);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});
