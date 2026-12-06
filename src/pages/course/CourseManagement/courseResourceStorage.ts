export const USER_RESOURCE_LIMIT = 10 * 1024 ** 3;

export interface CourseResourceFile {
  id: string;
  name: string;
  size: number;
  type: string;
  uploadedAt: string;
  content: Blob;
}

export interface CourseResourceFolder {
  id: string;
  name: string;
  remark: string;
  // Retain the legacy flag when editing old records; sharing is no longer exposed.
  shared?: boolean;
  parentId?: string | null;
  files: CourseResourceFile[];
}

export interface CourseResources {
  courseId: CourseResourceKey;
  folders: CourseResourceFolder[];
}

export type CourseResourceKey = number | string;
export const teacherCourseResourceKey = (id: number): CourseResourceKey => `teacher:${id}`;

export interface CourseResourceChapter {
  id: number;
  title: string;
  remark?: string;
  resourceFolderId?: string;
}

export const rootResourceFolders = (folders: CourseResourceFolder[]) => folders.filter(folder => !folder.parentId);
export const childResourceFolders = (folders: CourseResourceFolder[], parentId: string | null) => folders.filter(folder => (folder.parentId || null) === parentId);

export function folderDescendantIds(folders: CourseResourceFolder[], id: string): Set<string> {
  const result = new Set([id]);
  const pending = [id];
  while (pending.length) {
    const parentId = pending.pop()!;
    folders.forEach(folder => {
      if (folder.parentId === parentId && !result.has(folder.id)) { result.add(folder.id); pending.push(folder.id); }
    });
  }
  return result;
}

export function folderAncestors(folders: CourseResourceFolder[], id: string | null): CourseResourceFolder[] {
  const result: CourseResourceFolder[] = [];
  const seen = new Set<string>();
  let current = folders.find(folder => folder.id === id);
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    result.unshift(current);
    current = folders.find(folder => folder.id === current!.parentId);
  }
  return result;
}

export function folderSize(folder: CourseResourceFolder, folders: CourseResourceFolder[] = [folder]) {
  const ids = folderDescendantIds(folders, folder.id);
  return folders.filter(item => ids.has(item.id)).reduce((sum, item) => sum + item.files.reduce((total, file) => total + file.size, 0), 0);
}
export function folderFileCount(folder: CourseResourceFolder, folders: CourseResourceFolder[]) {
  const ids = folderDescendantIds(folders, folder.id);
  return folders.filter(item => ids.has(item.id)).reduce((sum, item) => sum + item.files.length, 0);
}
export const resourceSize = (folders: CourseResourceFolder[]) => folders.reduce((sum, folder) => sum + folderSize(folder), 0);

export function saveResourceFolder(folders: CourseResourceFolder[], input: { id?: string; name: string; remark: string; parentId?: string | null }, createId: () => string = () => crypto.randomUUID()) {
  const name = input.name.trim();
  if (!name) throw new Error('请输入文件夹名称。');
  const existing = input.id ? folders.find(folder => folder.id === input.id) : undefined;
  if (input.id && !existing) throw new Error('文件夹已被删除，请刷新列表。');
  const parentId = existing ? existing.parentId || null : input.parentId || null;
  if (parentId && !folders.some(folder => folder.id === parentId)) throw new Error('上级文件夹已被删除，请返回资源列表。');
  if (folders.some(folder => folder.id !== input.id && (folder.parentId || null) === parentId && folder.name === name)) throw new Error('当前目录已存在同名文件夹，请使用其他名称。');
  const fields = { name, remark: input.remark.trim(), parentId };
  return existing ? folders.map(folder => folder.id === existing.id ? { ...folder, ...fields } : folder) : [...folders, { id: createId(), ...fields, files: [] }];
}

export function removeResourceFolder(folders: CourseResourceFolder[], id: string, chapters: readonly CourseResourceChapter[]) {
  const ids = folderDescendantIds(folders, id);
  if (chapters.some(chapter => chapter.resourceFolderId && ids.has(chapter.resourceFolderId))) throw new Error('文件夹已被章节关联，请先在课程章节中解除绑定后再删除。');
  return folders.filter(folder => !ids.has(folder.id));
}

export function validateChapterFolder(folders: CourseResourceFolder[], folderId: string | undefined) {
  if (folderId && !rootResourceFolders(folders).some(folder => folder.id === folderId)) throw new Error('关联文件夹不存在或不是一级文件夹，请重新选择。');
}

export function assertResourceCapacity(userUsedBytes: number, addedBytes: number) {
  if (!Number.isSafeInteger(addedBytes) || addedBytes < 0 || userUsedBytes + addedBytes > USER_RESOURCE_LIMIT) {
    throw new Error('当前用户总资源大小不能超过 10GB，所有课程共用此容量，请删除部分资源后重试。');
  }
}

export function resourceSnapshot(courses: CourseResources[], courseId: CourseResourceKey) {
  return {
    folders: courses.find(course => course.courseId === courseId)?.folders ?? [],
    userUsedBytes: courses.reduce((sum, course) => sum + resourceSize(course.folders), 0),
  };
}

export function formatResourceSize(bytes: number) {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const level = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** level;
  return `${Number(value.toFixed(level === 0 ? 0 : 2))} ${units[level]}`;
}

function openResourceDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('uusima-course-resources', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('courses', { keyPath: 'courseId' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('资源存储无法打开，请检查浏览器存储权限。'));
    request.onblocked = () => reject(new Error('资源存储正在升级，请关闭其他课程页面后重试。'));
  });
}

// 当前项目使用单用户本地原型，数据库汇总该用户全部课程资源。
// 在同一读写事务中读取全部课程并修改，避免跨课程、跨标签页绕过用户容量限制。
export async function accessCourseResources(
  courseId: CourseResourceKey,
  update?: (folders: CourseResourceFolder[], userUsedBytes: number) => CourseResourceFolder[],
): Promise<ReturnType<typeof resourceSnapshot>> {
  const database = await openResourceDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction('courses', update ? 'readwrite' : 'readonly');
    const store = transaction.objectStore('courses');
    const request = store.getAll();
    let snapshot: ReturnType<typeof resourceSnapshot> = { folders: [], userUsedBytes: 0 };
    let failure: unknown;
    request.onsuccess = () => {
      try {
        const courses = request.result as CourseResources[];
        snapshot = resourceSnapshot(courses, courseId);
        if (update) {
          const previousCourseBytes = resourceSize(snapshot.folders);
          const folders = update(snapshot.folders, snapshot.userUsedBytes);
          const addedBytes = resourceSize(folders) - previousCourseBytes;
          // 旧版本可能已累计超限，仍允许删除文件或修改文件夹属性。
          if (addedBytes > 0) assertResourceCapacity(snapshot.userUsedBytes, addedBytes);
          store.put({ courseId, folders } satisfies CourseResources);
          snapshot = { folders, userUsedBytes: snapshot.userUsedBytes + addedBytes };
        }
      } catch (error) {
        failure = error;
        transaction.abort();
      }
    };
    transaction.oncomplete = () => {
      database.close();
      resolve(snapshot);
    };
    transaction.onabort = () => {
      database.close();
      reject(failure ?? new Error(transaction.error?.name === 'QuotaExceededError'
        ? '浏览器可用存储空间不足，文件未保存，请释放空间后重试。'
        : '资源保存失败，请检查浏览器存储权限后重试。'));
    };
  });
}
