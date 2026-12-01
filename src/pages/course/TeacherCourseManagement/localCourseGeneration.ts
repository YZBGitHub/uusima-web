import {
  AI_COURSE_MAX_FILE_SIZE,
  AI_COURSE_MAX_FILES,
  AI_COURSE_MAX_TOTAL_SIZE,
  type AiCourseSource,
  type AiCourseTaskType,
  type AiCourseTask,
  type CourseGenerationRequest,
  type CourseGenerationResponse,
  type GeneratedCoursePlan,
} from './aiCourseModel';
import { createCourseExampleTask } from '../../../data/courseStudyExamples';

const MAX_DOCUMENT_TEXT = 100_000;
const WORD_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const TASK_TYPES: AiCourseTaskType[] = ['text', 'video', 'exercise', 'experiment', 'report'];

export class CourseInputError extends Error {}

function requiredText(value: unknown, label: string, max = 500): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max) {
    throw new CourseInputError(`${label}为空或超出长度限制`);
  }
  return value.trim();
}

/** Validate structured teaching material as data; never accept script/data URLs from model output. */
function normalizeTaskMaterials(task: Record<string, unknown>, previous?: AiCourseTask): Partial<AiCourseTask> {
  const material: Partial<AiCourseTask> = {};
  for (const key of ['imageUrl', 'videoUrl', 'posterUrl', 'subtitlesUrl'] as const) {
    const value = task[key] === undefined ? previous?.[key] : task[key];
    if (value === undefined) continue;
    const url = requiredText(value, '教学资源地址', 2000);
    const localExample = /^\/course-examples\/[a-z0-9_./-]+$/i.test(url) && !url.includes('..') && !url.includes('//');
    let remoteMedia = false;
    try {
      const parsed = new URL(url);
      remoteMedia = ['http:', 'https:'].includes(parsed.protocol) && !parsed.username && !parsed.password && !/[\u0000-\u0020]/.test(url);
    } catch { /* Relative media must be inside the bundled examples directory. */ }
    if (!localExample && !remoteMedia) throw new CourseInputError('教学资源地址仅支持本地示例资源或 HTTP(S) 地址');
    material[key] = url;
  }
  const questions = task.questions === undefined ? previous?.questions : task.questions;
  if (questions !== undefined) {
    if (!Array.isArray(questions) || questions.length < 1 || questions.length > 20) throw new CourseInputError('习题应包含 1 至 20 道题目');
    const ids = new Set<string>();
    material.questions = questions.map(entry => {
      if (!entry || typeof entry !== 'object') throw new CourseInputError('习题数据无效');
      const question = entry as Record<string, unknown>;
      const id = requiredText(question.id, '习题标识', 200);
      if (ids.has(id)) throw new CourseInputError('习题标识重复');
      ids.add(id);
      if (!Array.isArray(question.options) || question.options.length < 2 || question.options.length > 8) throw new CourseInputError('每题应包含 2 至 8 个选项');
      if (typeof question.answerIndex !== 'number' || !Number.isInteger(question.answerIndex) || question.answerIndex < 0 || question.answerIndex >= question.options.length) throw new CourseInputError('习题正确答案超出选项范围');
      return {
        id, prompt: requiredText(question.prompt, '题目正文', 2000),
        options: question.options.map(option => requiredText(option, '习题选项', 1000)),
        answerIndex: question.answerIndex,
        explanation: requiredText(question.explanation, '答案解析', 3000),
      };
    });
  }
  const lab = task.lab === undefined ? previous?.lab : task.lab;
  if (lab !== undefined) {
    if (!lab || typeof lab !== 'object') throw new CourseInputError('实验数据配置无效');
    const data = lab as Record<string, unknown>;
    const dataset = requiredText(data.dataset, '实验 CSV 数据', 30_000);
    const labelColumn = requiredText(data.labelColumn, '实验分类字段', 100);
    const valueColumn = requiredText(data.valueColumn, '实验数值字段', 100);
    const header = dataset.split(/\r?\n/, 1)[0].split(',').map(value => value.trim());
    if (!header.includes(labelColumn) || !header.includes(valueColumn) || labelColumn === valueColumn) throw new CourseInputError('实验字段应对应 CSV 的不同分类列与数值列');
    material.lab = { dataset, labelColumn, valueColumn, code: requiredText(data.code, '实验参考代码', 20_000) };
  }
  const isExample = task.isExample === undefined ? previous?.isExample : task.isExample;
  if (isExample !== undefined) {
    if (typeof isExample !== 'boolean') throw new CourseInputError('示例材料标识无效');
    material.isExample = isExample;
  }
  return material;
}

