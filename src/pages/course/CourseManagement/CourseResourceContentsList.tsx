import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Edit3, File, Folder, Trash2 } from 'lucide-react';
import {
  childResourceFolders, folderFileCount, folderSize, formatResourceSize,
  type CourseResourceFile, type CourseResourceFolder,
} from './courseResourceStorage';

type ResourceEntry =
  | { kind: 'folder'; value: CourseResourceFolder }
  | { kind: 'file'; value: CourseResourceFile };

export function resourceDirectoryEntries(folders: CourseResourceFolder[], folder: CourseResourceFolder): ResourceEntry[] {
  return [
    ...childResourceFolders(folders, folder.id).map(value => ({ kind: 'folder' as const, value })),
    ...folder.files.map(value => ({ kind: 'file' as const, value })),
  ];
}

export function paginateResourceEntries(entries: ResourceEntry[], requestedPage: number, pageSize = 10) {
  const pageCount = Math.max(1, Math.ceil(entries.length / pageSize));
  const page = Math.max(1, Math.min(requestedPage, pageCount));
  const start = (page - 1) * pageSize;
  return {
    entries: entries.slice(start, start + pageSize),
    page, pageCount, total: entries.length,
    start: entries.length ? start + 1 : 0,
    end: Math.min(start + pageSize, entries.length),
  };
}

export default function CourseResourceContentsList({ folder, folders, busy, onOpenFolder, onEditFolder, onDeleteFolder, onDeleteFile }: {
  folder: CourseResourceFolder;
  folders: CourseResourceFolder[];
  busy: boolean;
  onOpenFolder: (folderId: string) => void;
  onEditFolder: (folder: CourseResourceFolder) => void;
  onDeleteFolder: (folder: CourseResourceFolder) => void;
  onDeleteFile: (file: CourseResourceFile) => void;
}) {
  const [pagination, setPagination] = useState({ folderId: folder.id, page: 1, pageSize: 10 });
  const contents = paginateResourceEntries(
    resourceDirectoryEntries(folders, folder),
    pagination.folderId === folder.id ? pagination.page : 1,
    pagination.pageSize,
  );

  // 切换目录回到第一页；删除最后一页的最后一条后回到有效页。
  useEffect(() => {
    setPagination(current => current.folderId === folder.id && current.page === contents.page
      ? current : { ...current, folderId: folder.id, page: contents.page });
  }, [folder.id, contents.page]);

  const changePage = (page: number) => setPagination(current => ({ ...current, folderId: folder.id, page }));
  const pageButton = 'inline-flex h-8 items-center justify-center gap-1 rounded border border-slate-200 px-3 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer';

  return <>
    <div className="overflow-x-auto">
      <table aria-label="文件夹和文件列表" className="w-full min-w-[900px] text-left">
        <thead className="bg-slate-50 text-slate-500"><tr>{['名称', '备注', '文件数', '大小', '类型', '上传时间', '操作'].map(label => <th key={label} className="px-4 py-3 font-medium">{label}</th>)}</tr></thead>
        <tbody className="divide-y divide-slate-100">
          {contents.entries.map(entry => {
            if (entry.kind === 'folder') {
              const child = entry.value;
              return <tr key={`folder:${child.id}`} className="hover:bg-slate-50/60">
                <td className="max-w-xs px-4 py-4"><button type="button" onClick={() => onOpenFolder(child.id)} className="flex cursor-pointer items-center gap-2 text-[#409eff] hover:underline"><Folder className="h-5 w-5 shrink-0" /><span className="break-all text-left">{child.name}</span></button></td>
                <td className="max-w-64 px-4 py-4 text-slate-500"><p className="line-clamp-2 break-all" title={child.remark}>{child.remark || '—'}</p></td>
                <td className="px-4 py-4 text-slate-500">{folderFileCount(child, folders)}</td>
                <td className="whitespace-nowrap px-4 py-4 text-slate-500">{formatResourceSize(folderSize(child, folders))}</td>
                <td className="px-4 py-4 text-slate-500">文件夹</td>
                <td className="px-4 py-4 text-slate-500">—</td>
                <td className="px-4 py-4"><div className="flex gap-3">
                  <button type="button" disabled={busy} onClick={() => onEditFolder(child)} aria-label={`编辑文件夹 ${child.name}`} className="cursor-pointer text-[#409eff] disabled:opacity-50"><Edit3 className="h-4 w-4" /></button>
                  <button type="button" disabled={busy} onClick={() => onDeleteFolder(child)} aria-label={`删除文件夹 ${child.name}`} title="删除文件夹" className="cursor-pointer text-red-500 disabled:opacity-50"><Trash2 className="h-4 w-4" /></button>
                </div></td>
              </tr>;
            }
            const file = entry.value;
            return <tr key={`file:${file.id}`} className="hover:bg-slate-50/60">
              <td className="max-w-xs px-4 py-4"><span className="flex items-center gap-2"><File className="h-4 w-4 shrink-0 text-[#409eff]" /><span className="break-all">{file.name}</span></span></td>
              <td className="px-4 py-4 text-slate-500">—</td>
              <td className="px-4 py-4 text-slate-500">—</td>
              <td className="whitespace-nowrap px-4 py-4 text-slate-500">{formatResourceSize(file.size)}</td>
              <td className="max-w-40 break-all px-4 py-4 text-slate-500">{file.type}</td>
              <td className="whitespace-nowrap px-4 py-4 text-slate-500">{new Date(file.uploadedAt).toLocaleString('zh-CN', { hour12: false })}</td>
              <td className="px-4 py-4"><button type="button" disabled={busy} onClick={() => onDeleteFile(file)} aria-label={`删除文件 ${file.name}`} className="cursor-pointer text-red-500 hover:text-red-600 disabled:opacity-50">删除</button></td>
            </tr>;
          })}
          {!contents.total && <tr><td colSpan={7} className="px-4 py-12 text-center text-slate-400">暂无文件夹或文件，可新建子文件夹或上传文件</td></tr>}
        </tbody>
      </table>
    </div>
    <nav aria-label="课程资源分页" className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
      <span role="status">共 {contents.total} 条，显示 {contents.start}–{contents.end} 条</span>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2">每页条数
          <select value={pagination.pageSize} onChange={event => setPagination({ folderId: folder.id, page: 1, pageSize: Number(event.target.value) })} className="h-8 rounded border border-slate-200 bg-white px-2 outline-none focus:border-[#409eff]">
            {[10, 20, 50, 100].map(size => <option key={size} value={size}>{size} 条/页</option>)}
          </select>
        </label>
        <button type="button" disabled={contents.page === 1} onClick={() => changePage(contents.page - 1)} className={pageButton}><ChevronLeft className="h-3.5 w-3.5" />上一页</button>
        <span aria-label="当前页码">第 {contents.page} / {contents.pageCount} 页</span>
        <button type="button" disabled={contents.page === contents.pageCount} onClick={() => changePage(contents.page + 1)} className={pageButton}>下一页<ChevronRight className="h-3.5 w-3.5" /></button>
      </div>
    </nav>
  </>;
}
