export type CourseCoverTheme = 'mobile' | 'agriculture' | 'learning' | 'code' | 'chip' | 'prism' | 'aurora' | 'rings';

export interface HallCourse {
  id: string | number;
  title: string;
  category: string;
  students: number;
  desc: string;
  isPurchased: boolean;
  isCustom?: boolean;
  gradient?: string;
  cover?: string;
  theme: CourseCoverTheme;
  major: string;
  subcategory: string;
  type: string;
  level: string;
  createdAt?: string;
}

export const courseMajors = ['全部专业', '物联网', '人工智能', '工业互联网', '大数据', '区块链', '商科', '专业技术', '岗位课程'];
export const courseTypes = ['岗位技能认证', '基础通识', '专业基础课', '专业核心课', '行业应用课', '技能课程', '岗位认证课'];
export const courseLevels = ['中职', '高职', '本科'];
export const courseSorts = ['综合排序', '最新', '使用最多'];

const originalCourses = [
    {
      id: 'ai-trainer',
      title: 'AI学伴-人工智能训练师（高级工）软件版',
      category: '人工智能/机器学习',
      students: 520,
      desc: '人工智能训练师（高级工）无人超市商品智慧结算与业务优化...',
      isPurchased: true,
      gradient: 'from-blue-600 to-indigo-600'
    },
    {
      id: 1,
      title: '边缘计算技术应用',
      category: '物联网/边缘计算',
      students: 191,
      desc: '《边缘计算技术应用》课程通...',
      isPurchased: false,
      gradient: 'from-indigo-400 to-indigo-300'
    },
    {
      id: 2,
      title: '软件测试技术',
      category: '物联网/通用',
      students: 111,
      desc: '《软件测试技术》针对不同软...',
      isPurchased: false,
      gradient: 'from-blue-400 to-blue-300'
    },
    {
      id: 3,
      title: '系统运维技术',
      category: '物联网/通用',
      students: 195,
      desc: '本课程围绕智慧果园、智慧家...',
      isPurchased: false,
      gradient: 'from-indigo-500 to-indigo-400'
    },
    {
      id: 4,
      title: '物联网嵌入式技术（仿真）',
      category: '物联网/嵌入式系统',
      students: 368,
      desc: '物联网嵌入式技术（仿真）',
      isPurchased: false,
      gradient: 'from-blue-500 to-indigo-500'
    },
    {
      id: 5,
      title: '传感器技术应用（仿真）',
      category: '物联网/传感器',
      students: 250,
      desc: '传感器技术应用（仿真）',
      isPurchased: false,
      gradient: 'from-indigo-400 to-purple-400'
    },
    {
      id: 6,
      title: '智慧行业应用开发-牧场、家居、温室',
      category: '物联网/行业应用',
      students: 249,
      desc: '本课程以项目式和任务式驱动...',
      isPurchased: true,
      gradient: 'from-indigo-400 to-blue-400'
    },
    {
      id: 7,
      title: '数字孪生应用开发',
      category: '物联网/前端与可视化',
      students: 44,
      desc: '结合Three.js实现工业级数字孪...',
      isPurchased: false,
      gradient: 'from-blue-500 to-indigo-500'
    },
    {
      id: 8,
      title: '工业自动化与PLC编程',
      category: '工业互联网/自动控制',
      students: 120,
      desc: '涵盖常见PLC接口与现场总线系统设计...',
      isPurchased: true,
      gradient: 'from-slate-600 to-slate-400'
    }
  ];

const themes: CourseCoverTheme[] = ['mobile', 'aurora', 'code', 'chip', 'prism', 'learning', 'agriculture', 'rings', 'mobile'];
const types = ['岗位认证课', '专业核心课', '专业基础课', '专业核心课', '专业基础课', '专业基础课', '行业应用课', '行业应用课', '技能课程'];

export const defaultHallCourses: HallCourse[] = originalCourses.map((course, index) => ({
  ...course,
  major: course.category.split('/')[0],
  subcategory: course.category.split('/')[1],
  theme: themes[index],
  type: types[index],
  level: '高职',
}));

export function getPublishedHallCourses(value: string | null): HallCourse[] {
  if (!value) return [];
  const courses: unknown = JSON.parse(value);
  if (!Array.isArray(courses)) return [];
  return courses.filter(course => course && course.status === '已发布' && typeof course.title === 'string').map(course => {
    const major = typeof course.major === 'string' ? course.major : '';
    return {
      ...course,
      category: major || course.category || '自建课程',
      major: major.split('/')[0],
      subcategory: major.split('/')[1] || '',
      type: course.category || '',
      level: course.level || '',
      students: course.students ?? 86,
      desc: course.desc || '自建特色实训课程',
      isPurchased: true,
      isCustom: true,
      theme: 'mobile' as const,
    };
  });
}

export interface CourseHallFilters {
  major: string;
  subcategory: string;
  type: string;
  level: string;
  tag: string;
  keyword: string;
  onlyPurchased: boolean;
  sort: string;
}

export function filterHallCourses(courses: HallCourse[], filters: CourseHallFilters): HallCourse[] {
  const keyword = filters.keyword.trim().toLocaleLowerCase();
  const filtered = courses.filter(course => {
    if (filters.onlyPurchased && !course.isPurchased) return false;
    if (filters.major && course.major !== filters.major) return false;
    if (filters.subcategory && course.subcategory !== filters.subcategory) return false;
    if (filters.type && course.type !== filters.type) return false;
    if (filters.level && course.level !== filters.level) return false;
    if (filters.tag === '自建课程' && !course.isCustom) return false;
    if (filters.tag && filters.tag !== '自建课程' && !course.title.includes(filters.tag)) return false;
    return !keyword || course.title.toLocaleLowerCase().includes(keyword);
  });
  if (filters.sort === '使用最多') filtered.sort((a, b) => b.students - a.students);
  if (filters.sort === '最新') filtered.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  return filtered;
}