/** Existing courses may have unfinished fields; validating them must not invent or replace content. */
export function normalizeExistingPlan(value: unknown): GeneratedCoursePlan {
  if (!value || typeof value !== 'object') throw new CourseInputError('原课程结构无效');
  const plan = value as Record<string, unknown>;
  const text = (value: unknown, label: string, max: number): string => {
    if (typeof value !== 'string' || value.length > max) throw new CourseInputError(`${label}无效或超出长度限制`);
    return value;
  };
  if (!Array.isArray(plan.chapters) || plan.chapters.length > 16) throw new CourseInputError('原课程最多支持 16 个章节');
  if (!Array.isArray(plan.objectives) || plan.objectives.length > 12) throw new CourseInputError('原课程教学目标无效');
  if (typeof plan.totalHours !== 'number' || !Number.isFinite(plan.totalHours) || plan.totalHours < 0 || plan.totalHours > 999) {
    throw new CourseInputError('原课程总学时无效');
  }
  const chapterIds = new Set<number>();
  const taskIds = new Set<string>();
  return {
    title: requiredText(plan.title, '原课程名称', 120),
    category: text(plan.category, '原课程类型', 60),
    desc: text(plan.desc, '原课程简介', 5000),
    audience: text(plan.audience, '原课程适用对象', 500),
    objectives: plan.objectives.map(item => text(item, '原课程教学目标', 1000)),
    totalHours: plan.totalHours,
    chapters: plan.chapters.map(entry => {
      if (!entry || typeof entry !== 'object') throw new CourseInputError('原课程章节数据无效');
      const chapter = entry as Record<string, unknown>;
      if (typeof chapter.id !== 'number' || !Number.isSafeInteger(chapter.id) || chapter.id <= 0 || chapterIds.has(chapter.id)) {
        throw new CourseInputError('原课程章节标识无效或重复');
      }
      chapterIds.add(chapter.id);
      if (!Array.isArray(chapter.tasks) || chapter.tasks.length > 12) throw new CourseInputError('原课程每章最多支持 12 个步骤');
      return {
        id: chapter.id,
        title: requiredText(chapter.title, '原课程章节名称', 200),
        tasks: chapter.tasks.map(entry => {
          if (!entry || typeof entry !== 'object') throw new CourseInputError('原课程教学步骤无效');
          const task = entry as Record<string, unknown>;
          const id = requiredText(task.id, '原课程步骤标识', 200);
          if (taskIds.has(id)) throw new CourseInputError('原课程步骤标识重复');
          taskIds.add(id);
          if (!TASK_TYPES.includes(task.type as AiCourseTaskType)) throw new CourseInputError('原课程教学步骤类型无效');
          if (task.duration !== undefined && (typeof task.duration !== 'number' || !Number.isFinite(task.duration) || task.duration < 0 || task.duration > 1440)) {
            throw new CourseInputError('原课程步骤时长无效');
          }
          return {
            id,
            title: requiredText(task.title, '原课程步骤名称', 200),
            type: task.type as AiCourseTaskType,
            content: text(task.content, '原课程步骤正文', 30_000),
            ...(task.duration === undefined ? {} : { duration: task.duration as number }),
            ...normalizeTaskMaterials(task),
          };
        }),
      };
    }),
  };
}

/** Validate model output; retain only identifiers that belong to the edited course. */
export function normalizeGeneratedPlan(value: unknown, previousPlan?: GeneratedCoursePlan): GeneratedCoursePlan {
  if (!value || typeof value !== 'object') throw new CourseInputError('课程结构无效');
  const plan = value as Record<string, unknown>;
  if (!Array.isArray(plan.chapters) || !plan.chapters.length || plan.chapters.length > 16) {
    throw new CourseInputError('课程应包含 1 至 16 个章节');
  }
  if (!Array.isArray(plan.objectives) || !plan.objectives.length || plan.objectives.length > 12) {
    throw new CourseInputError('课程教学目标不完整');
  }
  if (typeof plan.totalHours !== 'number' || !Number.isFinite(plan.totalHours) || plan.totalHours <= 0 || plan.totalHours > 999) {
    throw new CourseInputError('课程总学时无效');
  }
  const originalChapterIds = new Set(previousPlan?.chapters.map(chapter => chapter.id));
  const previousTasks = new Map(previousPlan?.chapters.flatMap(chapter => chapter.tasks.map(task => [task.id, task] as const)));
  const originalTaskIds = new Set(previousTasks.keys());
  const usedChapterIds = new Set<number>();
  const usedTaskIds = new Set<string>();
  let nextChapterId = Math.max(0, ...originalChapterIds) + 1;
  return {
    title: requiredText(plan.title, '课程名称', 120),
    category: requiredText(plan.category, '课程类型', 60),
    desc: requiredText(plan.desc, '课程简介', 5000),
    audience: requiredText(plan.audience, '适用对象', 500),
    objectives: plan.objectives.map(item => requiredText(item, '教学目标', 1000)),
    totalHours: plan.totalHours,
    chapters: plan.chapters.map((entry, chapterIndex) => {
      if (!entry || typeof entry !== 'object') throw new CourseInputError('章节数据无效');
      const chapter = entry as Record<string, unknown>;
      if (!Array.isArray(chapter.tasks) || !chapter.tasks.length || chapter.tasks.length > 12) {
        throw new CourseInputError('每章应包含 1 至 12 个教学步骤');
      }
      const retainedChapterId = typeof chapter.id === 'number' && originalChapterIds.has(chapter.id) && !usedChapterIds.has(chapter.id);
      const chapterId = previousPlan ? retainedChapterId ? chapter.id as number : nextChapterId++ : chapterIndex + 1;
      usedChapterIds.add(chapterId);
      return {
        id: chapterId,
        title: requiredText(chapter.title, '章节名称', 200),
        tasks: chapter.tasks.map((entry, taskIndex) => {
          if (!entry || typeof entry !== 'object') throw new CourseInputError('教学步骤无效');
          const task = entry as Record<string, unknown>;
          if (!TASK_TYPES.includes(task.type as AiCourseTaskType)) throw new CourseInputError('教学步骤类型无效');
          const duration = typeof task.duration === 'number' && Number.isFinite(task.duration) && task.duration > 0
            ? Math.min(task.duration, 1440) : undefined;
          const retainedTaskId = typeof task.id === 'string' && originalTaskIds.has(task.id) && !usedTaskIds.has(task.id);
          let taskId = retainedTaskId ? task.id as string : `ai-${chapterId}-${taskIndex + 1}`;
          if (!retainedTaskId && previousPlan) {
            let suffix = 1;
            while (originalTaskIds.has(taskId) || usedTaskIds.has(taskId)) taskId = `ai-${chapterId}-${taskIndex + 1}-new-${suffix++}`;
          }
          usedTaskIds.add(taskId);
          return {
            id: taskId,
            title: requiredText(task.title, '步骤名称', 200),
            type: task.type as AiCourseTaskType,
            content: requiredText(task.content, '步骤正文', 30_000),
            ...(duration ? { duration } : {}),
            ...normalizeTaskMaterials(task, retainedTaskId ? previousTasks.get(taskId) : undefined),
          };
        }),
      };
    }),
  };
}

