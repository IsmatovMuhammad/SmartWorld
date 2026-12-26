import { aiApi, codeApi } from './api';
import { extractApiError } from './axios';
import { isRunnable } from './questions';
import { expectedOutcome, type RunOutcome } from './runners';
import { formatTable } from './sql';
import type { ContentLanguage, ExerciseKind, LessonExercise, PracticeEnvironment } from '../types';

export interface Check {
  ok: boolean;
  text: string;
  error?: string;
}

/** Runs a task's model answer in the browser: does it work, and what must the student get. */
export async function verifyExercise(item: LessonExercise, rowsWord: (n: number) => string): Promise<Check> {
  if (!isRunnable(item)) return { ok: true, text: item.solution };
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

/** The languages the server can run; none when it does not answer, then only the browser's own are used. */
async function installedLanguages(): Promise<string[]> {
  try {
    return (await codeApi.languages()).filter((l) => l.installed).map((l) => l.id);
  } catch {
    return [];
  }
}

export interface PracticeOrder {
  lessonId: string;
  count: number;
  kind: ExerciseKind | 'auto';
  /** SQL dialect or programming language; left out, the AI picks. */
  codeLanguage?: string;
  environment: PracticeEnvironment;
  /** 1 easy, 2 medium, 3 hard for every task; left out, from easy to hard. */
  difficulty?: number;
  /** The admin's wishes, for the topic and style of the tasks. */
  instruction?: string;
  deep: boolean;
  language: ContentLanguage;
}

/** What happens while the tasks are written, for a log. */
export type PracticeEvent =
  | { type: 'writing'; from: number; to: number; total: number }
  | { type: 'fixing'; n: number; error: string }
  | { type: 'works'; n: number }
  | { type: 'broken'; n: number }
  | { type: 'error'; text: string };

/**
 * Writes a set of practice tasks, from easy to hard or all of one level. The model writes 3-5 tasks well at a time, so the set is
 * asked for in parts; every task is run in the browser at once, and a broken one is sent back to the AI with its
 * error to be fixed. Each finished task is handed to onTask with its check. Every question to the AI goes through ask,
 * so a long run can wait there when the AI's limit is used up.
 */
export async function writePractice(
  order: PracticeOrder,
  rowsWord: (n: number) => string,
  onEvent: (e: PracticeEvent) => void,
  onTask?: (task: LessonExercise, check: Check) => void,
  ask: <T>(request: () => Promise<T>) => Promise<T> = (request) => request(),
): Promise<{ tasks: LessonExercise[]; checks: Check[] }> {
  // Thinking takes a minute or more per task: one at a time shows each task at once, and a failure loses only one.
  const batch = order.deep ? 1 : 5;
  // For "auto" the AI must know which languages work here: a C# lecture then gets C# programs to write, not only questions.
  const runnableLanguages = order.kind === 'auto' ? await installedLanguages() : undefined;
  const tasks: LessonExercise[] = [];
  const checks: Check[] = [];
  let failed = false;
  try {
    for (let start = 1; start <= order.count; ) {
      const end = Math.min(order.count, start + batch - 1);
      onEvent({ type: 'writing', from: start, to: end, total: order.count });
      const request = {
        lessonId: order.lessonId,
        count: end - start + 1,
        kind: order.kind,
        codeLanguage: order.codeLanguage,
        runnableLanguages,
        environment: order.environment,
        startLevel: start,
        total: order.count,
        previous: tasks.map((m) => m.prompt),
        setup: tasks.find((m) => m.kind === 'sql')?.setup,
        difficulty: order.difficulty,
        instruction: order.instruction,
        deep: order.deep,
        language: order.language,
      };
      let drafts: LessonExercise[];
      try {
        drafts = await ask(() => aiApi.generateExercises(request));
        failed = false;
      } catch (err) {
        // One bad answer must not lose the rest of the set: ask once more, then give up.
        if (failed) throw err;
        failed = true;
        onEvent({ type: 'error', text: extractApiError(err) });
        continue;
      }
      if (drafts.length === 0) break;
      for (const [k, draft] of drafts.entries()) {
        let task = draft;
        const n = start + k;
        let check = await verifyExercise(task, rowsWord);
        if (!check.ok) {
          onEvent({ type: 'fixing', n, error: (check.error ?? '').split('\n')[0] });
          try {
            const broken = task;
            const problem = check.error ?? '';
            task = await ask(() => aiApi.fixExercise(broken, problem, order.deep, order.language));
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
