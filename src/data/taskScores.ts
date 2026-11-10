export interface TaskScoreResult {
  score: number;
  maxScore: number;
  dimensions: {
    name: string;
    score: number;
    maxScore: number;
  }[];
  feedback: string;
  gradedAt: string;
}

// 前端演示评分数据；接入真实评分接口后由接口结果替代。
const MOCK_TASK_SCORES: Record<string, Omit<TaskScoreResult, 'score' | 'maxScore' | 'gradedAt'>> = {
  theory: {
    dimensions: [
      { name: '知识点理解', score: 38, maxScore: 40 },
      { name: '内容完整性', score: 37, maxScore: 40 },
      { name: '学习任务完成情况', score: 20, maxScore: 20 }
    ],
    feedback: '能够准确理解核心知识点，学习任务完成充分。建议结合实际案例进一步巩固知识应用。'
  },
  practice: {
    dimensions: [
      { name: '实验结果正确性', score: 38, maxScore: 40 },
      { name: '任务完成度', score: 33, maxScore: 35 },
      { name: '代码规范与过程记录', score: 24, maxScore: 25 }
    ],
    feedback: '实验目标达成，运行结果正确，过程记录清晰。建议补充异常情况处理，进一步完善代码规范。'
  },
  video: {
    dimensions: [
      { name: '视频学习完成度', score: 50, maxScore: 50 },
      { name: '知识点掌握', score: 28, maxScore: 30 },
      { name: '学习互动', score: 18, maxScore: 20 }
    ],
    feedback: '已完成视频学习，能够掌握主要知识点。建议回顾重点操作步骤，并结合练习加深理解。'
  },
  report: {
    dimensions: [
      { name: '内容与分析', score: 36, maxScore: 40 },
      { name: '结果与论证', score: 32, maxScore: 35 },
      { name: '结构与表达', score: 24, maxScore: 25 }
    ],
    feedback: '报告结构完整，分析过程清楚，结论有依据。建议增加结果对比与误差分析，让论证更充分。'
  },
  quiz: {
    dimensions: [
      { name: '基础知识题', score: 56, maxScore: 60 },
      { name: '综合应用题', score: 36, maxScore: 40 }
    ],
    feedback: '基础知识掌握扎实，综合应用表现良好。建议整理错题，复习易混淆的概念与解题步骤。'
  }
};

export function getMockTaskScore(type: string): TaskScoreResult {
  const aliases: Record<string, string> = {
    book: 'theory',
    doc: 'theory',
    lab: 'practice',
    exercise: 'quiz'
  };
  const fixture = MOCK_TASK_SCORES[aliases[type] || type] || MOCK_TASK_SCORES.theory;
  const dimensions = fixture.dimensions.map(dimension => ({ ...dimension }));

  return {
    dimensions,
    score: dimensions.reduce((total, dimension) => total + dimension.score, 0),
    maxScore: dimensions.reduce((total, dimension) => total + dimension.maxScore, 0),
    feedback: fixture.feedback,
    gradedAt: '2026-09-18 14:30'
  };
}
