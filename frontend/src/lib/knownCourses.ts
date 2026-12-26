/**
 * Remembers that a student said "I know the first courses" for a course, so they are asked only once.
 * Kept in this browser, separately for each student.
 */
const storageKey = (userId: string, courseId: string) => `learnio_knows_first_${userId}_${courseId}`;

export function saysKnowsFirst(userId: string, courseId: string): boolean {
  try {
    return localStorage.getItem(storageKey(userId, courseId)) === '1';
  } catch {
    return false; // Storage is switched off in the browser: the student is asked again.
  }
}

export function rememberKnowsFirst(userId: string, courseId: string): void {
  try {
    localStorage.setItem(storageKey(userId, courseId), '1');
  } catch {
    // Storage is switched off in the browser: the course still opens, the question comes back next time.
  }
}
