import { useCallback, useState } from 'react';

export interface LogEntry {
  kind: 'cmd' | 'out' | 'ok' | 'err' | 'info';
  text: string;
}

export interface Terminal {
  /** Never used twice, so a run that ends late cannot write into another terminal. */
  id: number;
  /** The name the student sees: 1, 2, 3… A deleted number is free again. */
  number: number;
  log: LogEntry[];
}

interface State {
  list: Terminal[];
  activeId: number;
  nextId: number;
}

const START: State = { list: [{ id: 1, number: 1, log: [] }], activeId: 1, nextId: 2 };

function withNewTerminal({ list, nextId }: State): State {
  const taken = list.map((x) => x.number);
  let number = 1;
  while (taken.includes(number)) number += 1;
  return { list: [...list, { id: nextId, number, log: [] }], activeId: nextId, nextId: nextId + 1 };
}

function withoutTerminal(state: State, id: number): State {
  const place = state.list.findIndex((x) => x.id === id);
  if (place < 0) return state;
  const list = state.list.filter((x) => x.id !== id);
  // There is always one: after the last is deleted, an empty one waits for the next command.
  if (list.length === 0) return withNewTerminal({ ...state, list });
  const activeId = state.activeId === id ? list[Math.min(place, list.length - 1)].id : state.activeId;
  return { ...state, list, activeId };
}

/** The terminals of one task, as in VS Code: open more, switch between them, delete one. Each has its own lines. */
export function useTerminals() {
  const [state, setState] = useState<State>(START);

  const add = useCallback(() => setState(withNewTerminal), []);
  const remove = useCallback((id: number) => setState((s) => withoutTerminal(s, id)), []);
  const select = useCallback((id: number) => setState((s) => ({ ...s, activeId: id })), []);
  const change = useCallback(
    (id: number, edit: (log: LogEntry[]) => LogEntry[]) =>
      setState((s) => ({ ...s, list: s.list.map((x) => (x.id === id ? { ...x, log: edit(x.log) } : x)) })),
    [],
  );
  /** Adds lines to a terminal; nothing happens when it was deleted meanwhile. */
  const write = useCallback((id: number, ...entries: LogEntry[]) => change(id, (log) => [...log, ...entries]), [change]);
  const clear = useCallback((id: number) => change(id, () => []), [change]);

  const active = state.list.find((x) => x.id === state.activeId) ?? state.list[0];
  return { list: state.list, active, add, remove, select, write, clear };
}

export type Terminals = ReturnType<typeof useTerminals>;
