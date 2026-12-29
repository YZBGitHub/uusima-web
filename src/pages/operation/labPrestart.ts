export const statuses = ['待执行', '预启动中', '已就绪', '部分失败', '已释放', '已取消'] as const;
export type Status = typeof statuses[number];
export type Action = '立即执行' | '取消计划' | '释放环境';

export interface LabTask {
  id: string;
  type: '考试' | '实训';
  name: string;
  school: string;
  course: string;
  teacher: string;
  environment: string;
  count: number;
}

export const tasks: LabTask[] = [
  { id: 'ai-exam', type: '考试', name: '人工智能训练师认证考试', school: '中山大学', course: '人工智能基础', teacher: '张宏', environment: '人工智能平台-Jupyter', count: 120 },
  { id: 'nlp', type: '实训', name: '文本分类与情感分析', school: '浙江大学', course: '自然语言处理技术与应用', teacher: '李建军', environment: '人工智能平台-Jupyter', count: 60 },
  { id: 'iot', type: '实训', name: '传感器数据采集', school: '南京大学', course: '物联网技术与应用', teacher: '王敏', environment: '物联网实验环境', count: 48 },
  { id: 'spark', type: '实训', name: 'Spark 分布式计算', school: '武汉大学', course: '大数据分析与处理', teacher: '周伟', environment: '大数据', count: 80 },
  { id: 'python', type: '考试', name: 'Python 程序设计期末考试', school: '浙江大学', course: 'Python 程序设计进阶', teacher: '陈光耀', environment: '人工智能平台-Jupyter', count: 96 },
  { id: 'cv', type: '实训', name: '图像识别模型训练', school: '中山大学', course: '人工智能基础', teacher: '赵文博', environment: '人工智能平台-Jupyter', count: 36 },
];

export interface Plan {
  id: string;
  name: string;
  task: LabTask;
  start: number;
  release: number;
  startedAt?: number;
  cancelledAt?: number;
  releasedAt?: number;
  demoDuration?: number;
  demoFailures?: number;
}

export const minute = 60_000;

export function samplePlans(now: number): Plan[] {
  const base = Math.floor(now / minute) * minute;
  const sample = (index: number, name: string, offset: number): Plan => ({
    id: tasks[index].id,
    name,
    task: tasks[index],
    start: base + offset * minute,
    release: base + (offset + 180) * minute,
  });
  return [
    sample(0, '2027年人工智能训练师认证考试', 60),
    { ...sample(1, '自然语言处理综合实训', -12), demoDuration: 24 * minute },
    sample(2, '物联网应用开发实训', -40),
    { ...sample(3, '大数据分析集中实训', -50), demoFailures: 3 },
    sample(4, 'Python 期末上机考试', -360),
    { ...sample(5, '计算机视觉实训', -480), cancelledAt: base - 540 * minute },
  ];
}

export function validatePlan(plan: Plan, now: number) {
  if (!plan.name.trim()) return '请输入计划名称';
  if (![plan.start, plan.release].every(Number.isFinite)) return '请填写预启动时间和环境释放时间';
  if (plan.start <= now) return '预启动时间必须晚于当前时间';
  if (plan.release <= plan.start) return '环境释放时间必须晚于预启动时间';
  return '';
}

// 根据时间推算模拟进度，离开页面后再次打开也能得到相同的执行结果。
export function getExecution(plan: Plan, now: number) {
  const start = plan.startedAt ?? plan.start;
  const end = plan.releasedAt ?? plan.release;
  const count = plan.task.count;
  const duration = plan.demoDuration ?? 30_000;
  const elapsed = Math.min(now, end) - start;
  const completed = plan.cancelledAt != null ? 0 : Math.floor(count * Math.min(1, Math.max(0, elapsed / duration)));
  const failed = Math.min(plan.demoFailures ?? 0, completed);
  const success = completed - failed;

  let status: Status;
  if (plan.cancelledAt != null) status = '已取消';
  else if (now >= end) status = '已释放';
  else if (now < start) status = '待执行';
  else if (completed < count) status = '预启动中';
  else status = failed ? '部分失败' : '已就绪';

  const ended = status === '已取消' || status === '已释放';
  return { status, success, failed, pending: ended ? 0 : count - completed, ready: ended ? 0 : success };
}

export function availableActions(status: Status): Action[] {
  if (status === '待执行') return ['立即执行', '取消计划'];
  if (status === '预启动中' || status === '已就绪' || status === '部分失败') return ['释放环境'];
  return [];
}

export function applyAction(plan: Plan, action: Action, now: number): Plan {
  if (!availableActions(getExecution(plan, now).status).includes(action)) return plan;
  switch (action) {
    case '立即执行': return { ...plan, startedAt: now };
    case '取消计划': return { ...plan, cancelledAt: now };
    case '释放环境': return { ...plan, releasedAt: now };
  }
}