export function validateCourseRequest(value: unknown): CourseGenerationRequest {
  if (!value || typeof value !== 'object') throw new CourseInputError('建课请求无效');
  const input = value as Record<string, unknown>;
  const requirement = typeof input.requirement === 'string' ? input.requirement.trim() : '';
  if (requirement.length > 12_000) throw new CourseInputError('建课需求请控制在 12000 字以内');
  if (!Array.isArray(input.sources) || input.sources.length > AI_COURSE_MAX_FILES) throw new CourseInputError('最多上传 5 份参考资料');
  if (!requirement && !input.sources.length) throw new CourseInputError('请上传参考资料或输入建课需求');
  let totalSize = 0;
  const sources = input.sources.map((entry): AiCourseSource => {
    if (!entry || typeof entry !== 'object') throw new CourseInputError('参考资料数据无效');
    const source = entry as Record<string, unknown>;
    const name = requiredText(source.name, '文件名', 255);
    const id = requiredText(source.id, '文件标识', 200);
    if (typeof source.size !== 'number' || !Number.isInteger(source.size) || source.size <= 0 || source.size > AI_COURSE_MAX_FILE_SIZE) {
      throw new CourseInputError('单个文件不能为空且不能超过 10MB');
    }
    if (typeof source.content !== 'string') throw new CourseInputError('文件内容无效');
    const mimeType = source.mimeType;
    const supported: Record<string, RegExp> = {
      'application/pdf': /\.pdf$/i,
      [WORD_MIME]: /\.docx$/i,
      'text/plain': /\.txt$/i,
      'text/markdown': /\.md$/i,
    };
    if (typeof mimeType !== 'string' || !supported[mimeType]?.test(name)) {
      throw new CourseInputError('仅支持 PDF、DOCX、TXT、Markdown 文件');
    }
    if (mimeType.startsWith('text/')) {
      if (!source.content.trim()) throw new CourseInputError(`“${name}”没有可读取的正文`);
      if (new TextEncoder().encode(source.content).byteLength > source.size + 4) throw new CourseInputError('文件大小与内容不一致');
      if (source.content.length > MAX_DOCUMENT_TEXT) throw new CourseInputError('单份文本资料请控制在 10 万字以内');
    } else {
      if (source.content.length > Math.ceil(source.size / 3) * 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(source.content)) {
        throw new CourseInputError('文件编码无效，请重新上传');
      }
      const bytes = decodeBase64(source.content);
      if (bytes.length !== source.size) throw new CourseInputError('文件大小与内容不一致');
      if (mimeType === 'application/pdf' && new TextDecoder().decode(bytes.subarray(0, 5)) !== '%PDF-') {
        throw new CourseInputError(`“${name}”不是有效的 PDF 文件`);
      }
    }
    totalSize += source.size;
    return { id, name, size: source.size, mimeType, content: source.content };
  });
  if (totalSize > AI_COURSE_MAX_TOTAL_SIZE) throw new CourseInputError('参考资料总大小不能超过 20MB');
  return {
    requirement,
    sources,
    ...(input.previousPlan === undefined ? {} : { previousPlan: normalizeExistingPlan(input.previousPlan) }),
  };
}

function abortIfNeeded(signal?: AbortSignal) {
  if (signal?.aborted) throw signal.reason || new DOMException('操作已停止', 'AbortError');
}

function decodeBase64(content: string): Uint8Array {
  try { return Uint8Array.from(atob(content), character => character.charCodeAt(0)); }
  catch { throw new CourseInputError('文件编码无效，请重新上传。'); }
}

