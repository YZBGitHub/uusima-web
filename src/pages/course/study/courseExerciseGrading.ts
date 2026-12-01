import type { CourseQuestion } from '../TeacherCourseManagement/aiCourseModel';

export function gradeCourseQuestions(questions: CourseQuestion[], answers: Record<string, number>) {
  const answered = questions.filter(question => Number.isInteger(answers[question.id]) && answers[question.id] >= 0 && answers[question.id] < question.options.length);
  const correctCount = answered.filter(question => answers[question.id] === question.answerIndex).length;
  return {
    total: questions.length,
    answeredCount: answered.length,
    correctCount,
    score: questions.length ? Math.round(correctCount / questions.length * 100) : 0,
    unansweredIds: questions.filter(question => !answered.some(item => item.id === question.id)).map(question => question.id),
  };
}
