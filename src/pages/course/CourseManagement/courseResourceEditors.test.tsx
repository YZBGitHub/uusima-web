import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { test } from "node:test";
import assert from "node:assert/strict";
import CourseResourcesSection from "./CourseResourcesSection";
import CourseChapterEditorModal from "./CourseChapterEditorModal";
import CourseEditor from "./CourseEditor";
import TeacherCourseEditor from "../TeacherCourseManagement/TeacherCourseEditor";
import CourseResourceContentsList, { paginateResourceEntries, resourceDirectoryEntries } from "./CourseResourceContentsList";
import ChapterResourceBinding from "./ChapterResourceBinding";
import type { CourseResourceFolder } from "./courseResourceStorage";

test("开发人员端与教师自建课程均保留原编辑入口并提供课程资源及章节编辑", () => {
  const developer = renderToStaticMarkup(
    <CourseEditor courseId={12} onBack={() => {}} />,
  );
  const teacher = renderToStaticMarkup(
    <TeacherCourseEditor
      course={{
        id: 12,
        title: "自建课程",
        chapters: [{ id: 1, title: "自建章节", tasks: [] }],
      }}
      onBack={() => {}}
    />,
  );
  for (const html of [developer, teacher]) {
    assert.match(html, /课程资源/);
    assert.match(html, /编辑章节/);
    assert.match(html, /基本信息/);
    assert.match(html, /AI技能助手/);
  }
  assert.match(developer, /第一章：图片标注/);
  assert.match(teacher, /自建章节/);
});

test("课程资源去掉共享开关，根目录保留新增文件夹和章节关联列", () => {
  const html = renderToStaticMarkup(
    <CourseResourcesSection courseId="teacher:12" showToast={() => {}} />,
  );
  assert.match(html, /新建文件夹/);
  assert.match(html, /章节关联/);
  assert.doesNotMatch(html, /是否共享|共享此文件夹|role="switch"/);
  assert.match(html, /10 GB/);
  assert.doesNotMatch(html, /课程资源分页/);
});

test("章节编辑包含名称、备注和一级文件夹选择，打开不会提前提交", () => {
  let writes = 0;
  const html = renderToStaticMarkup(
    <CourseChapterEditorModal
      courseId="teacher:12"
      chapter={{
        id: 1,
        title: "原章节",
        remark: "原备注",
        resourceFolderId: "root",
      }}
      onClose={() => {}}
      onSave={() => {
        writes++;
      }}
    />,
  );
  assert.match(html, /章节名称/);
  assert.match(html, /原章节/);
  assert.match(html, /章节备注/);
  assert.match(html, /原备注/);
  assert.match(html, /绑定课程资源文件夹/);
  assert.match(html, /不绑定文件夹/);
  assert.match(html, /正在读取课程资源/);
  assert.equal(writes, 0);
});

function directoryFixture() {
  const root: CourseResourceFolder = {
    id: 'root', name: '课程资料', remark: '课程资料备注',
    files: Array.from({ length: 6 }, (_, index) => ({
      id: `file-${index + 1}`, name: `课件${index + 1}.pdf`, size: 1024, type: 'PDF',
      uploadedAt: '2026-12-06T00:00:00.000Z', content: new Blob(),
    })),
  };
  const children = Array.from({ length: 6 }, (_, index) => ({
    id: `child-${index + 1}`, parentId: root.id, name: `子文件夹${index + 1}`, remark: '资料备注', files: [],
  }));
  const nested = { id: 'nested', parentId: children[0].id, name: '三级文件夹', remark: '', files: [] };
  return { root, children, folders: [root, ...children, nested] };
}

test('同一目录的子文件夹与文件共同分页，不混入孙目录或其它目录内容', () => {
  const { root, children, folders } = directoryFixture();
  const entries = resourceDirectoryEntries(folders, root);
  const first = paginateResourceEntries(entries, 1);
  const second = paginateResourceEntries(entries, 2);
  assert.equal(first.total, 12);
  assert.equal(first.pageCount, 2);
  assert.equal(first.entries.length, 10);
  assert.deepEqual(first.entries.map(entry => entry.kind), [...Array(6).fill('folder'), ...Array(4).fill('file')]);
  assert.deepEqual(second.entries.map(entry => entry.value.id), ['file-5', 'file-6']);
  const allIds = [...first.entries, ...second.entries].map(entry => `${entry.kind}:${entry.value.id}`);
  assert.equal(new Set(allIds).size, 12);
  assert.deepEqual(resourceDirectoryEntries(folders, children[0]).map(entry => entry.value.id), ['nested']);
});

test('分页支持不同大小，删除末页内容后限制在有效页，空目录范围为零', () => {
  const { root, folders } = directoryFixture();
  const entries = resourceDirectoryEntries(folders, root);
  assert.equal(paginateResourceEntries(entries, 1, 20).entries.length, 12);
  assert.equal(paginateResourceEntries(entries, 1, 20).pageCount, 1);
  const afterDelete = paginateResourceEntries(entries.slice(0, 10), 2);
  assert.equal(afterDelete.page, 1);
  assert.equal(afterDelete.entries.length, 10);
  const afterUpload = paginateResourceEntries(entries, afterDelete.page);
  assert.equal(afterUpload.page, 1);
  assert.equal(afterUpload.pageCount, 2);
  const empty = paginateResourceEntries([], 3);
  assert.deepEqual([empty.page, empty.pageCount, empty.start, empty.end], [1, 1, 0, 0]);
});

test('文件夹内仅渲染一个混合列表，默认十条并保留文件夹和文件操作', () => {
  const { root, folders } = directoryFixture();
  const html = renderToStaticMarkup(<CourseResourceContentsList
    folder={root} folders={folders} busy={false}
    onOpenFolder={() => {}} onEditFolder={() => {}} onDeleteFolder={() => {}} onDeleteFile={() => {}}
  />);
  assert.equal((html.match(/<table\b/g) || []).length, 1);
  assert.equal((html.match(/<tr\b/g) || []).length, 11);
  assert.match(html, /子文件夹1/);
  assert.match(html, /课件4.pdf/);
  assert.doesNotMatch(html, /课件5.pdf|三级文件夹/);
  assert.match(html, /编辑文件夹 子文件夹1/);
  assert.match(html, /删除文件 课件1.pdf/);
  assert.match(html, /<option value="10" selected="">10 条\/页<\/option>/);
  for (const size of [20, 50, 100]) assert.match(html, new RegExp(`value="${size}"`));
  assert.match(html, /第 1 \/ 2 页/);
});

test('章节列表关联展示实际资源文件夹名称，重命名后展示新名称，未关联不显示', () => {
  const { root } = directoryFixture();
  const renderBinding = (folder: CourseResourceFolder, folderId: string | undefined = root.id) => renderToStaticMarkup(
    <ChapterResourceBinding folderId={folderId} resources={{ folders: [folder], failed: false }} onOpenResources={() => {}} />,
  );
  assert.match(renderBinding(root), /关联课程资源：「课程资料」/);
  assert.match(renderBinding({ ...root, name: '实验指导书' }), /关联课程资源：「实验指导书」/);
  assert.equal(renderToStaticMarkup(<ChapterResourceBinding resources={{ folders: [root], failed: false }} onOpenResources={() => {}} />), '');
  assert.match(renderBinding(root, 'deleted'), /关联的文件夹已不存在/);
});
