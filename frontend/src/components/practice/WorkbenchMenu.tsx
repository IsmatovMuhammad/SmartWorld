import React from 'react';
import { createPortal } from 'react-dom';
import { useLanguage } from '../../context/LanguageContext';
import { mainFileName } from './CodeEditor';
import { MenuBar, type Menu } from './MenuBar';
import type { WorkbenchProps } from './PracticeParts';
import type { PracticeSession } from './usePracticeSession';

/** Which parts of the window are shown; the View menu switches them. */
export interface WorkbenchView {
  explorer: boolean;
  task: boolean;
  output: boolean;
}

export const FULL_VIEW: WorkbenchView = { explorer: true, task: true, output: true };

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * File, Edit, View … of the practice. The commands need the code and the run of the workbench, but the menu is drawn in the
 * header of the window: createPortal puts it into that place (menuSlot).
 */
export const WorkbenchMenu: React.FC<
  Pick<WorkbenchProps, 'task' | 'draft' | 'onDraft' | 'menuSlot' | 'onNext' | 'onPrevious' | 'onClose'> & {
    language: string;
    session: Pick<PracticeSession, 'loading' | 'running' | 'engineError' | 'errorLine'>;
    editor: React.RefObject<HTMLTextAreaElement | null>;
    onRun: () => void;
    onJump: (line: number) => void;
    onHint?: () => void;
    /** Clears the terminal, where there is one. */
    onClear?: () => void;
    onNewTerminal?: () => void;
    view?: WorkbenchView;
    onView?: (view: WorkbenchView) => void;
    /** The name of the panel under the editor, when it is not the program's output. */
    outputLabel?: string;
  }
> = ({ task, draft, onDraft, menuSlot, onNext, onPrevious, onClose, language, session, editor, onRun, onJump, onHint, onClear, onNewTerminal, view, onView, outputLabel }) => {
  const { t } = useLanguage();
  if (!menuSlot) return null;

  const inEditor = (action: (area: HTMLTextAreaElement) => void) => () => {
    const area = editor.current;
    if (!area) return;
    area.focus();
    action(area);
  };
  const selectLine = (area: HTMLTextAreaElement) => {
    const start = area.value.lastIndexOf('\n', area.selectionStart - 1) + 1;
    const end = area.value.indexOf('\n', area.selectionStart);
    area.setSelectionRange(start, end < 0 ? area.value.length : end);
  };
  const toggle = (part: keyof WorkbenchView, label: string) =>
    view && onView ? [{ label, checked: view[part], onSelect: () => onView({ ...view, [part]: !view[part] }) }] : [];
  const errorLine = session.errorLine;

  const menus: Menu[] = [
    {
      title: 'File',
      items: [
        { label: t('practice.menu.download'), disabled: !draft.trim(), onSelect: () => download(mainFileName(language), draft) },
        { label: t('practice.code.restoreStarter'), onSelect: () => onDraft(task.kind === 'code' ? task.setup : '') },
        { label: t('common.close'), keys: 'Esc', onSelect: onClose },
      ],
    },
    {
      title: 'Edit',
      items: [
        // execCommand is old, but it is the only way to reach the browser's own undo list of a text field.
        { label: t('practice.menu.undo'), keys: 'Ctrl+Z', onSelect: inEditor(() => document.execCommand('undo')) },
        { label: t('practice.menu.redo'), keys: 'Ctrl+Y', onSelect: inEditor(() => document.execCommand('redo')) },
        { label: t('practice.menu.copyAll'), disabled: !draft, onSelect: () => void navigator.clipboard?.writeText(draft).catch(() => {}) },
      ],
    },
    {
      title: 'Selection',
      items: [
        { label: t('practice.menu.selectAll'), keys: 'Ctrl+A', onSelect: inEditor((area) => area.select()) },
        { label: t('practice.menu.selectLine'), onSelect: inEditor(selectLine) },
      ],
    },
    {
      title: 'View',
      items: [...toggle('explorer', t('practice.ide.explorer')), ...toggle('task', t('practice.ide.task')), ...toggle('output', outputLabel ?? t('practice.code.output'))],
    },
    {
      title: 'Go',
      items: [
        { label: t('practice.next'), disabled: !onNext, onSelect: () => onNext?.() },
        { label: t('practice.menu.previous'), disabled: !onPrevious, onSelect: () => onPrevious?.() },
        { label: t('practice.menu.toError'), disabled: !errorLine, onSelect: () => errorLine && onJump(errorLine) },
      ],
    },
    {
      title: 'Run',
      items: [{ label: t('practice.sql.run'), keys: 'Ctrl+Enter', disabled: session.loading || session.running || !!session.engineError || !draft.trim(), onSelect: onRun }],
    },
    {
      title: 'Terminal',
      items: [...(onNewTerminal ? [{ label: t('practice.terminal.new'), onSelect: onNewTerminal }] : []), ...toggle('output', t('practice.ide.terminal')), ...(onClear ? [{ label: t('practice.menu.clear'), onSelect: onClear }] : [])],
    },
    { title: 'Help', items: onHint ? [{ label: t('practice.hint'), onSelect: onHint }] : [] },
  ];
  return createPortal(<MenuBar menus={menus.filter((m) => m.items.length > 0)} />, menuSlot);
};
