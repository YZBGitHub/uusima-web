import type { AiCourseTask, AiCourseTaskType, CourseLabConfig, CourseQuestion } from '../pages/course/TeacherCourseManagement/aiCourseModel';

export const COURSE_EXAMPLE_DATASET = `product,sales
Notebook,120
Pen,80
Notebook,
Pen,100
Bag,200
Notebook,160`;

export const COURSE_EXAMPLE_LAB: CourseLabConfig = {
  dataset: COURSE_EXAMPLE_DATASET,
  labelColumn: 'product',
  valueColumn: 'sales',
  code: `import pandas as pd
import matplotlib.pyplot as plt

df = pd.read_csv("sales.csv")
df["sales"] = pd.to_numeric(df["sales"], errors="coerce")
clean = df.dropna(subset=["sales"])
print(clean["sales"].agg(["count", "sum", "mean", "min", "max"]))
summary = clean.groupby("product")["sales"].sum()
summary.plot(kind="bar", title="Product sales")
plt.ylabel("Sales")
plt.tight_layout()
plt.show()`,
};

export const COURSE_EXAMPLE_QUESTIONS: CourseQuestion[] = [
  {
    id: 'sales-q1', prompt: '示例 CSV 共 6 条记录，其中 sales 有 1 个空值。使用 dropna(subset=["sales"]) 后，还剩多少条记录？',
    options: ['4 条', '5 条', '6 条', '7 条'], answerIndex: 1,
    explanation: 'dropna 只移除 sales 为空的 1 条记录，因此 6 - 1 = 5 条。它不会删除同一商品的其它正常记录。',
  },
  {
    id: 'sales-q2', prompt: '清洗后 sales 为 120、80、100、200、160，平均销售额是多少？',
    options: ['120', '132', '150', '660'], answerIndex: 1,
    explanation: '总销售额为 120 + 80 + 100 + 200 + 160 = 660，平均值为 660 ÷ 5 = 132。',
  },
  {
    id: 'sales-q3', prompt: '需要比较 Notebook、Pen、Bag 三种商品的总销售额，下面哪种处理最合适？',
    options: ['直接统计 CSV 文件的字符数', '按 product 分组并对 sales 求和，再绘制柱状图', '对商品名称求平均值', '把所有缺失销售额都改成最大值'], answerIndex: 1,
    explanation: 'groupby("product")["sales"].sum() 得到 Notebook=280、Pen=180、Bag=200；柱状图适合比较不同类别的数值。',
  },
  {
    id: 'sales-q4', prompt: '同学得到平均值 110，并指出“空值按 0 参与计算”。关于这个结果，哪项判断正确？',
    options: ['与删除缺失记录得到的 132 完全等价', '只要图表好看，缺失值处理方法不需要说明', '使用了不同的缺失值策略，应在报告中说明并比较影响', '所有缺失数据都必须填成 0'], answerIndex: 2,
    explanation: '把空值填成 0 后平均值是 660 ÷ 6 = 110。不同策略会改变统计结果，需要说明选择依据，而不能把不同处理后的结果混为一谈。',
  },
];

export const COURSE_REPORT_TEMPLATE = `# 销售数据清洗与可视化实验报告

## 一、实验目标
说明本次实验希望解决的业务问题与需要掌握的技能。

## 二、数据与环境
记录数据字段、原始记录数、缺失情况，以及使用的工具。

## 三、操作过程
按顺序描述数据读取、缺失值处理、统计分析和图表制作，并记录关键操作。

## 四、结果与分析
填写有效记录数、总销售额、平均值与商品汇总结果，解释图表反映的问题。

## 五、问题与反思
说明缺失值策略对结果的影响，记录遇到的问题和改进方法。

## 六、成果自查
- [ ] 已说明缺失值处理策略
- [ ] 已核对统计结果
- [ ] 图表具备标题、分类名称与数值单位
- [ ] 结论能够由数据支持
`;

/** A worked example the learner may explicitly load; it is never treated as their submitted report. */
export const COURSE_REPORT_EXAMPLE = `# 销售数据清洗与可视化实验报告（示例）

## 一、实验目标
使用销售数据完成 CSV 读取、缺失值检查、统计汇总与柱状图展示，解释不同缺失值策略对平均值的影响。

## 二、数据与环境
数据包含 product（商品）和 sales（销售额）两个字段，共 6 条记录。Notebook 的一条销售额为空，其余 5 个有效数值为 120、80、100、200、160。示例使用浏览器数据分析工作台完成计算，并给出等价的 pandas 代码供阅读。

## 三、操作过程
1. 读取 sales.csv，检查字段名及每行的数据。
2. 将 sales 转为数值，识别出 1 个缺失值。
3. 本次采用删除缺失销售额记录的策略，保留 5 条有效记录。
4. 计算有效记录数、总额、均值、最小值和最大值。
5. 按 product 分组汇总销售额，并绘制商品销售额柱状图。

## 四、结果与分析
- 原始记录：6 条；缺失销售额：1 条；有效记录：5 条。
- 总销售额：660；平均销售额：132；最小值：80；最大值：200。
- 按商品汇总：Notebook 为 280，Pen 为 180，Bag 为 200。
- Notebook 的累计销售额最高；Bag 的单条销售额最高。比较商品总额与单条记录时，需要区分统计口径。

## 五、问题与反思
如果把缺失值填成 0，则记录数仍为 6，平均值变成 660 / 6 = 110，与删除缺失记录后的 132 不同。缺失值不一定代表没有销售，因此不应默认填 0，应根据业务含义选择策略并写入报告。

## 六、成果自查
- [x] 已说明缺失值处理策略
- [x] 已核对统计结果
- [x] 图表包含商品分类与销售额单位
- [x] 结论能够由本次数据支持
`;

