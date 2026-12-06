import type {
  CourseResourceChapter,
  CourseResourceKey,
} from "./courseResourceStorage";

const storageKey = (courseId: CourseResourceKey) =>
  `uusima_course_chapters_${courseId}`;

export function loadCourseChapters<
  T extends CourseResourceChapter & { tasks: unknown[] },
>(courseId: CourseResourceKey, fallback: T[]): T[] {
  try {
    const stored: unknown = JSON.parse(
      localStorage.getItem(storageKey(courseId)) || "null",
    );
    if (
      Array.isArray(stored) &&
      stored.every(
        (chapter) =>
          chapter &&
          typeof chapter.id === "number" &&
          typeof chapter.title === "string" &&
          Array.isArray(chapter.tasks),
      )
    )
      return stored as T[];
  } catch {
    /* Keep the existing curriculum if browser storage is unavailable or malformed. */
  }
  return fallback;
}

export function saveCourseChapters<T extends CourseResourceChapter>(
  courseId: CourseResourceKey,
  chapters: T[],
) {
  try {
    localStorage.setItem(storageKey(courseId), JSON.stringify(chapters));
  } catch {
    throw new Error(
      "章节保存失败，浏览器存储空间不足或存储权限不可用，请重试。",
    );
  }
}
