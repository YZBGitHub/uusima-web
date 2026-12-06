import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assertResourceCapacity, USER_RESOURCE_LIMIT, CourseResourceFolder, folderSize, formatResourceSize, resourceSize, resourceSnapshot, childResourceFolders, folderAncestors, folderDescendantIds, folderFileCount, removeResourceFolder, rootResourceFolders, saveResourceFolder, teacherCourseResourceKey, validateChapterFolder } from './courseResourceStorage';

function folder(id: string, sizes: number[]): CourseResourceFolder {
  return { id, name: id, remark: '', shared: false, files: sizes.map((size, index) => ({
    id: `${id}-${index}`, name: `${index}.txt`, size, type: 'TXT', uploadedAt: '2026-10-15T00:00:00.000Z', content: new Blob(),
  })) };
}

test('容量按所有文件夹累计，包括未共享文件夹', () => {
  const folders = [folder('a', [1024, 2048]), folder('b', [4096]), folder('empty', [])];
  assert.equal(folderSize(folders[0]), 3072);
  assert.equal(resourceSize(folders), 7168);
  assert.equal(resourceSize([]), 0);
});

test('恰好 10GB 允许上传，超过一个字节或批量累计超过上限均被拒绝', () => {
  const folders = [folder('a', [USER_RESOURCE_LIMIT - 10])];
  assert.doesNotThrow(() => assertResourceCapacity(resourceSize(folders), 10));
  assert.throws(() => assertResourceCapacity(resourceSize(folders), 11), /不能超过 10GB/);
  assert.throws(() => assertResourceCapacity(0, USER_RESOURCE_LIMIT + 1), /不能超过 10GB/);
});

test('删除文件或整个文件夹后可重新使用释放的容量', () => {
  const folders = [folder('a', [USER_RESOURCE_LIMIT - 1024]), folder('b', [1024])];
  assert.throws(() => assertResourceCapacity(resourceSize(folders), 1));
  const deletedFolder = folders.filter(item => item.id !== 'b');
  assert.equal(resourceSize(deletedFolder), USER_RESOURCE_LIMIT - 1024);
  assert.doesNotThrow(() => assertResourceCapacity(resourceSize(deletedFolder), 1024));
  const deletedFile = folders.map(item => item.id === 'a' ? { ...item, files: [] } : item);
  assert.equal(resourceSize(deletedFile), 1024);
});

test('空文件可保存，非法上传大小不计入容量', () => {
  assert.doesNotThrow(() => assertResourceCapacity(USER_RESOURCE_LIMIT, 0));
  for (const bytes of [-1, NaN, Infinity, 1.5]) assert.throws(() => assertResourceCapacity(0, bytes));
});

test('容量显示使用一致的单位', () => {
  assert.equal(formatResourceSize(0), '0 B');
  assert.equal(formatResourceSize(1024), '1 KB');
  assert.equal(formatResourceSize(1024 ** 2), '1 MB');
  assert.equal(formatResourceSize(USER_RESOURCE_LIMIT), '10 GB');
  assert.equal(formatResourceSize(1536), '1.5 KB');
});


test('当前用户所有课程共用 10GB，课程自身未超限也不能突破用户总容量', () => {
  const courses = [
    { courseId: 1, folders: [folder('a', [6 * 1024 ** 3])] },
    { courseId: 2, folders: [folder('b', [3 * 1024 ** 3])] },
  ];
  const snapshot = resourceSnapshot(courses, 2);
  assert.equal(resourceSize(snapshot.folders), 3 * 1024 ** 3);
  assert.equal(snapshot.userUsedBytes, 9 * 1024 ** 3);
  assert.doesNotThrow(() => assertResourceCapacity(snapshot.userUsedBytes, 1024 ** 3));
  assert.throws(() => assertResourceCapacity(snapshot.userUsedBytes, 2 * 1024 ** 3), /当前用户总资源大小/);
  const emptyCourse = resourceSnapshot(courses, 3);
  assert.deepEqual(emptyCourse.folders, []);
  assert.equal(emptyCourse.userUsedBytes, snapshot.userUsedBytes);
  const afterDelete = resourceSnapshot([courses[1]], 2);
  assert.equal(afterDelete.userUsedBytes, 3 * 1024 ** 3);
  assert.doesNotThrow(() => assertResourceCapacity(afterDelete.userUsedBytes, 7 * 1024 ** 3));
});

