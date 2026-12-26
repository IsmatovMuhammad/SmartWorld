import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, SearchX } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { cn } from '../../lib/format';
import { glassSurface, useGlass } from '../../lib/glass';
import { DataCards } from './DataCards';
import { EmptyState, type EmptyStateProps } from './EmptyState';

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  data: T[];
  columns: Column<T>[];
  keyExtractor: (row: T) => string;
  searchPlaceholder?: string;
  searchFilter?: (row: T, query: string) => boolean;
  pageSize?: number;
  /** Shown when there is no data at all (page-specific text, icon and optional action). */
  empty: EmptyStateProps;
  toolbarExtra?: React.ReactNode;
  onRowClick?: (row: T) => void;
}

export function DataTable<T>({
  data,
  columns,
  keyExtractor,
  searchPlaceholder,
  searchFilter,
  pageSize = 8,
  empty,
  toolbarExtra,
  onRowClick,
}: DataTableProps<T>) {
  const { t } = useLanguage();
  const glass = useGlass();
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    if (!query.trim() || !searchFilter) return data;
    const q = query.trim().toLowerCase();
    return data.filter((row) => searchFilter(row, q));
  }, [data, query, searchFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  if (data.length === 0) return <EmptyState {...empty} />;

  const pagination = totalPages > 1 && (
    <div className="flex items-center justify-between border-slate-100 px-1 text-xs text-slate-500 lg:border-t lg:px-4 lg:py-3 dark:border-[#232D52] dark:text-slate-400">
      <span>
        {t('table.showing', {
          from: (safePage - 1) * pageSize + 1,
          to: Math.min(safePage * pageSize, filtered.length),
          total: filtered.length,
        })}
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          className="inline-flex h-10 w-10 lg:h-8 lg:w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 dark:border-[#2C3866] dark:bg-[#141C36] dark:text-slate-300 dark:hover:bg-[#1A2142] dark:hover:text-white"
          aria-label={t('table.prevPage')}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="px-2 font-medium text-slate-700 dark:text-slate-200">
          {safePage} / {totalPages}
        </span>
        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          className="inline-flex h-10 w-10 lg:h-8 lg:w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 dark:border-[#2C3866] dark:bg-[#141C36] dark:text-slate-300 dark:hover:bg-[#1A2142] dark:hover:text-white"
          aria-label={t('table.nextPage')}
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {(searchFilter || toolbarExtra) && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {searchFilter ? (
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder={searchPlaceholder ?? t('table.search')}
                aria-label={searchPlaceholder ?? t('table.search')}
                className="h-11 w-full lg:h-9 rounded-xl border border-slate-200 bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-[#2C3866] dark:bg-[#0F1530] dark:text-slate-100"
              />
            </div>
          ) : (
            <div />
          )}
          {toolbarExtra && <div className="flex flex-wrap items-center gap-2">{toolbarExtra}</div>}
        </div>
      )}

      {paginated.length === 0 ? (
        <EmptyState icon={<SearchX className="h-6 w-6" />} title={t('table.noResultsTitle')} description={t('table.noResultsDesc')} />
      ) : (
        <>
          {/* Phones and tablets: cards. From 1024px: the table. */}
          <div className="space-y-4 lg:hidden">
            <DataCards rows={paginated} columns={columns} keyExtractor={keyExtractor} onRowClick={onRowClick} />
            {pagination}
          </div>
          <div className={cn('hidden overflow-hidden rounded-2xl lg:block', glass ? glassSurface : 'border border-slate-200/80 bg-white dark:border-[#232D52] dark:bg-[#141C36]')}>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:border-[#232D52] dark:bg-[#1A2142]/60 dark:text-slate-400">
                    {columns.map((col) => (
                      <th key={col.key} className={cn('px-4 py-3 whitespace-nowrap', col.className)}>
                        {col.header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#232D52]">
                  {paginated.map((row) => (
                    <tr
                      key={keyExtractor(row)}
                      onClick={onRowClick ? () => onRowClick(row) : undefined}
                      className={cn(
                        'transition-colors hover:bg-slate-50/70 dark:hover:bg-[#1A2142]/40',
                        onRowClick && 'cursor-pointer',
                      )}
                    >
                      {columns.map((col) => (
                        <td key={col.key} className={cn('px-4 py-3.5 text-slate-700 dark:text-slate-200', col.className)}>
                          {col.render(row)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {pagination}
          </div>
        </>
      )}
    </div>
  );
}
