import { useEffect, useState } from 'react';
import { generateChapterProjects, type TaskDispatchModalProps } from './TeacherTaskDispatchModal';
import { DEFAULT_CLASS_OPTIONS, getClassStudents, type EditableTeachingTask } from './teacherTaskConfiguration';

export interface Grade {
  score: number;
  comment: string;
}

export interface TaskItem extends EditableTeachingTask {
  school: string;
  teacher: string;
  auditStatus: '审核通过' | '审核中' | '未通过';
  dispatchTime: string;
  product: string;
  submittedCount: number;
  grades?: Record<string, Grade>;
  reportSummary?: string;
}

const localTeacher = { school: '中山大学', teacher: '杨振邦' };

export function isMyTask(task: TaskItem) {
  return task.teacher === localTeacher.teacher && task.school === localTeacher.school;
}

// 教师端原有演示任务。
const INITIAL_TASKS: Omit<TaskItem, 'targetClass' | 'studentIds' | 'chapterProjects' | 'school' | 'teacher'>[] = [
  {
    id: '1',
    courseTitle: 'AI学伴-功能演示',
    name: 'AI学伴-功能演示 1789454686416',
    type: '实训任务',
    status: '进行中',
    auditStatus: '审核通过',
    dispatchTime: '2026-9-15 14:44:54',
    product: 'AI学伴产品',
    duration: 1000,
    submittedCount: 0,
    totalCount: 6
  },
  {
    id: '2',
    courseTitle: '自然语言处理技术与应用',
    name: '自然语言处理技术与应用17888240735441',
    type: '实训任务',
    status: '进行中',
    auditStatus: '审核通过',
    dispatchTime: '2026-9-8 10:32:03',
    product: 'AI学伴产品',
    duration: 1000,
    submittedCount: 0,
    totalCount: 6
  },
  {
    id: '3',
    courseTitle: '智慧园区-虚拟实验台',
    name: '智慧园区-虚实验台V1.21781611613917',
    type: '实训任务',
    status: '进行中',
    auditStatus: '审核通过',
    dispatchTime: '2026-6-16 20:07:16',
    product: '智慧园区云部',
    duration: 1000,
    submittedCount: 0,
    totalCount: 4
  },
  {
    id: '4',
    courseTitle: '硬件模块开发实践',
    name: '硬件模块-任务名称仅针对下发',
    type: '实训任务',
    status: '进行中',
    auditStatus: '审核通过',
    dispatchTime: '2025-12-18 21:57:09',
    product: '硬件开发平台',
    duration: 1000,
    submittedCount: 1,
    totalCount: 4
  },
  {
    id: '5',
    courseTitle: '智慧水务业务开发',
    name: '智慧水务1765818101176',
    type: '练习任务',
    status: '进行中',
    auditStatus: '审核通过',
    dispatchTime: '2025-12-16 01:01:49',
    product: '智慧水务系统',
    duration: 1000,
    submittedCount: 0,
    totalCount: 4
  },
  {
    id: '6',
    courseTitle: '硬件模块开发实践',
    name: '硬件模块1765817675729',
    type: '实训任务',
    status: '进行中',
    auditStatus: '审核通过',
    dispatchTime: '2025-12-16 00:54:48',
    product: '硬件开发平台',
    duration: 1000,
    submittedCount: 1,
    totalCount: 4
  },
  {
    id: '7',
    courseTitle: '计算机专业业务开发',
    name: '计算机专业业务开发-计算机类1765106285345',
    type: '实训任务',
    status: '进行中',
    auditStatus: '审核通过',
    dispatchTime: '2025-12-7 19:22:45',
    product: '云端实训产品',
    duration: 1000,
    submittedCount: 1,
    totalCount: 1
  },
  {
    id: '8',
    courseTitle: '智慧水务业务开发',
    name: '智慧水务业务开发1765105085376',
    type: '实训任务',
    status: '进行中',
    auditStatus: '审核通过',
    dispatchTime: '2025-12-7 18:24:06',
    product: '云端实训产品',
    duration: 1000,
    submittedCount: 0,
    totalCount: 1
  },
  {
    id: '9',
    courseTitle: 'AI视觉图像处理',
    name: 'AI视觉图像处理业务开发1765102965911',
    type: '实训任务',
    status: '进行中',
    auditStatus: '审核通过',
    dispatchTime: '2025-12-7 10:23:18',
    product: 'AI视觉产品',
    duration: 1000,
    submittedCount: 0,
    totalCount: 1
  },
  {
    id: '10',
    courseTitle: '网络安全基础',
    name: '网络安全渗透实训考核20250912001',
    type: '考试任务',
    status: '已归档',
    auditStatus: '审核通过',
    dispatchTime: '2025-09-12 09:00:00',
    product: '网络安全防线产品',
    duration: 120,
    submittedCount: 28,
    totalCount: 28
  }
];

