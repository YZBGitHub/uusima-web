export interface ChapterTaskStep {
  id: string;
  code: string;
  name: string;
  type: 'experiment' | 'theory';
  agentEnabled: boolean;
  selected: boolean;
}

export interface ChapterProjectNode {
  id: string;
  title: string;
  collapsed: boolean;
  tasks: ChapterTaskStep[];
}

export const DEFAULT_CLASS_OPTIONS = [
  '人工智能2101班',
  '人工智能2102班',
  '大数据应用2101班',
  '软件工程2103班',
  '物联网工程2201班',
  '计算机2101班'
];

const STUDENT_NAMES = [
  '张子轩', '李雨桐', '王俊杰', '陈思琪', '杨浩然', '赵若涵',
  '刘佳宁', '周宇航', '吴欣怡', '徐梓涵', '孙嘉豪', '胡诗涵',
  '朱一鸣', '高雨欣', '林子墨', '何思远', '郭佳琪', '马天宇',
  '罗欣然', '梁博文', '宋语桐', '郑浩宇', '谢婉清', '韩嘉诚',
  '唐可欣', '冯奕辰', '于梦瑶', '董泽楷', '萧晨曦', '程子悦'
];

export interface ClassStudent {
  id: string;
  studentNo: string;
  name: string;
  className: string;
}

// 与下发弹窗的演示班级一致，每个班级保留独立的学生身份。
export function getClassStudents(className: string): ClassStudent[] {
  const classIndex = DEFAULT_CLASS_OPTIONS.indexOf(className);
  if (classIndex < 0) return [];
  return STUDENT_NAMES.map((name, index) => {
    const studentNo = `2022${String(classIndex + 1).padStart(2, '0')}${String(index + 1).padStart(2, '0')}`;
    return { id: studentNo, studentNo, name, className };
  });
}

export function getDispatchedStudentIds(className: string, studentGroup: string): string[] {
  const students = getClassStudents(className);
  const selected = studentGroup.startsWith('第一实验小组') ? students.slice(0, 15)
    : studentGroup.startsWith('第二实验小组') ? students.slice(15)
    : studentGroup.startsWith('学业攻坚小组') ? students.slice(0, 6)
    : students;
  return selected.map(student => student.id);
}

export interface TaskConfiguration {
  targetClass: string;
  studentIds: string[];
  chapterProjects: ChapterProjectNode[];
  allowStudentViewScore?: boolean;
  status: '进行中' | '已归档' | '已取消';
  totalCount: number;
}

export interface EditableTeachingTask extends TaskConfiguration {
  id: string;
  name: string;
  courseTitle: string;
  type: '练习任务' | '实训任务' | '考试任务';
  duration: number;
  timeType?: 'duration' | 'deadline';
  deadline?: string;
}

export interface TaskConfigurationUpdate {
  allowStudentViewScore: boolean;
  chapterAgents: Record<string, boolean>;
  additionalStudentIds: string[];
}

export function chapterAgentKey(projectId: string, stepId: string): string {
  return `${projectId}:${stepId}`;
}

export function updateTaskConfiguration<T extends TaskConfiguration>(task: T, update: TaskConfigurationUpdate): T {
  if (task.status !== '进行中') return task;

  const classStudentIds = new Set(getClassStudents(task.targetClass).map(student => student.id));
  const studentIds = [...new Set([
    ...task.studentIds,
    ...update.additionalStudentIds.filter(id => classStudentIds.has(id))
  ])];

  return {
    ...task,
    allowStudentViewScore: update.allowStudentViewScore,
    studentIds,
    totalCount: studentIds.length,
    chapterProjects: task.chapterProjects.map(project => ({
      ...project,
      tasks: project.tasks.map(step => {
        const enabled = update.chapterAgents[chapterAgentKey(project.id, step.id)];
        return step.selected && step.type === 'experiment' && typeof enabled === 'boolean'
          ? { ...step, agentEnabled: enabled }
          : step;
      })
    }))
  };
}
