import { aiApi } from './api';
import { extractApiError } from './axios';
import { expectedOutcome, type RunOutcome } from './runners';
import { formatTable } from './sql';
import type { AiLanguage, ExerciseKind, LessonExercise, PracticeEnvironment } from '../types';

export interface Check {
  ok: boolean;
  text: string;
  error?: string;
}

/** Runs a task's model answer in the browser: does it work, and what must the student get. */
export async function verifyExercise(item: LessonExercise, rowsWord: (n: number) => string): Promise<Check> {
  if (item.kind === 'text') return { ok: true, text: item.solution };
  try {
    const out: RunOutcome = await expectedOutcome(item);
    if (!out.ok) {
      const error = (out.error.line ? `line ${out.error.line}: ` : '') + out.error.message + (out.error.details ? `\n${out.error.details}` : '');
      return { ok: false, text: error, error };
    }
    if (item.kind === 'sql') {
      if (!out.table?.columns.length) return { ok: false, text: 'not a SELECT', error: 'The solution must be a SELECT that returns rows.' };
      return { ok: true, text: formatTable(out.table, rowsWord) };
    }
    return { ok: true, text: out.output || '(no output)' };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    return { ok: false, text: error, error };
  }
}

export interface PracticeOrder {
  lessonId: string;
  count: number;
  kind: ExerciseKind | 'auto';
  /** SQL dialect or programming language; left out, the AI picks. */
  codeLanguage?: string;
  environment: PracticeEnvironment;
  deep: boolean;
  language: AiLanguage;
}

/** What happens while the tasks are written, for a log. */
export type PracticeEvent =
  | { type: 'writing'; from: number; to: number; total: number }
  | { type: 'fixing'; n: number; error: string }
  | { type: 'works'; n: number }
  | { type: 'broken'; n: number }
  | { type: 'error'; text: string };

/**
 * Writes a set of practice tasks from easy to hard. A small model writes 3-5 tasks well at a time, so the set is
 * asked for in parts; every task is run in the browser at once, and a broken one is sent back to the AI with its
 * error to be fixed. Each finished task is handed to onTask with its check.
 */
export async function writePractice(
  order: PracticeOrder,
  rowsWord: (n: number) => string,
  onEvent: (e: PracticeEvent) => void,
  onTask?: (task: LessonExercise, check: Check) => void,
): Promise<{ tasks: LessonExercise[]; checks: Check[] }> {
  // Thinking takes about 50 s per task: two at a time keep each request well under the 5-minute limits.
  const batch = order.deep ? 2 : 5;
  const tasks: LessonExercise[] = [];
  const checks: Check[] = [];
  try {
    for (let start = 1; start <= order.count; ) {
      const end = Math.min(order.count, start + batch - 1);
      onEvent({ type: 'writing', from: start, to: end, total: order.count });
      const drafts = await aiApi.generateExercises({
        lessonId: order.lessonId,
        count: end - start + 1,
        kind: order.kind,
        codeLanguage: order.codeLanguage,
        environment: order.environment,
        startLevel: start,
        total: order.count,
        previous: tasks.map((m) => m.prompt),
        setup: tasks.find((m) => m.kind === 'sql')?.setup,
        deep: order.deep,
        language: order.language,
      });
      if (drafts.length === 0) break;
      for (const [k, draft] of drafts.entries()) {
        let task = draft;
        const n = start + k;
        let check = await verifyExercise(task, rowsWord);
        if (!check.ok) {
          onEvent({ type: 'fixing', n, error: (check.error ?? '').split('\n')[0] });
          try {
            task = await aiApi.fixExercise(task, check.error ?? '', order.deep, order.language);
            check = await verifyExercise(task, rowsWord);
          } catch (err) {
            onEvent({ type: 'error', text: extractApiError(err) });
          }
        }
        onEvent(check.ok ? { type: 'works', n } : { type: 'broken', n });
        tasks.push(task);
        checks.push(check);
        onTask?.(task, check);
      }
      start += drafts.length;
    }
  } catch (err) {
    onEvent({ type: 'error', text: extractApiError(err) });
  }
  return { tasks, checks };
}

const TASK_WORD = '(?:задани|задач|упражн|уровн|урев|практи|тест|вопрос|машқ|машк|супориш|савол|task|exercis|level|question|practi)';
const NOT_LESSON = '(?:(?!урок|дарс|lesson)\\S+\\s+)';

/**
 * How many practice tasks the admin asked for in the wishes line of the AI terminal ("сделай 10 заданий",
 * "1 урок с 10 уровнями", "10 practical tasks"): a number next to a word about tasks. 0 for "без практики", else null.
 */
export function practiceCountFromWishes(wishes: string): number | null {
  const text = wishes.toLowerCase();
  if (/без\s+(?:практ|задан|задач)|no\s+(?:practi|task|exercis)|бе\s+(?:машқ|машк|супориш)/.test(text)) return 0;
  const match =
    text.match(new RegExp(`(\\d{1,2})\\s*${NOT_LESSON}{0,2}?${TASK_WORD}`)) ??
    text.match(new RegExp(`${TASK_WORD}\\S*\\s*${NOT_LESSON}{0,1}?(\\d{1,2})`));
  if (!match) return null;
  return Math.min(10, Math.max(1, Number(match[1])));
}
