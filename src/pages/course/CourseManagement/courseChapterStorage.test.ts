import { test } from "node:test";
import assert from "node:assert/strict";
import { loadCourseChapters, saveCourseChapters } from "./courseChapterStorage";

test("章节名称、备注、资源关联和原步骤一起持久化，按课程隔离", (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const values = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete (globalThis as any).localStorage;
  });
  const chapters = [
    {
      id: 1,
      title: "第一章",
      remark: "学习任务与要求",
      resourceFolderId: "folder-root",
      tasks: [
        { id: "task-1", title: "原步骤", content: "原正文", type: "text" },
      ],
    },
  ];
  saveCourseChapters(1, chapters);
  assert.deepEqual(loadCourseChapters(1, []), chapters);
  assert.deepEqual(loadCourseChapters(2, []), []);
  const renamed = [
    {
      ...chapters[0],
      title: "更新后的章节",
      remark: "新备注",
      resourceFolderId: undefined,
    },
  ];
  saveCourseChapters(1, renamed);
  const reloaded = loadCourseChapters(1, chapters);
  assert.equal(reloaded[0].title, "更新后的章节");
  assert.equal(reloaded[0].remark, "新备注");
  assert.equal(reloaded[0].resourceFolderId, undefined);
  assert.deepEqual(reloaded[0].tasks, chapters[0].tasks);
  values.set("uusima_course_chapters_1", "{broken");
  assert.deepEqual(loadCourseChapters(1, chapters), chapters);
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem() {
        throw new Error("denied");
      },
      setItem() {
        throw new Error("quota");
      },
    },
  });
  assert.deepEqual(loadCourseChapters(1, chapters), chapters);
  assert.throws(() => saveCourseChapters(1, chapters), /章节保存失败/);
});
