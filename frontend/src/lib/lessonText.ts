export type TextBlock =
  | { kind: 'heading'; level: number; text: string }
  | { kind: 'code'; text: string }
  | { kind: 'list'; ordered: boolean; start: number; items: string[] }
  | { kind: 'paragraph'; text: string };

const HEADING = /^(#{1,6})\s+(.+?)\s*#*$/;
const BULLET = /^\s{0,3}[-*•]\s+(.+)$/;
const NUMBER = /^\s{0,3}(\d{1,3})[.)]\s+(.+)$/;

/** Splits the text of a lesson into headings, lists, code and paragraphs. */
export function parseLessonText(text: string): TextBlock[] {
  const blocks: TextBlock[] = [];
  let paragraph: string[] = [];
  let code: string[] | null = null;

  const closeParagraph = () => {
    if (paragraph.length > 0) blocks.push({ kind: 'paragraph', text: paragraph.join('\n') });
    paragraph = [];
  };
  const addItem = (ordered: boolean, item: string, start: number) => {
    closeParagraph();
    const last = blocks[blocks.length - 1];
    if (last?.kind === 'list' && last.ordered === ordered) last.items.push(item);
    else blocks.push({ kind: 'list', ordered, start, items: [item] });
  };

  for (const line of text.replace(/\r\n/g, '\n').split('\n')) {
    if (line.trim().startsWith('```')) {
      if (code) blocks.push({ kind: 'code', text: code.join('\n') });
      else closeParagraph();
      code = code ? null : [];
      continue;
    }
    if (code) {
      code.push(line);
      continue;
    }
    const heading = HEADING.exec(line);
    const bullet = BULLET.exec(line);
    const number = NUMBER.exec(line);
    // One "#" in the middle of a lesson is a comment of Python, not a heading.
    if (heading && (heading[1].length > 1 || blocks.length + paragraph.length === 0)) {
      closeParagraph();
      blocks.push({ kind: 'heading', level: heading[1].length, text: heading[2] });
    } else if (bullet) addItem(false, bullet[1], 1);
    else if (number) addItem(true, number[2], Number(number[1]));
    else if (line.trim() === '') closeParagraph();
    else paragraph.push(line);
  }

  // The text may end before the code is closed: nothing of it is lost.
  if (code) blocks.push({ kind: 'code', text: code.join('\n') });
  closeParagraph();
  return blocks;
}