function decodeXmlText(xml: string): string {
  return xml.replace(/<w:tab\b[^>]*\/?\s*>/g, '\t').replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '')
    .replace(/&(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);/gi, entity => {
      const entities: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" };
      if (entities[entity]) return entities[entity];
      const code = entity.startsWith('&#x') ? parseInt(entity.slice(3), 16) : parseInt(entity.slice(2), 10);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    }).trim();
}

async function inflateDocument(compressed: Uint8Array, signal?: AbortSignal): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') throw new CourseInputError('当前浏览器无法解压 DOCX。');
  const input = new Uint8Array(compressed.length);
  input.set(compressed);
  const reader = new Blob([input.buffer]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const onAbort = () => { void reader.cancel(signal?.reason).catch(() => {}); };
  signal?.addEventListener('abort', onAbort, { once: true });
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      abortIfNeeded(signal);
      const { done, value } = await reader.read();
      abortIfNeeded(signal);
      if (done) break;
      length += value.length;
      if (length > 2 * 1024 * 1024) { await reader.cancel(); throw new CourseInputError('DOCX 正文超出读取范围。'); }
      chunks.push(value);
    }
  } finally {
    signal?.removeEventListener('abort', onAbort);
    reader.releaseLock();
  }
  const result = new Uint8Array(length);
  let offset = 0;
  chunks.forEach(chunk => { result.set(chunk, offset); offset += chunk.length; });
  return result;
}

/** Read only bounded document XML in the browser; no document is sent to a server. */
export async function extractLocalDocxText(bytes: Uint8Array, signal?: AbortSignal): Promise<string> {
  abortIfNeeded(signal);
  try {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let end = -1;
    for (let index = bytes.length - 22; index >= Math.max(0, bytes.length - 65_557); index--) {
      if (view.getUint32(index, true) === 0x06054b50) { end = index; break; }
    }
    if (end < 0) throw new Error();
    const entries = view.getUint16(end + 10, true);
    let offset = view.getUint32(end + 16, true);
    for (let index = 0; index < entries; index++) {
      abortIfNeeded(signal);
      if (view.getUint32(offset, true) !== 0x02014b50) throw new Error();
      const flags = view.getUint16(offset + 8, true);
      const method = view.getUint16(offset + 10, true);
      const compressedSize = view.getUint32(offset + 20, true);
      const uncompressedSize = view.getUint32(offset + 24, true);
      const nameLength = view.getUint16(offset + 28, true);
      const extraLength = view.getUint16(offset + 30, true);
      const commentLength = view.getUint16(offset + 32, true);
      const name = new TextDecoder().decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
      if (name === 'word/document.xml') {
        if (flags & 1 || ![0, 8].includes(method) || uncompressedSize > 2 * 1024 * 1024 || compressedSize > AI_COURSE_MAX_FILE_SIZE) throw new Error();
        const localOffset = view.getUint32(offset + 42, true);
        if (view.getUint32(localOffset, true) !== 0x04034b50) throw new Error();
        const start = localOffset + 30 + view.getUint16(localOffset + 26, true) + view.getUint16(localOffset + 28, true);
        if (start + compressedSize > bytes.length) throw new Error();
        const compressed = bytes.subarray(start, start + compressedSize);
        const raw = method === 8 ? await inflateDocument(compressed, signal) : compressed;
        if (raw.length > 2 * 1024 * 1024) throw new Error();
        const text = decodeXmlText(new TextDecoder().decode(raw));
        if (!text || text.length > MAX_DOCUMENT_TEXT) throw new Error();
        return text;
      }
      offset += 46 + nameLength + extraLength + commentLength;
    }
    throw new Error();
  } catch (error) {
    abortIfNeeded(signal);
    if (error instanceof CourseInputError) throw error;
    throw new CourseInputError('无法在当前浏览器读取 DOCX 正文。');
  }
}

interface LocalDocument { name: string; text: string }
async function readLocalDocuments(sources: AiCourseSource[], signal?: AbortSignal) {
  const documents: LocalDocument[] = [];
  const filenameOnly: string[] = [];
  for (const source of sources) {
    abortIfNeeded(signal);
    if (source.mimeType.startsWith('text/')) documents.push({ name: source.name, text: source.content });
    else if (source.mimeType === WORD_MIME) {
      try { documents.push({ name: source.name, text: await extractLocalDocxText(decodeBase64(source.content), signal) }); }
      catch { abortIfNeeded(signal); filenameOnly.push(source.name); }
    } else filenameOnly.push(source.name);
  }
  return { documents, filenameOnly };
}

type Subject = 'iot' | 'ai' | 'general';
const subjectOf = (text: string): Subject => /物联网|MQTT|传感器|智能家居|IoT/i.test(text) ? 'iot'
  : /人工智能|机器学习|深度学习|模型|图像识别|YOLO|Python|数据分析/i.test(text) ? 'ai' : 'general';
