import { cn } from '../../lib/format';
import { glassSurface } from '../../lib/glass';
import type { Column } from './DataTable';

interface DataCardsProps<T> {
  rows: T[];
  columns: Column<T>[];
  keyExtractor: (row: T) => string;
  onRowClick?: (row: T) => void;
}

/**
 * The rows of a DataTable as cards, for phones and tablets: the first column is the title of the card,
 * every other column is a "name — value" line.
 */
export function DataCards<T>({ rows, columns, keyExtractor, onRowClick }: DataCardsProps<T>) {
  const [titleColumn, ...lineColumns] = columns;

  return (
    <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {rows.map((row) => (
        <li
          key={keyExtractor(row)}
          onClick={onRowClick ? () => onRowClick(row) : undefined}
          className={cn(
            'rounded-2xl p-4 text-sm text-slate-700 dark:text-slate-200',
            glassSurface,
            onRowClick && 'cursor-pointer active:bg-slate-50 dark:active:bg-[#1A2142]',
          )}
        >
          <div className="text-base font-semibold break-words text-slate-900 dark:text-white">{titleColumn.render(row)}</div>
          <dl className="mt-3 divide-y divide-slate-100 border-t border-slate-100 dark:divide-[#232D52] dark:border-[#232D52]">
            {lineColumns.map((col) => {
              const value = col.render(row);
              // Nothing to show, for example no "Pay" button on a paid invoice.
              if (value === null) return null;
              return (
                <div key={col.key} className="flex min-h-11 items-center justify-between gap-4 py-2 last:pb-0">
                  <dt className="shrink-0 text-xs font-medium text-slate-500 dark:text-slate-400">{col.header}</dt>
                  {/* Buttons get a bigger area here, for a finger instead of a mouse. */}
                  <dd className="min-w-0 text-right break-words [&_button]:min-h-10 [&_button]:min-w-10">{value}</dd>
                </div>
              );
            })}
          </dl>
        </li>
      ))}
    </ul>
  );
}
