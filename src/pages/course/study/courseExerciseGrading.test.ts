import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COURSE_EXAMPLE_QUESTIONS } from '../../../data/courseStudyExamples';
import { gradeCourseQuestions } from './courseExerciseGrading';

test('实际示例题的全对、部分答错和未完成作答分别给出正确得分和缺答信息', () => {
  const complete = Object.fromEntries(COURSE_EXAMPLE_QUESTIONS.map(question => [question.id, question.answerIndex]));
  const fullScore = gradeCourseQuestions(COURSE_EXAMPLE_QUESTIONS, complete);
  assert.equal(fullScore.score, 100);
  assert.equal(fullScore.correctCount, COURSE_EXAMPLE_QUESTIONS.length);
  assert.deepEqual(fullScore.unansweredIds, []);
  const first = COURSE_EXAMPLE_QUESTIONS[0];
  const partial = gradeCourseQuestions(COURSE_EXAMPLE_QUESTIONS, { ...complete, [first.id]: (first.answerIndex + 1) % first.options.length });
  assert.equal(partial.correctCount, COURSE_EXAMPLE_QUESTIONS.length - 1);
  assert.equal(partial.score, Math.round((COURSE_EXAMPLE_QUESTIONS.length - 1) / COURSE_EXAMPLE_QUESTIONS.length * 100));
  const missing = gradeCourseQuestions(COURSE_EXAMPLE_QUESTIONS, { [first.id]: first.answerIndex });
  assert.equal(missing.answeredCount, 1);
  assert.deepEqual(missing.unansweredIds, COURSE_EXAMPLE_QUESTIONS.slice(1).map(question => question.id));
});

test('无效选项不能视作已作答，空练习得到有限结果', () => {
  const first = COURSE_EXAMPLE_QUESTIONS[0];
  for (const invalid of [-1, first.options.length, NaN]) {
    const result = gradeCourseQuestions([first], { [first.id]: invalid });
    assert.equal(result.answeredCount, 0);
    assert.equal(result.score, 0);
    assert.deepEqual(result.unansweredIds, [first.id]);
  }
  assert.equal(gradeCourseQuestions([], {}).score, 0);
});