const titles: Record<AiCourseTaskType, string> = {
  text: '销售数据清洗与可视化导学（图文）',
  video: '从 CSV 到柱状图的操作演示（视频）',
  exercise: '数据清洗与统计分析随堂练习（习题）',
  experiment: '商品销售数据分析（实验）',
  report: '销售数据分析实验报告（报告）',
};

const contents: Record<AiCourseTaskType, string> = {
  text: `# 销售数据清洗与可视化

> 这是 Python 销售数据分析教学示例，用于体验图文学习与任务操作。

## 学习目标
- 识别 CSV 的字段名、记录及缺失值。
- 说明删除缺失记录前后统计口径的变化。
- 根据商品总销售额绘制并解释柱状图。

## 示例数据
product 表示商品，sales 表示销售额。6 条记录中有 1 条缺失销售额：

\`\`\`csv
${COURSE_EXAMPLE_DATASET}
\`\`\`

## 操作流程
1. 读取 CSV，确认 product 与 sales 字段。
2. 检查并删除 sales 为空的记录，保留 5 条有效记录。
3. 计算总额 660、平均值 132。
4. 按商品汇总，得到 Notebook=280、Pen=180、Bag=200。
5. 使用柱状图比较三个商品类别，标明标题与数值单位。

## 关键代码
\`\`\`python
${COURSE_EXAMPLE_LAB.code}
\`\`\`

## 学习检查
为什么把缺失值填成 0 后，平均值会变成 110？请区分“未记录”和“数值为零”的业务含义。`,
  video: `# 从 CSV 到柱状图的操作演示

> 本地示例视频演示销售数据的读取、缺失值检查、统计和图表制作，不代表课程已经拍摄了其它专业视频。

## 观看任务
1. 观察 CSV 中的 product 与 sales 两个字段。
2. 找出 Notebook 的缺失记录，并说明处理策略。
3. 核对有效记录数 5、总额 660 与平均值 132。
4. 观察 Notebook=280、Pen=180、Bag=200 的柱状图。

## 观看后思考
若将缺失值填成 0，而不是删除该条记录，平均销售额将如何变化？`,
  exercise: `# 数据清洗与统计分析随堂练习

> 以下 4 道选择题以销售数据分析教学示例为基础，提交后在当前页面查看得分与解析。

## 作答要求
- 先阅读图文资料，或运行商品销售数据分析实验。
- 所有题目均为单选题，每题只有 1 个正确选项。
- 核对有效记录数、总额、平均值和商品分类汇总结果。

## 评价重点
正确理解缺失值处理、平均值计算和分类汇总，能够说明数据处理策略对统计结果的影响。`,
  experiment: `# 商品销售数据分析实验

> 这是可在浏览器中操作的数据分析示例。修改 CSV 后运行分析，工作台会实际计算结果；旁侧 pandas 代码用于对照学习。

## 实验目标
完成缺失值识别、有效数据统计和商品销售额比较。

## 实验步骤
1. 检查 product,sales 字段和 6 条示例记录。
2. 运行分析，检查 1 条缺失记录与 5 条有效记录。
3. 验证总销售额 660、平均值 132、最小值 80、最大值 200。
4. 对照柱状图核对 Notebook=280、Pen=180、Bag=200。
5. 修改某一商品的销售额，重新运行，比较统计与图表变化。

## 成果要求
记录原始数据、处理策略、统计结果与修改后的对比结果；不得把缺失值直接当成 0 而不说明。

## 评价标准
数据检查 20%，统计计算 40%，结果解释 20%，操作记录与规范 20%。`,
  report: `# 销售数据分析实验报告要求

> 这是一份报告任务示例。可以载入模板开始撰写，也可以显式载入示例报告学习结构；示例不会自动作为你的作业提交。

## 报告结构
1. 实验目标：说明待解决的业务问题和学习目标。
2. 数据与环境：列明字段、记录数、缺失情况和操作工具。
3. 操作过程：写出读取、清洗、统计和可视化步骤。
4. 结果与分析：核对 5 条有效记录、总额 660、均值 132，解释商品汇总结果。
5. 问题与反思：比较删除缺失记录与填 0 对平均值的影响。

## 评分标准（100 分）
- 数据与过程完整：30 分。
- 统计与图表正确：30 分。
- 结果解释充分：25 分。
- 格式与表达规范：15 分。

## 提交前检查
报告必须有真实操作记录、数据支持的结论和缺失值策略说明。请先保存草稿，再导出报告留存。`,
};

/** Shared, visibly labelled examples; only explicit caller-provided titles are adopted. */
export function createCourseExampleTask(type: AiCourseTaskType, id: string, title?: string): AiCourseTask {
  const task: AiCourseTask = {
    id, title: title || titles[type], type, content: contents[type],
    duration: ({ text: 15, video: 5, exercise: 10, experiment: 30, report: 20 } as const)[type],
    isExample: true,
  };
  if (type === 'text') task.imageUrl = '/course-examples/data-analysis.svg';
  if (type === 'video') {
    task.videoUrl = '/course-examples/data-analysis.mp4';
    task.posterUrl = '/course-examples/data-analysis.svg';
    task.subtitlesUrl = '/course-examples/data-analysis.vtt';
  }
  if (type === 'exercise') task.questions = COURSE_EXAMPLE_QUESTIONS.map(question => ({ ...question, id: `${id}-${question.id}`, options: [...question.options] }));
  if (type === 'experiment') task.lab = { ...COURSE_EXAMPLE_LAB };
  return task;
}