test('多级目录可逐层创建，同名校验限定在同一父目录', () => {
  const root = saveResourceFolder([], { name: '  课件  ', remark: '根目录' }, () => 'root');
  const child = saveResourceFolder(root, { name: '课件', remark: '', parentId: 'root' }, () => 'child');
  const nested = saveResourceFolder(child, { name: '课件', remark: '', parentId: 'child' }, () => 'nested');
  assert.deepEqual(rootResourceFolders(nested).map(item => item.id), ['root']);
  assert.deepEqual(childResourceFolders(nested, 'root').map(item => item.id), ['child']);
  assert.deepEqual(folderAncestors(nested, 'nested').map(item => item.id), ['root', 'child', 'nested']);
  assert.throws(() => saveResourceFolder(nested, { name: '课件', remark: '', parentId: 'root' }), /同名文件夹/);
  assert.throws(() => saveResourceFolder(nested, { name: '资料', remark: '', parentId: 'deleted' }), /上级文件夹已被删除/);
  assert.throws(() => saveResourceFolder(nested, { name: ' ', remark: '' }), /请输入文件夹名称/);
});

test('编辑旧文件夹保留文件、父目录与旧属性，不会移动文件夹或覆盖其它目录', () => {
  const items = [folder('root', [2]), { ...folder('child', [3]), parentId: 'root', shared: true }];
  const updated = saveResourceFolder(items, { id: 'child', name: ' 实验材料 ', remark: ' 修改备注 ', parentId: null });
  assert.equal(updated[1].name, '实验材料');
  assert.equal(updated[1].remark, '修改备注');
  assert.equal(updated[1].parentId, 'root');
  assert.equal(updated[1].shared, true);
  assert.equal(updated[1].files, items[1].files);
  assert.equal(updated[0], items[0]);
  assert.equal(items[1].name, 'child');
  assert.throws(() => saveResourceFolder(items, { id: 'missing', name: '资料', remark: '' }), /文件夹已被删除/);
});

test('文件夹大小和文件数包含后代，用户总空间不重复累计，删除完整子树后释放容量', () => {
  const items = [folder('root', [10]), { ...folder('child', [20, 30]), parentId: 'root' }, { ...folder('nested', [40]), parentId: 'child' }, folder('other', [50])];
  assert.equal(folderSize(items[0], items), 100);
  assert.equal(folderFileCount(items[0], items), 4);
  assert.equal(resourceSize(items), 150);
  const remaining = removeResourceFolder(items, 'child', []);
  assert.deepEqual(remaining.map(item => item.id), ['root', 'other']);
  assert.equal(resourceSize(remaining), 60);
  assert.equal(items.length, 4);
  assert.deepEqual([...folderDescendantIds(items, 'root')], ['root', 'child', 'nested']);
});

test('章节仅能绑定一级目录，关联期间禁止删除，解绑后允许删除整棵目录', () => {
  const items = [folder('root', []), { ...folder('child', []), parentId: 'root' }];
  assert.doesNotThrow(() => validateChapterFolder(items, 'root'));
  assert.doesNotThrow(() => validateChapterFolder(items, undefined));
  assert.throws(() => validateChapterFolder(items, 'child'), /不是一级文件夹/);
  assert.throws(() => validateChapterFolder(items, 'unknown'), /不存在/);
  const chapters = [{ id: 1, title: '第一章', resourceFolderId: 'root' }, { id: 2, title: '第二章', resourceFolderId: 'root' }];
  assert.throws(() => removeResourceFolder(items, 'root', chapters), /解除绑定/);
  assert.deepEqual(removeResourceFolder(items, 'root', chapters.map(chapter => ({ ...chapter, resourceFolderId: undefined }))), []);
});

test('同编号教师课程与开发人员课程的资源隔离，全部课程继续共用用户容量', () => {
  const records = [{ courseId: 1, folders: [folder('developer', [20])] }, { courseId: teacherCourseResourceKey(1), folders: [folder('teacher', [30])] }];
  assert.deepEqual(resourceSnapshot(records, 1).folders.map(item => item.id), ['developer']);
  assert.deepEqual(resourceSnapshot(records, teacherCourseResourceKey(1)).folders.map(item => item.id), ['teacher']);
  assert.equal(resourceSnapshot(records, teacherCourseResourceKey(1)).userUsedBytes, 50);
});