const topicNames: Record<Subject, string[]> = {
  iot: ['物联网认知与环境搭建', '传感器数据采集', 'MQTT通信与设备控制', '智能家居综合项目'],
  ai: ['人工智能基础与环境配置', '数据预处理与特征工程', '机器学习模型训练与评估', '图像识别综合应用'],
  general: ['课程认知与环境准备', '核心知识与基础实践', '专项任务与项目开发', '综合实训与成果评价'],
};
const subjectPoints: Record<Subject, string[]> = {
  iot: ['识别感知层、网络层与应用层的分工，画出设备到应用的数据链路', '核对传感器接口、量程、采样周期与数据单位', '设计 MQTT 主题、消息格式和设备控制回执', '设置异常数据检查、设备离线处理和项目验收要求'],
  ai: ['区分特征、标签、训练集、验证集与测试集', '检查缺失值、重复样本、类别分布和数据泄漏', '选择基线模型，记录训练参数并比较评估指标', '整理预测结果、误差案例与模型应用中的局限'],
  general: ['梳理任务目标、输入条件与预期成果', '准备工具、材料与操作环境，检查关键配置', '分阶段实施任务，保留过程记录并验证结果', '根据评价要求检查成果，分析问题并提出改进建议'],
};
const numeric = (value: string): number => {
  if (/^\d+$/.test(value)) return Number(value);
  const digits: Record<string, number> = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
  if (digits[value]) return digits[value];
  if (/^十[一二三四五六]$/.test(value)) return 10 + digits[value[1]];
  return 0;
};

function localQuestions(subject: Subject, taskId: string): NonNullable<AiCourseTask['questions']> {
  const records = subject === 'iot' ? [
    ['MQTT 设备发布温湿度数据时，哪项设计最合适？', ['所有设备共用固定设备标识', '使用带设备标识的主题，并注明采样时间与单位', '只发送没有字段说明的字符串', '忽略设备离线情况'], 1, '主题应能区分设备，数据还需要时间与单位，便于订阅和追踪。'],
    ['传感器读数明显超出量程时，应先怎么处理？', ['直接作为正常数据入库', '立即修改所有历史记录', '检查接线、量程、单位与采样配置', '删除整门课程的数据'], 2, '先检查采集链路和配置，保留异常记录，再决定如何清洗数据。'],
    ['设备控制命令发送后，如何验证操作成功？', ['只检查发布按钮被点击', '只看页面颜色', '省略设备状态回读', '检查设备回执或实际状态，并记录结果'], 3, '命令发布不等于执行成功，需要通过回执或状态反馈确认。'],
  ] : subject === 'ai' ? [
    ['训练集与测试集应如何使用？', ['测试集参与每一轮模型训练', '先划分数据，在训练集拟合模型，再用独立测试集评估', '只保留预测正确的样本', '将标签作为输入特征'], 1, '独立测试集能帮助判断泛化表现，避免训练数据泄漏。'],
    ['发现特征列存在缺失值时，哪项做法更合理？', ['在训练集上确定处理策略，再应用到验证和测试集', '默认所有缺失值都填零', '不检查业务含义直接删除数据集', '用测试集标签填充缺失值'], 0, '缺失值策略需要结合业务含义，并防止利用测试集信息。'],
    ['比较两个分类模型时，应怎样记录实验？', ['只保留较好的一次截图', '只比较模型名称', '记录数据划分、参数、评价指标和误差案例', '忽略少数类别的预测结果'], 2, '完整的实验条件和结果记录有助于公平比较及复现实验。'],
  ] : [
    ['实训开始前最先需要确认什么？', ['任务目标、输入条件与成果要求', '只确认页面颜色', '只记录完成时间', '直接提交报告'], 0, '先明确目标和验收要求，才能规划操作与验证结果。'],
    ['验证实训成果时，哪项记录最有价值？', ['只有“已完成”三个字', '可复现的操作过程、关键数据与验证结果', '未标注来源的截图', '与任务无关的资料'], 1, '过程、数据和验证结论共同支持成果的真实性与可复现性。'],
    ['发现结果与预期不一致时应该如何处理？', ['修改评价标准以适应结果', '隐去异常记录', '检查输入与配置，分析原因并重新验证', '直接标记通过'], 2, '应保留问题记录，定位原因并验证修正效果。'],
  ];
  return records.map((entry, index) => ({ id: `${taskId}-q${index + 1}`, prompt: entry[0] as string, options: entry[1] as string[], answerIndex: entry[2] as number, explanation: entry[3] as string }));
}

