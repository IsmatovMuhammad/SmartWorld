/** Same limit as the server (SaveCourseLessonRequest.Title). */
export const MAX_LESSON_TITLE = 120;

const isPdfFile = (file: File): boolean => file.type === 'application/pdf' || /\.pdf$/i.test(file.name);

/** "1.1 Тағйирёбандаҳо ва типҳо.pdf" -> "1.1 Тағйирёбандаҳо ва типҳо". */
export const titleFromFile = (name: string): string =>
  name.normalize('NFC').replace(/\.pdf$/i, '').replace(/[_\s]+/g, ' ').trim().slice(0, MAX_LESSON_TITLE).trim();

/** Adds new PDF files to the chosen ones: each name once, in the order of their numbers (1.2 before 1.10). */
export const addPdfFiles = (chosen: File[], added: File[]): File[] =>
  [...chosen, ...added.filter((f) => isPdfFile(f) && f.size > 0 && !chosen.some((c) => c.name === f.name))].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { numeric: true }),
  );

const fileOf = (entry: FileSystemFileEntry): Promise<File> => new Promise((resolve, reject) => entry.file(resolve, reject));

/** The files of a folder; the browser hands them over in portions, an empty portion is the end. */
async function filesInFolder(folder: FileSystemDirectoryEntry): Promise<File[]> {
  const reader = folder.createReader();
  const files: File[] = [];
  for (;;) {
    const portion = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
    if (portion.length === 0) return files;
    for (const entry of portion) if (entry.isFile) files.push(await fileOf(entry as FileSystemFileEntry));
  }
}

/** What was dropped on the page: files, and the files inside dropped folders. */
export async function droppedFiles(data: DataTransfer): Promise<File[]> {
  // The list is emptied when the event ends, so everything is taken from it before the first await.
  const entries = Array.from(data.items, (item) => item.webkitGetAsEntry());
  const files = Array.from(data.files);
  const folders = entries.filter((entry): entry is FileSystemDirectoryEntry => !!entry?.isDirectory);
  const names = new Set(folders.map((folder) => folder.name));
  const inside = await Promise.all(folders.map(filesInFolder));
  return [...files.filter((f) => !names.has(f.name)), ...inside.flat()];
}
