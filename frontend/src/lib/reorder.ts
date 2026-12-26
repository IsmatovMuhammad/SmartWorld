/** Takes one item out and puts it at another place. */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  const rest = list.filter((_, i) => i !== from);
  return [...rest.slice(0, to), list[from], ...rest.slice(to)];
}

/** The arranged items share out the places they had in the whole list; all others stay where they are. */
export function placeInOrder<T extends { id: string }>(all: T[], arranged: T[]): T[] {
  const ids = new Set(arranged.map((i) => i.id));
  let next = 0;
  return all.map((i) => (ids.has(i.id) ? arranged[next++] : i));
}