function makeChapter(subject: Subject, courseTitle: string, chapterId: number, position: number, topic: string, hours: number, reference = '') {
  const title = /^(?:第.+章|项目[一二三四五六七八九十\d]+)/.test(topic) ? topic : `第${position}章：${topic}`;
  const points = subjectPoints[subject];
  const labels: Record<AiCourseTaskType, string> = { text: '知识导学与流程解析', video: '操作演示与学习指引', exercise: '随堂练习与知识检查', experiment: '项目实训与结果验证', report: '成果报告与学习评价' };
  return {
    id: chapterId, title,
    tasks: TASK_TYPES.map((type, index) => {
      const taskId = `local-${chapterId}-${index + 1}`;
      const task = createCourseExampleTask(type, taskId, `${position}-${index + 1} ${topic} · ${labels[type]}`);
      task.duration = Math.max(1, Math.round(hours * 45 / 5));
      const intro = `# ${topic}\n\n所属课程：${courseTitle}。\n\n`;
      if (type === 'text') task.content = intro + `## 学习目标\n${points.map(point => `- ${point}`).join('\n')}\n\n## 核心流程\n1. 明确“${topic}”的任务目标及输入条件。\n2. 绘制业务或实验流程，标注数据输入、关键处理与输出。\n3. 对照示例完成操作，记录关键参数与结果。\n4. 用检查清单核对结果，解释异常与改进方法。\n\n## 课前准备\n准备所需资料和工具，检查环境与配置；记录本章关键术语。${reference ? `\n\n## 参考资料摘录\n${reference}` : ''}\n\n## 配套图文示例\n下图使用销售数据说明分类汇总和可视化方法，可作为本章结果分析的参考。`;
      if (type === 'video') task.content = intro + '## 视频学习任务\n观看平台内置的数据处理短片，学习如何从原始记录检查缺失值、汇总结果并制作图表。该短片是配套操作示例；本章专业流程请结合下列指引完成。\n\n' + points.map((point, step) => `${step + 1}. ${point}。`).join('\n') + '\n\n## 观看后检查\n列出输入、处理步骤与输出，说明可以借鉴到本章任务的记录和验证方法。';
      if (type === 'exercise') { task.questions = localQuestions(subject, taskId); task.content = intro + '## 作答要求\n结合本章知识与实训操作完成单选练习。先独立作答，再查看答案解析，整理错误原因。\n\n## 检查重点\n' + points.map(point => `- ${point}`).join('\n'); }
      if (type === 'experiment') {
        if (subject === 'iot') task.lab = { dataset: 'device,value\nSensor-A,24\nSensor-B,28\nSensor-A,\nSensor-B,30\nSensor-C,26\nSensor-A,25', labelColumn: 'device', valueColumn: 'value', code: 'import pandas as pd\ndf = pd.read_csv("sensor_data.csv")\nclean = df.dropna(subset=["device", "value"])\nprint(clean.groupby("device")["value"].agg(["count", "sum", "mean"]))' };
        task.content = intro + '## 实训目标\n' + points.map(point => `- ${point}`).join('\n') + '\n\n## 操作步骤\n1. 准备实验工具和输入数据，核对字段、单位及配置。\n2. 按照本章流程执行操作，保留关键参数与过程截图。\n3. 在浏览器工作台中编辑并分析示例 CSV，检查缺失数据与分组统计。\n4. 修改一项输入或配置后再次运行，对比结果变化。\n5. 记录问题、原因与修正方案，核对预期成果。\n\n## 成果要求\n提交任务流程图、关键配置、操作记录、结果数据及分析说明。\n\n## 评价标准\n过程完整 30%，结果正确 40%，验证分析 20%，操作规范 10%。';
      }
      if (type === 'report') task.content = intro + '## 报告结构\n1. 任务目标与应用场景。\n2. 环境、数据来源及关键配置。\n3. 分步操作与关键过程记录。\n4. 结果、验证方法与分析结论。\n5. 问题处理、学习反思及改进建议。\n\n## 评分标准\n资料与过程完整 30 分，结果准确 30 分，分析充分 25 分，表达规范 15 分。\n\n## 提交检查\n报告中的结论必须有操作记录与数据支持，区分示例结果和自己的实际结果。';
      return task;
    }),
  };
}

function requestedTopicNames(requirement: string) {
  const list = requirement.match(/(?:章节|课程模块|教学项目)[：:]\s*([^。；;\n]+)/)?.[1];
  return list ? list.split(/[、，,]/).map(item => item.trim()).filter(Boolean).slice(0, 16) : [];
}

