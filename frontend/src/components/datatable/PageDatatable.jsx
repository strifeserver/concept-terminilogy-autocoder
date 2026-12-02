import React, { useState, useMemo } from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown, SearchX } from 'lucide-react';

/**
 * Universal DataTable adapted from StrFigs Admin suite.
 * Features:
 * - Dynamic columns with custom renderers & sortability
 * - In-table column filter row (filterRender)
 * - Skeleton loading pulse state
 * - Customizable empty states
 * - Whole-row click handling with hover feedback
 * - Integrated pagination slot
 */
const PageDatatable = ({
  columns = [],
  data = [],
  pagination = null,
  isLoading = false,
  isEmpty = false,
  emptyState = null,
  rowKey = 'id',
  onRowClick = null,
  manualSorting = false,
  sortConfig: externalSortConfig = null,
  onSortChange = null
}) => {
  const [localSortConfig, setLocalSortConfig] = useState({ key: null, direction: 'asc' });
  const sortConfig = externalSortConfig || localSortConfig;

  const handleSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }

    if (onSortChange) {
      onSortChange({ key, direction });
    } else {
      setLocalSortConfig({ key, direction });
    }
  };

  const sortedData = useMemo(() => {
    if (manualSorting) return data;
    if (!sortConfig.key) return data;
    return [...data].sort((a, b) => {
      const aVal = a[sortConfig.key];
      const bVal = b[sortConfig.key];
      if (aVal === bVal) return 0;
      if (aVal == null) return 1;
      if (bVal == null) return -1;
      if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });
  }, [data, sortConfig, manualSorting]);

  const hasFilters = columns.some(col => col.filterRender);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
      <div className="w-full overflow-x-auto">
        <table className="w-full text-left border-collapse table-auto">
          <thead>
            {/* Main Header Row */}
            <tr className="bg-slate-50 border-b border-slate-200">
              {columns.map((col, idx) => (
                <th
                  key={col.key || idx}
                  className={`px-4 py-3.5 text-xs font-bold text-slate-700 uppercase tracking-wider ${col.className || ''}`}
                >
                  {col.sortable ? (
                    <div
                      className="flex items-center gap-1.5 cursor-pointer hover:text-indigo-600 whitespace-nowrap select-none group"
                      onClick={() => handleSort(col.key)}
                    >
                      <span>{col.header}</span>
                      <span className="text-slate-400 group-hover:text-indigo-600 transition-colors">
                        {sortConfig.key === col.key ? (
                          sortConfig.direction === 'asc' ? (
                            <ArrowUp className="w-3.5 h-3.5 text-indigo-600" />
                          ) : (
                            <ArrowDown className="w-3.5 h-3.5 text-indigo-600" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 opacity-40 group-hover:opacity-100" />
                        )}
                      </span>
                    </div>
                  ) : (
                    col.header
                  )}
                </th>
              ))}
            </tr>

            {/* In-Table Column Filter Row (Optional) */}
            {hasFilters && (
              <tr className="bg-slate-100/70 border-b border-slate-200">
                {columns.map((col, idx) => (
                  <th
                    key={`filter-${col.key || idx}`}
                    className={`px-4 py-2 font-normal ${col.className?.includes('sticky') ? col.className : ''}`}
                  >
                    {col.filterRender ? col.filterRender() : null}
                  </th>
                ))}
              </tr>
            )}
          </thead>

          <tbody className="divide-y divide-slate-100 text-xs">
            {isLoading ? (
              Array.from({ length: 6 }).map((_, idx) => (
                <tr key={idx} className="animate-pulse bg-white">
                  {columns.map((col, colIdx) => (
                    <td key={colIdx} className={`px-4 py-3.5 ${col.className || ''}`}>
                      <div className="w-full h-4 bg-slate-200 rounded"></div>
                    </td>
                  ))}
                </tr>
              ))
            ) : isEmpty || sortedData.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-6 py-14 text-center bg-white">
                  {emptyState || (
                    <div className="flex flex-col items-center justify-center max-w-sm mx-auto text-slate-400 space-y-2">
                      <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center text-slate-400">
                        <SearchX className="w-6 h-6" />
                      </div>
                      <h4 className="text-sm font-bold text-slate-700">No records found</h4>
                      <p className="text-xs text-slate-400">Try adjusting your search terms or filters.</p>
                    </div>
                  )}
                </td>
              </tr>
            ) : (
              sortedData.map((row, rowIndex) => {
                const key = typeof rowKey === 'function' ? rowKey(row) : row[rowKey] || rowIndex;
                return (
                  <tr
                    key={key}
                    className={`transition-colors group hover:bg-indigo-50/40 ${onRowClick ? 'cursor-pointer' : ''}`}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                  >
                    {columns.map((col, colIdx) => (
                      <td
                        key={colIdx}
                        className={`px-4 py-3.5 ${col.cellClassName || col.className || ''}`}
                      >
                        {col.render ? col.render(row, rowIndex) : row[col.key]}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {pagination && (
        <div className="p-4 border-t border-slate-200 bg-slate-50/50">
          {pagination}
        </div>
      )}
    </div>
  );
};

export default PageDatatable;
