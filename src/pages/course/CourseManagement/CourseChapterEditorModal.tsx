import React, { useEffect, useId, useRef, useState } from "react";
import { Loader2, X } from "lucide-react";
import {
  accessCourseResources,
  rootResourceFolders,
  validateChapterFolder,
  type CourseResourceChapter,
  type CourseResourceFolder,
  type CourseResourceKey,
} from "./courseResourceStorage";

export interface ChapterEditFields {
  title: string;
  remark: string;
  resourceFolderId?: string;
}

export default function CourseChapterEditorModal({
  courseId,
  chapter,
  onClose,
  onSave,
}: {
  courseId: CourseResourceKey;
  chapter: CourseResourceChapter;
  onClose: () => void;
  onSave: (fields: ChapterEditFields) => void | Promise<void>;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const opener = useRef(
    typeof document === "undefined"
      ? null
      : (document.activeElement as HTMLElement | null),
  );
  const id = useId();
  const [title, setTitle] = useState(chapter.title);
  const [remark, setRemark] = useState(chapter.remark || "");
  const [folderId, setFolderId] = useState(chapter.resourceFolderId || "");
  const [folders, setFolders] = useState<CourseResourceFolder[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
      dialog?.close();
      if (opener.current?.isConnected) opener.current.focus();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadFailed(false);
    setError("");
    accessCourseResources(courseId)
      .then((data) => {
        if (!cancelled) setFolders(rootResourceFolders(data.folders));
      })
      .catch((reason) => {
        if (!cancelled) {
          setLoadFailed(true);
          setError(
            reason instanceof Error
              ? reason.message
              : "文件夹读取失败，请重试。",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [courseId, reload]);

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || loading || loadFailed) return;
    if (!title.trim()) {
      setError("请输入章节名称。");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const current = await accessCourseResources(courseId);
      validateChapterFolder(current.folders, folderId || undefined);
      await onSave({
        title: title.trim(),
        remark: remark.trim(),
        resourceFolderId: folderId || undefined,
      });
      onClose();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "章节保存失败，请重试。",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={`${id}-title`}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      className="fixed inset-0 m-auto w-[calc(100%_-_2rem)] max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-slate-200 bg-white p-0 text-sm text-slate-700 shadow-2xl backdrop:bg-black/35"
    >
      <form onSubmit={save}>
        <header className="flex items-center justify-between border-b border-slate-100 p-5">
          <h3
            id={`${id}-title`}
            className="text-base font-semibold text-slate-800"
          >
            编辑章节
          </h3>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="关闭章节编辑"
            className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="space-y-5 p-5">
          <div>
            <label htmlFor={`${id}-name`} className="mb-2 block">
              章节名称 <span className="text-red-500">*</span>
            </label>
            <input
              autoFocus
              required
              maxLength={200}
              id={`${id}-name`}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="h-10 w-full rounded border border-slate-200 px-3 outline-none focus:border-[#409eff]"
            />
          </div>
          <div>
            <label htmlFor={`${id}-remark`} className="mb-2 block">
              章节备注
            </label>
            <textarea
              id={`${id}-remark`}
              maxLength={500}
              rows={4}
              value={remark}
              onChange={(event) => setRemark(event.target.value)}
              placeholder="请输入章节备注"
              className="w-full resize-y rounded border border-slate-200 p-3 outline-none focus:border-[#409eff]"
            />
            <p className="mt-1 text-right text-xs text-slate-400">
              {remark.length}/500
            </p>
          </div>
          <div>
            <label htmlFor={`${id}-folder`} className="mb-2 block">
              绑定课程资源文件夹
            </label>
            <select
              id={`${id}-folder`}
              disabled={loading || loadFailed || busy}
              value={folderId}
              onChange={(event) => setFolderId(event.target.value)}
              className="h-10 w-full rounded border border-slate-200 bg-white px-3 outline-none focus:border-[#409eff] disabled:bg-slate-50"
            >
              <option value="">不绑定文件夹</option>
              {folderId &&
                !folders.some((folder) => folder.id === folderId) &&
                !loading && (
                  <option value={folderId} disabled>
                    原关联文件夹不可用，请重新选择
                  </option>
                )}
              {folders.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.name}
                </option>
              ))}
            </select>
            <p className="mt-2 text-xs leading-5 text-slate-400">
              {loading
                ? "正在读取课程资源…"
                : "仅可绑定当前课程的一级文件夹；可先到“课程资源”中新建文件夹。"}
            </p>
          </div>
          {error && (
            <p role="alert" className="text-red-500">
              {error}
              {loadFailed && (
                <button
                  type="button"
                  onClick={() => setReload((value) => value + 1)}
                  className="ml-2 underline"
                >
                  重试
                </button>
              )}
            </p>
          )}
        </div>
        <footer className="flex justify-end gap-3 border-t border-slate-100 p-4">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="cursor-pointer rounded border border-slate-200 px-4 py-2 hover:bg-slate-50"
          >
            取消
          </button>
          <button
            type="submit"
            disabled={busy || loading || loadFailed}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded bg-[#409eff] px-4 py-2 text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {busy ? "保存中…" : "保存"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