function buildLocalPlan(request: CourseGenerationRequest, documents: LocalDocument[]): GeneratedCoursePlan {
  const allText = [request.requirement, ...documents.map(document => document.text)].join('\n');
  const namedTitle = request.requirement.match(/[《“"]([^》”"\n]{2,120})[》”"]/)?.[1]
    || request.requirement.match(/(?:课程名称|课程名|主题)[：:为是\s]+([^，。；\n]{2,120})/)?.[1];
  const title = namedTitle || request.sources[0]?.name.replace(/\.[^.]+$/, '').replace(/(?:实训指导书|教学大纲|指导书)$/, '')
    || request.requirement.replace(/^(?:请|帮我|为我|给我|想要|需要|创建|生成|设计|一门|一个|\s)+/, '').split(/[，。；\n]/)[0]?.slice(0, 70)
    || '校本实训课程';
  const subject = subjectOf(`${title}\n${allText}`);
  const countMatch = request.requirement.match(/(\d{1,2}|十[一二三四五六]|[一二两三四五六七八九十])\s*(?:个)?(?:章节|章|项目)/);
  const suppliedTopics = requestedTopicNames(request.requirement);
  const headings = documents.flatMap(document => document.text.split('\n').map(line => line.trim())
    .filter(line => /^(?:#{1,3}\s+|第[一二三四五六七八九十\d]+[章节]|项目[一二三四五六七八九十\d]+[：:\s])/.test(line))
    .map(line => line.replace(/^#+\s*/, ''))).filter(heading => heading !== title);
  const count = Math.min(16, Math.max(1, countMatch ? numeric(countMatch[1]) : suppliedTopics.length || headings.length || 4));
  const hoursMatch = allText.match(/(\d{1,3})\s*(?:学时|课时)/)?.[1];
  const totalHours = hoursMatch && Number(hoursMatch) > 0 ? Number(hoursMatch) : count * 4;
  const audienceText = request.requirement.match(/(?:面向|适用对象[：:]?)([^，。；\n]{2,200})/)?.[1];
  const audience = audienceText?.split(/[《“"]/)[0].replace(/的$/, '').trim() || '具备基础知识的专业学生';
  const plan: GeneratedCoursePlan = {
    title: title.trim(), category: subject === 'iot' ? '行业应用课' : '专业核心课', audience, totalHours,
    desc: `面向${audience}，围绕“${title.trim()}”组织知识学习、任务实践和成果评价，逐步完成本课程的项目实训。`,
    objectives: [subjectPoints[subject][0], subjectPoints[subject][1], '独立完成项目操作与结果验证，提交具有数据依据的实训成果报告'],
    chapters: Array.from({ length: count }, (_, index) => {
      const topic = suppliedTopics[index] || headings[index] || topicNames[subject][index] || `进阶项目实践 ${index + 1}`;
      const reference = documents.map(document => document.text).join('\n').slice(index * 500, index * 500 + 1500);
      return makeChapter(subject, title, index + 1, index + 1, topic, totalHours / count, reference);
    }),
  };
  return normalizeGeneratedPlan(plan);
}

function editLocalPlan(request: CourseGenerationRequest, documents: LocalDocument[]): { plan: GeneratedCoursePlan; applied: string[] } {
  const plan = structuredClone(request.previousPlan!);
  const requirement = request.requirement;
  const subject = subjectOf(`${plan.title}\n${requirement}`);
  const applied: string[] = [];
  const assignment = '(?:修改|调整|设置)?(?:改为|改成|为|：|:)\\s*';
  const title = requirement.match(new RegExp(`(?:课程名称|课程名|课程标题)${assignment}[《“"]?([^》”"\\n，,。；;]{1,120})`))?.[1]
    || requirement.match(/课程(?:更名|改名|重命名|改)为[《“"]?([^》”"\n，,。；;]{1,120})/)?.[1];
  if (title?.trim()) { plan.title = title.trim(); applied.push('课程名称'); }
  const chapterMatch = requirement.match(/第([一二两三四五六七八九十\d]+)(?:个)?章/);
  const chapterIndex = chapterMatch ? numeric(chapterMatch[1]) - 1 : undefined;
  if (chapterIndex !== undefined && (chapterIndex < 0 || chapterIndex >= plan.chapters.length)) throw new CourseInputError('没有找到指定章节，请检查章节序号。');
  const hours = requirement.match(/(?:总课时|总学时|课程课时|课程学时)(?:修改|调整|设置)?(?:改为|改成|为|：|:)?\s*(\d{1,3})/)?.[1]
    || (!chapterMatch ? requirement.match(/(\d{1,3})\s*(?:学时|课时)/)?.[1] : undefined);
  if (hours && Number(hours) > 0) { plan.totalHours = Number(hours); applied.push('总课时'); }
  const audience = requirement.match(new RegExp(`适用对象${assignment}([^\\n，,。；;]{1,500})`))?.[1]
    || requirement.match(/面向([^\n，,。；;]{1,500})/)?.[1];
  if (audience?.trim()) { plan.audience = audience.trim(); applied.push('适用对象'); }
  const description = requirement.match(new RegExp(`课程简介${assignment}[“"]?([^\\n”"；;]{1,5000})`))?.[1];
  if (description?.trim()) { plan.desc = description.trim(); applied.push('课程简介'); }
  else if (/课程简介|课程介绍/.test(requirement)) {
    const supplement = `课程围绕“${plan.title}”的典型项目展开，将知识讲解、操作训练与成果评价相结合，强调过程记录和结果验证。`;
    if (!plan.desc.includes(supplement)) plan.desc = `${plan.desc}${plan.desc ? '\n\n' : ''}${supplement}`.slice(0, 5000);
    applied.push('课程简介');
  }
  if (/教学目标|课程目标/.test(requirement)) {
    const explicit = requirement.match(/(?:新增|添加|补充)(?:一条|一个|一项)?教学目标[：:]\s*([^\n]{1,1000})/)?.[1];
    const additions = explicit ? [explicit.trim()] : [subjectPoints[subject][2], '按照项目要求完成操作并复现结果，依据评价标准改进实训方案'];
    plan.objectives = Array.from(new Set([...plan.objectives, ...additions])).slice(0, 12);
    applied.push('教学目标');
  }

  const countText = requirement.replace(/第[一二两三四五六七八九十\d]+(?:个)?章/g, '');
  const countMatch = countText.match(/(\d{1,2}|十[一二三四五六]|[一二两三四五六七八九十])\s*(?:个)?(?:章节|章)/);
  const addition = countText.match(/(?:新增|增加|添加)\s*(\d{1,2}|[一二两三四五六七八九十])\s*(?:个)?(?:章节|章)/);
  if (countMatch) {
    const target = addition ? plan.chapters.length + numeric(addition[1]) : numeric(countMatch[1]);
    if (target < 1 || target > 16) throw new CourseInputError('课程应包含 1 至 16 个章节');
    if (target < plan.chapters.length) plan.chapters = plan.chapters.slice(0, target);
    let nextId = Math.max(0, ...plan.chapters.map(chapter => chapter.id)) + 1;
    const existingTaskIds = new Set(plan.chapters.flatMap(chapter => chapter.tasks.map(task => task.id)));
    while (plan.chapters.length < target) {
      const position = plan.chapters.length + 1;
      const chapter = makeChapter(subject, plan.title, nextId++, position, topicNames[subject][position - 1] || `新增项目实践 ${position}`, (plan.totalHours || target * 4) / target);
      chapter.tasks.forEach(task => {
        const base = task.id;
        let suffix = 1;
        while (existingTaskIds.has(task.id)) task.id = `${base}-new-${suffix++}`;
        existingTaskIds.add(task.id);
      });
      plan.chapters.push(chapter);
    }
    applied.push('章节数量');
  }
  const renamedChapter = chapterMatch && requirement.match(/(?:章|章节)(?:名称|标题)?(?:修改|调整|设置)?(?:改为|改成|重命名为|命名为)[《“"]?([^》”"\n，,。；;]{1,180})/)?.[1];
  if (renamedChapter && chapterIndex !== undefined) { plan.chapters[chapterIndex].title = renamedChapter.trim(); applied.push('章节名称'); }

  const contentRequest = [title, description, audience].reduce((text, value) => value ? text.replace(value, '') : text, requirement);
  const adjustContent = /操作步骤|任务正文|章节正文|学习指引|教学内容|评价标准|考核要求|难度|案例|实训任务|实验任务|习题/.test(contentRequest)
    || documents.length > 0 || !applied.length;
  if (adjustContent) {
    if (!plan.chapters.length) plan.chapters.push(makeChapter(subject, plan.title, 1, 1, topicNames[subject][0], plan.totalHours || 4));
    const taskMatch = requirement.match(/第([一二两三四五六七八九十\d]+)(?:个)?(?:步骤|任务)/);
    const taskIndex = taskMatch ? numeric(taskMatch[1]) - 1 : undefined;
    const desiredType: AiCourseTaskType | undefined = /习题|练习题/.test(requirement) ? 'exercise' : /实训|实验/.test(requirement) ? 'experiment' : /视频/.test(requirement) ? 'video' : /报告/.test(requirement) ? 'report' : /图文/.test(requirement) ? 'text' : undefined;
    const chapters = chapterIndex === undefined ? plan.chapters : [plan.chapters[chapterIndex]];
    const reference = documents.map(document => document.text).join('\n').slice(0, 1500);
    chapters.forEach(chapter => {
      const targets = chapter.tasks.filter((task, index) => taskIndex !== undefined ? index === taskIndex : !desiredType || task.type === desiredType);
      if (taskIndex !== undefined && !targets.length) throw new CourseInputError('没有找到指定教学步骤，请检查步骤序号。');
      targets.forEach(task => {
        const heading = '## 补充学习指引';
        const previousContent = task.content;
        if (!previousContent.includes(`本次调整要求：${requirement.slice(0, 500)}`)) task.content = `${previousContent}${previousContent ? '\n\n' : ''}${heading}\n本次调整要求：${requirement.slice(0, 500)}\n\n### 分步操作\n1. 明确本任务的输入、环境配置与预期结果。\n2. ${subjectPoints[subject][1]}。\n3. 分阶段完成操作，保留关键参数、截图或数据记录。\n4. 对照预期结果进行验证，说明异常原因及改进方法。\n\n### 成果与评价\n提交操作记录、结果文件和分析说明；按任务完整性 30%、结果正确性 40%、过程规范性 20%、反思质量 10% 检查。${reference ? `\n\n### 补充参考资料\n${reference}` : ''}`.slice(0, 30_000);
        if (task.type === 'exercise' && !task.questions?.length) task.questions = localQuestions(subject, task.id);
      });
    });
    applied.push('教学步骤与评价要求');
  }
  return { plan: normalizeExistingPlan(plan), applied: Array.from(new Set(applied)) };
}

/** Static-site course creation/editing: all parsing and compilation happen in the current browser. */
export async function generateLocalCourse(input: CourseGenerationRequest, signal?: AbortSignal): Promise<CourseGenerationResponse> {
  abortIfNeeded(signal);
  await Promise.resolve();
  abortIfNeeded(signal);
  const request = validateCourseRequest(input);
  const { documents, filenameOnly } = await readLocalDocuments(request.sources, signal);
  abortIfNeeded(signal);
  const result = request.previousPlan ? editLocalPlan(request, documents) : { plan: buildLocalPlan(request, documents), applied: [] };
  abortIfNeeded(signal);
  return {
    plan: result.plan,
    mode: 'demo',
    note: `${result.applied.length ? `本次仅应用：${result.applied.join('、')}。` : '已根据需求完成课程模拟编排。'}${filenameOnly.length ? `以下资料以文件名作为参考：${filenameOnly.join('、')}；可上传 TXT 或 Markdown 补充正文。` : ''}`,
  };
}
