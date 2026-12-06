import React, { useEffect, useState } from 'react';
import { accessCourseResources, type CourseResourceFolder, type CourseResourceKey } from './courseResourceStorage';

interface ChapterResourceFolders {
  folders: CourseResourceFolder[] | null;
  failed: boolean;
}

export function useChapterResourceFolders(courseId: CourseResourceKey, enabled: boolean): ChapterResourceFolders {
  const [resources, setResources] = useState<ChapterResourceFolders>({ folders: null, failed: false });

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const refresh = () => {
      accessCourseResources(courseId).then(data => {
        if (!cancelled) setResources({ folders: data.folders, failed: false });
      }).catch(() => {
        if (!cancelled) setResources({ folders: null, failed: true });
      });
    };
    setResources({ folders: null, failed: false });
    refresh();
    window.addEventListener('focus', refresh);
    return () => { cancelled = true; window.removeEventListener('focus', refresh); };
  }, [courseId, enabled]);

  return resources;
}

export default function ChapterResourceBinding({ folderId, resources, onOpenResources }: {
  folderId?: string;
  resources: ChapterResourceFolders;
  onOpenResources: () => void;
}) {
  if (!folderId) return null;
  const folder = resources.folders?.find(item => item.id === folderId && !item.parentId);
  const label = resources.failed ? '资源读取失败，点击查看课程资源'
    : resources.folders === null ? '正在读取资源文件夹…'
    : folder ? `「${folder.name}」` : '关联的文件夹已不存在';

  return <button type="button" onClick={onOpenResources} className="break-all text-left leading-6 text-[#409eff] hover:underline">关联课程资源：{label}</button>;
}
