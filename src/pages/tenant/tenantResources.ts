// 用量与成员管理中的演示账号按 ID 对应，概览和明细共用同一组数量。
function resource(name: string, unit: string, remaining: number, usage: Record<string, number>) {
  const used = Object.values(usage).reduce((sum, value) => sum + value, 0);
  const total = remaining + used;
  return { name, unit, remaining, usage, used, total, percentage: total ? Math.round(100 * remaining / total) : 0 };
}

export const resources = {
  token: resource('Token', 'Token', 11426011788, { '1': 120000000, '2': 78990212 }),
  duration: resource('实验时长', '分钟', 5208236, { '1': 7020, '2': 4538 }),
  ppt: resource('AI-PPT', '次', 0, { '1': 2, '2': 3 }),
  industry: resource('产业适配（单专业）-陆产通', '次', 20, { '1': 0, '2': 0 }),
};

export type ResourceId = keyof typeof resources;
export type QuotaId = Exclude<ResourceId, 'duration'>;
export interface Quota {
  enabled: boolean;
  limit: number;
  accounts: Record<string, number>;
}

export const defaultQuotas: Record<QuotaId, Quota> = {
  token: { enabled: false, limit: 5000000, accounts: {} },
  ppt: { enabled: true, limit: 5, accounts: {} },
  industry: { enabled: true, limit: 1000, accounts: {} },
};

export function validLimit(value: number) {
  return Number.isSafeInteger(value) && value >= 0;
}

export function readQuotas(storageKey: string) {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
    if (saved && Object.keys(defaultQuotas).every(key => {
      const quota: Quota = saved[key];
      return typeof quota?.enabled === 'boolean' && validLimit(quota.limit) &&
        quota.accounts && typeof quota.accounts === 'object' && Object.values(quota.accounts).every(validLimit);
    })) return saved as typeof defaultQuotas;
  } catch {
    // 本地存储不可用时仍允许查看用量。
  }
  return defaultQuotas;
}
