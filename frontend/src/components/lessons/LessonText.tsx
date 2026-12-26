import React from 'react';
import { cn } from '../../lib/format';
import { parseLessonText, type TextBlock } from '../../lib/lessonText';

/** Words between ** become bold, and words between ` look like code. */
const Inline: React.FC<{ text: string }> = ({ text }) => (
  <>
    {text.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/).map((part, i) => {
      if (/^\*\*.+\*\*$/.test(part)) return <strong key={i} className="font-bold">{part.slice(2, -2)}</strong>;
      if (/^`.+`$/.test(part)) return <code key={i} className="rounded-md bg-slate-500/15 px-1.5 py-0.5 font-mono text-[0.9em]">{part.slice(1, -1)}</code>;
      return part;
    })}
  </>
);

const Block: React.FC<{ block: TextBlock }> = ({ block }) => {
  if (block.kind === 'heading') {
    return <h3 className={cn('pt-2 font-bold first:pt-0', block.level <= 2 ? 'text-lg' : 'text-base')}><Inline text={block.text} /></h3>;
  }
  if (block.kind === 'code') {
    return <pre className="overflow-x-auto rounded-2xl bg-slate-900 p-4 font-mono text-sm leading-relaxed text-slate-100">{block.text}</pre>;
  }
  if (block.kind === 'list') {
    const List = block.ordered ? 'ol' : 'ul';
    return (
      <List start={block.ordered ? block.start : undefined} className={cn('space-y-1.5 pl-6', block.ordered ? 'list-decimal' : 'list-disc')}>
        {block.items.map((item, i) => <li key={i}><Inline text={item} /></li>)}
      </List>
    );
  }
  return <p className="whitespace-pre-wrap"><Inline text={block.text} /></p>;
};

/** The text of a lesson with its headings, lists, bold words and code, instead of raw "##" and "**". */
export const LessonText: React.FC<{ text: string; className?: string }> = ({ text, className }) => (
  <div className={cn('space-y-3 text-[15px] leading-relaxed break-words', className)}>
    {parseLessonText(text).map((block, i) => <Block key={i} block={block} />)}
  </div>
);
