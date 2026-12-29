import React, { useEffect, useRef, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { mockUsers } from '../system/UsersManagement';
import TenantResourceOverview from './TenantResourceOverview';
import { readQuotas, resources, validLimit, type Quota, type QuotaId, type ResourceId } from './tenantResources';

type Tenant = { id: string; name: string };
type Panel = { type: '用量详情'; id: ResourceId } | { type: '限额设置'; id: QuotaId };
const action = 'text-[#009ff4] hover:underline disabled:cursor-not-allowed disabled:opacity-50 disabled:no-underline';
const tabs = ['资源概览', '套餐用量'] as const;

function LimitInput({ label, value, change }: { label: string; value: number; change: (next: number) => void }) {
  const [empty, setEmpty] = useState(false);
  const button = 'grid h-full w-8 place-items-center border-[#e4eaf4] bg-[#f7f9fb] hover:text-[#009ff4] disabled:text-slate-300';
  return (
    <div className="inline-flex h-8 items-center overflow-hidden rounded-lg border border-[#e4eaf4] bg-white text-[#303133] focus-within:border-[#409eff]">
      <button aria-label={`减少${label}限额`} disabled={!value} className={`${button} border-r`} onClick={() => change(value - 1)}><Minus size={15} strokeWidth={1.5} /></button>
      <input aria-label={`${label}最高限额`} inputMode="numeric" value={empty ? '' : value}
        className="w-[84px] text-center outline-none" onBlur={() => setEmpty(false)}
        onChange={event => {
          const text = event.target.value;
          if (!/^\d*$/.test(text) || !validLimit(Number(text))) return;
          setEmpty(!text);
          if (text) change(Number(text));
        }} />
      <button aria-label={`增加${label}限额`} disabled={!validLimit(value + 1)} className={`${button} border-l`} onClick={() => change(value + 1)}><Plus size={15} strokeWidth={1.5} /></button>
    </div>
  );
}

function AccountDialog({ tenant, panel, quota, save, close }: {
  tenant: Tenant;
  panel: Panel;
  quota?: Quota;
  save: (accounts: Quota['accounts']) => void;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [accounts, setAccounts] = useState<Quota['accounts']>(quota?.accounts ?? {});
  const [query, setQuery] = useState('');
  const resource = resources[panel.id];
  const editing = panel.type === '限额设置' && quota;
  const rows = mockUsers.filter(user => user.name.includes(query.trim()) || user.account.includes(query.trim()));
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  function update(id: string, limit: number) {
    const next = { ...accounts };
    if (limit === quota?.limit) delete next[id];
    else next[id] = limit;
    setAccounts(next);
  }

  return (
    <dialog aria-label={panel.type} ref={ref} onCancel={close}
      className="m-auto max-h-[85vh] w-[760px] max-w-[94vw] rounded-xl bg-white text-sm text-slate-700 shadow-xl backdrop:bg-slate-900/35">
      <header className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
        <h3 className="font-semibold text-base">{resource.name} · {panel.type}</h3>
        <button aria-label="关闭" onClick={close}><X size={18} /></button>
      </header>
      <div className="space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="font-medium">{tenant.name}</span>
          <input type="search" aria-label="搜索账号或姓名" placeholder="搜索账号或姓名" value={query}
            className="rounded border border-slate-200 px-3 py-1.5" onChange={e => setQuery(e.target.value)} />
        </div>
        <p className="text-slate-500">
          {editing ? `默认每个账号限额为 ${editing.limit} ${resource.unit}，单独设置的账号优先使用其个人限额。`
            : `已用 ${resource.used} ${resource.unit}，剩余 ${resource.remaining} ${resource.unit}`}
        </p>
        <div className="overflow-auto">
          <table className="w-full whitespace-nowrap text-left [&_td]:p-3 [&_th]:p-3 [&_th]:font-normal">
            <thead className="bg-[#e8f2ff] text-slate-500">
              <tr><th>使用账号</th><th>姓名</th><th>已用</th>{editing && <th>最高限额</th>}</tr>
            </thead>
            <tbody>
              {rows.map(user => <tr key={user.id} className="border-b border-slate-100">
                <td>{user.account}</td><td>{user.name}</td><td>{resource.usage[user.id] ?? 0} {resource.unit}</td>
                {editing && <td>
                  <div className="flex items-center gap-3">
                    <LimitInput label={user.name} value={accounts[user.id] ?? editing.limit} change={value => update(user.id, value)} />
                    <button className={action} disabled={accounts[user.id] === undefined} onClick={() => update(user.id, editing.limit)}>恢复默认</button>
                  </div>
                </td>}
              </tr>)}
            </tbody>
          </table>
          {!rows.length && <p className="py-8 text-center text-slate-500">暂无匹配账号</p>}
        </div>
      </div>
      <footer className="flex justify-end gap-3 border-t border-slate-100 px-6 py-4">
        <button className="rounded border border-slate-200 px-4 py-1.5 hover:bg-slate-50" onClick={close}>{editing ? '取消' : '关闭'}</button>
        {editing && <button className="rounded bg-[#1890ff] px-4 py-1.5 text-white hover:bg-blue-600" onClick={() => save(accounts)}>保存</button>}
      </footer>
    </dialog>
  );
}

export default function OnlineTenantResources({ tenant }: { tenant: Tenant }) {
  const [tab, setTab] = useState<typeof tabs[number]>('资源概览');
  const storageKey = `uusima.online-tenant.${tenant.id}.quotas.v1`;
  const [quotas, setQuotas] = useState(() => readQuotas(storageKey));
  const [storageError, setStorageError] = useState(false);
  const [panel, setPanel] = useState<Panel | null>(null);

  function update(id: QuotaId, patch: Partial<Quota>) {
    const next = { ...quotas, [id]: { ...quotas[id], ...patch } };
    setQuotas(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }

  return (
    <div className="flex h-full flex-col bg-white">
      <div className="flex shrink-0 gap-8 border-b border-slate-200 px-6" role="tablist" aria-label="租户资源">
        {tabs.map(name => <button key={name} role="tab" aria-selected={tab === name} tabIndex={tab === name ? 0 : -1}
          onKeyDown={event => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            event.preventDefault();
            const index = name === tabs[0] ? 1 : 0;
            setTab(tabs[index]);
            event.currentTarget.parentElement?.querySelectorAll('button')[index].focus();
          }}
          onClick={() => setTab(name)}
          className={`border-b-2 py-3 text-sm hover:text-[#1890ff] ${tab === name ? 'border-[#1890ff] font-medium text-[#1890ff]' : 'border-transparent text-slate-600'}`}>
          {name}
        </button>)}
      </div>
      <div role="tabpanel" aria-label={tab} className="min-h-0 flex-1 overflow-auto">
        {tab === '资源概览' ? <TenantResourceOverview tenantType="online" /> : (
          <div className="px-2 py-3">
            {storageError && <p role="alert" className="mb-3 px-3 text-sm text-amber-700">无法保存到浏览器，本次更改仅在弹窗内有效。</p>}
            <table aria-label="套餐用量" className="w-full min-w-[1100px] table-fixed whitespace-nowrap text-left text-sm text-[#333] [&_th]:h-[50px] [&_th]:px-3 [&_th]:font-normal [&_td]:h-[50px] [&_td]:px-3">
              <colgroup>
                <col className="w-[24.4%]" /><col className="w-[16.2%]" /><col />
                <col className="w-[15%]" /><col className="w-[max(17%,228px)]" /><col className="w-[max(11%,164px)]" />
              </colgroup>
              <thead className="text-[#667389] [&_th]:bg-[#e7f1ff]">
                <tr>
                  <th className="rounded-l-lg">项目</th><th>剩余</th><th>已用</th>
                  <th className="text-center">限额开关</th><th className="text-center">最高限额(按账号)</th><th className="rounded-r-lg text-center">操作</th>
                </tr>
              </thead>
              <tbody>
                {(Object.keys(resources) as ResourceId[]).map(id => {
                  const item = resources[id];
                  const quota = id === 'duration' ? null : quotas[id];
                  return (
                    <tr key={id} className="border-b border-[#e4eaf4] hover:bg-slate-50/60">
                      <td>{item.name}</td><td>{item.remaining}</td><td>{item.used}</td>
                      <td>
                        {id !== 'duration' && <button role="switch" aria-checked={quota.enabled} aria-label={`${item.name}限额开关`}
                          onClick={() => update(id, { enabled: !quota.enabled })}
                          className={`mx-auto flex items-center gap-4 ${quota.enabled ? 'text-[#009ff4]' : 'text-[#99a6ba]'}`}>
                          {quota.enabled ? '有限制' : '无限制'}
                          <span className={`flex h-5 w-10 items-center rounded-full p-0.5 transition-colors ${quota.enabled ? 'bg-[#009ff4]' : 'bg-[#e6ebf2]'}`}>
                            <span className={`size-4 rounded-full bg-white transition-transform ${quota.enabled ? 'translate-x-5' : ''}`} />
                          </span>
                        </button>}
                      </td>
                      <td className="text-center text-[#95a4bc]">
                        {id === 'duration' ? '–' : !quota.enabled ? quota.limit :
                          <div className="flex items-center justify-center gap-2 text-[#74829a]">
                            <LimitInput label={item.name} value={quota.limit} change={limit => update(id, { limit })} />
                            {item.unit}
                          </div>}
                      </td>
                      <td>
                        <div className="flex justify-end gap-4">
                          {id !== 'duration' && <button className={action} disabled={!quota.enabled}
                            onClick={() => setPanel({ type: '限额设置', id })}>限额设置</button>}
                          <button className={action} onClick={() => setPanel({ type: '用量详情', id })}>用量详情</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {panel && <AccountDialog tenant={tenant} panel={panel} quota={panel.id === 'duration' ? undefined : quotas[panel.id]}
        close={() => setPanel(null)} save={accounts => {
          if (panel.type === '限额设置') update(panel.id, { accounts });
          setPanel(null);
        }} />}
    </div>
  );
}
