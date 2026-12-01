import React from 'react';

function InlineText({ text }: { text: string }) {
  return <>{text.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*)/g).map((part, index) => {
    if (part.startsWith('`') && part.endsWith('`')) {
      return <code key={index} className="rounded bg-slate-100 px-1.5 py-0.5 text-[0.92em] text-blue-700 font-mono break-words">{part.slice(1, -1)}</code>;
    }
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index} className="font-semibold text-slate-800">{part.slice(2, -2)}</strong>;
    }
    return <React.Fragment key={index}>{part}</React.Fragment>;
  })}</>;
}

const unorderedItem = /^\s*[-*+]\s+(.*)$/;
const orderedItem = /^\s*(\d+)[.)]\s+(.*)$/;
const headingLine = /^(#{1,6})\s+(.+)$/;
const fenceLine = /^\s*```([^`]*)$/;
const startsBlock = (line: string) => !line.trim() || headingLine.test(line)
  || fenceLine.test(line) || unorderedItem.test(line) || orderedItem.test(line)
  || /^\s*>\s?/.test(line) || /^\s*(?:---+|\*\*\*+)\s*$/.test(line);

/** Render generated teaching text as React elements; source HTML remains plain text. */
export default function AiCourseTaskContent({ content }: { content: string }) {
  if (!content.trim()) return <p className="text-sm text-slate-400">教学内容正在生成，完成后将在这里展示。</p>;
  const lines = content.replace(/\r\n?/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    const blockKey = index;
    if (!line.trim()) { index++; continue; }

    const fence = line.match(fenceLine);
    if (fence) {
      const codeLines: string[] = [];
      index++;
      while (index < lines.length && !/^\s*```\s*$/.test(lines[index])) codeLines.push(lines[index++]);
      if (index < lines.length) index++;
      blocks.push(<div key={blockKey} className="my-5 overflow-hidden rounded-xl border border-slate-200">
        {fence[1].trim() && <div className="border-b border-slate-200 bg-slate-50 px-4 py-1.5 font-mono text-[10px] text-slate-400">{fence[1].trim()}</div>}
        <pre className="overflow-x-auto bg-slate-900 p-4 text-xs leading-6 text-slate-100"><code>{codeLines.join('\n')}</code></pre>
      </div>);
      continue;
    }

    const heading = line.match(headingLine);
    if (heading) {
      const Heading = `h${heading[1].length}` as React.ElementType;
      blocks.push(<Heading key={blockKey} className={`font-semibold text-slate-800 ${heading[1].length <= 2 ? 'mt-7 mb-3 text-base' : 'mt-5 mb-2 text-sm'}`}><InlineText text={heading[2]} /></Heading>);
      index++;
      continue;
    }

    if (/^\s*(?:---+|\*\*\*+)\s*$/.test(line)) {
      blocks.push(<hr key={blockKey} className="my-6 border-slate-200" />);
      index++;
      continue;
    }

    const ordered = line.match(orderedItem);
    if (ordered || unorderedItem.test(line)) {
      const items: React.ReactNode[] = [];
      const pattern = ordered ? orderedItem : unorderedItem;
      while (index < lines.length) {
        const item = lines[index].match(pattern);
        if (!item) break;
        const text = ordered ? item[2] : item[1];
        const checklist = !ordered && text.match(/^\[([ xX])\]\s+(.*)$/);
        items.push(<li key={index} className="pl-1">
          {checklist ? <span className="inline-flex items-start gap-2"><input aria-label={checklist[2]} type="checkbox" checked={checklist[1].toLowerCase() === 'x'} readOnly disabled className="mt-2 shrink-0 accent-blue-600" /><span><InlineText text={checklist[2]} /></span></span> : <InlineText text={text} />}
        </li>);
        index++;
      }
      blocks.push(ordered
        ? <ol key={blockKey} start={Number(ordered[1])} className="my-3 list-decimal space-y-2 pl-5 marker:text-slate-400">{items}</ol>
        : <ul key={blockKey} className="my-3 list-disc space-y-2 pl-5 marker:text-blue-400">{items}</ul>);
      continue;
    }

    if (/^\s*>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (index < lines.length && /^\s*>\s?/.test(lines[index])) quoteLines.push(lines[index++].replace(/^\s*>\s?/, ''));
      blocks.push(<blockquote key={blockKey} className="my-4 whitespace-pre-line rounded-r-lg border-l-2 border-blue-300 bg-blue-50/50 px-4 py-3 text-slate-500"><InlineText text={quoteLines.join('\n')} /></blockquote>);
      continue;
    }

    const paragraph: string[] = [line];
    index++;
    while (index < lines.length && !startsBlock(lines[index])) paragraph.push(lines[index++]);
    blocks.push(<p key={blockKey} className="my-3 whitespace-pre-line break-words"><InlineText text={paragraph.join('\n')} /></p>);
  }

  return <div className="text-sm leading-7 text-slate-600 [&>:first-child]:mt-0 [&>:last-child]:mb-0">{blocks}</div>;
}