const schoolExamples = [
  { id: 'nlp-lab', name: '中文分词与词频统计', school: '浙江大学', teacher: '李建军', courseTitle: '自然语言处理技术与应用', type: '实训任务', classIndex: 0, submittedCount: 23, duration: 90,
    reportSummary: '对语料进行分词和停用词过滤，并比较处理前后的词频。加入自定义词典后，复合词的切分更准确。' },
  { id: 'ai-quiz', name: '监督学习基础练习', school: '中山大学', teacher: '张宏', courseTitle: '人工智能基础', type: '练习任务', classIndex: 1, submittedCount: 18, duration: 45,
    reportSummary: '完成分类与回归题目，整理了训练集和测试集的划分方法，并用混淆矩阵分析误分类样本。' },
  { id: 'iot-exam', name: '物联网应用阶段考试', school: '南京大学', teacher: '王敏', courseTitle: '物联网技术与应用', type: '考试任务', classIndex: 4, submittedCount: 28, duration: 120,
    reportSummary: '完成设备接入、采集和上报，记录了网络断开及恢复后的数据变化，验证重连后的消息接收情况。' },
  { id: 'data-lab', name: '销售数据清洗与分析', school: '武汉大学', teacher: '周伟', courseTitle: '大数据分析与处理', type: '实训任务', classIndex: 2, submittedCount: 16, duration: 100,
    reportSummary: '按订单编号去重，检查空值，按地区汇总销售额。复核发现时区差异会影响每日统计结果。' },
  { id: 'python-quiz', name: '迭代器与生成器练习', school: '浙江大学', teacher: '陈光耀', courseTitle: 'Python 程序设计进阶', type: '练习任务', classIndex: 3, submittedCount: 12, duration: 60,
    reportSummary: '分别用列表和生成器读取文件，比较两种方案的内存占用，并补充了空文件测试。' },
  { id: 'ai-exam-final', name: '人工智能基础期末考试', school: '中山大学', teacher: '赵文博', courseTitle: '人工智能基础', type: '考试任务', classIndex: 1, submittedCount: 30, duration: 90,
    reportSummary: '完成模型训练与评估，比较不同学习率下的收敛速度，并说明如何从验证集曲线识别过拟合。' },
] as const;

export function initialTasks(): TaskItem[] {
  const mine = INITIAL_TASKS.map(task => ({ ...task, ...localTeacher, targetClass: DEFAULT_CLASS_OPTIONS[0] }));
  const others = schoolExamples.map(({ classIndex, ...task }, i) => ({
    ...task, targetClass: DEFAULT_CLASS_OPTIONS[classIndex], totalCount: 30,
    status: '进行中' as const, auditStatus: '审核通过' as const, product: task.courseTitle,
    dispatchTime: `2026-12-${18 - i} 09:00:00`,
  }));
  return [...others, ...mine].map(task => ({
    ...task,
    studentIds: getClassStudents(task.targetClass).slice(0, task.totalCount).map(student => student.id),
    chapterProjects: generateChapterProjects(task.courseTitle),
  }));
}

type DispatchData = Parameters<NonNullable<TaskDispatchModalProps['onDispatchSuccess']>>[0];

export function createTask(data: DispatchData): TaskItem {
  const { taskName, taskType, courseTitle, targetClass, studentIds, chapterProjects, duration, timeType, deadline, allowStudentViewScore } = data;
  const product = courseTitle.includes('智慧水务') ? '智慧水务系统'
    : courseTitle.includes('智慧园区') ? '智慧园区云部'
    : courseTitle.includes('硬件') ? '硬件开发平台' : 'AI学伴产品';
  return {
    ...localTeacher, id: crypto.randomUUID(), name: taskName, type: taskType,
    courseTitle, targetClass, studentIds, chapterProjects, duration, timeType, deadline, allowStudentViewScore,
    product, status: '进行中', auditStatus: '审核通过', submittedCount: 0, totalCount: studentIds.length,
    dispatchTime: new Date().toLocaleString('zh-CN', { hour12: false }).replace(/\//g, '-'),
  };
}

export function submissionsFor(task: TaskItem) {
  const students = new Map(getClassStudents(task.targetClass).map(s => [s.id, s]));
  const dispatched = new Date(task.dispatchTime.replace(/-/g, '/'));
  return task.studentIds.flatMap((id, index) => {
    const student = students.get(id);
    if (!student) return [];
    const submitted = index < task.submittedCount;
    const grade = task.grades?.[id];
    const score = submitted ? grade?.score ?? [92, null, null, 88, null, 95][index] ?? null : null;
    const submittedAt = new Date(dispatched.getTime() + Math.min(task.duration, 12 + index * 2) * 60_000);
    return [{
      id, name: student.name, submitted, score, comment: grade?.comment ?? '',
      submitTime: submitted ? submittedAt.toLocaleString('zh-CN', { hour12: false }).replace(/\//g, '-') : '-',
      status: !submitted ? '未提交' : score === null ? '待批改' : '已批改',
    }];
  });
}

export function gradeReport(task: TaskItem, studentId: string, grade: Grade): TaskItem {
  if (task.status !== '进行中' || !Number.isFinite(grade.score) || grade.score < 0 || grade.score > 100) return task;
  if (!task.studentIds.slice(0, task.submittedCount).includes(studentId)) return task;
  return { ...task, grades: { ...task.grades, [studentId]: grade } };
}

export function closeTask(task: TaskItem, status: '已取消' | '已归档'): TaskItem {
  return task.status === '进行中' ? { ...task, status } : task;
}

const storageKey = 'uusima.course-tasks.v1';

function loadTasks() {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      const tasks = JSON.parse(saved);
      if (Array.isArray(tasks) && tasks.every(t => t?.id && t.school && t.teacher && Array.isArray(t.studentIds))) {
        return tasks as TaskItem[];
      }
    }
  } catch {
    // 浏览器不支持存储时仍可操作当前页面的演示数据。
  }
  return initialTasks();
}

export function useCourseTasks() {
  const [tasks, setTasks] = useState(loadTasks);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(tasks));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [tasks]);

  function dispatchTask(data: DispatchData) {
    const task = createTask(data);
    setTasks(previous => [task, ...previous]);
  }
  return { tasks, setTasks, dispatchTask, storageError };
}

export type CourseTaskStore = ReturnType<typeof useCourseTasks>;
