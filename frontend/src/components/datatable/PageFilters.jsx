import React from 'react';

/**
 * Two-tier filter layout container adapted from StrFigs PageFilters.
 * Top row: Global search, quick metrics, or date pickers.
 * Bottom row: Facet chips, category toggles, or status selectors.
 */
const PageFilters = ({ primaryFilter = null, secondaryFilter = null, className = '' }) => {
  if (!primaryFilter && !secondaryFilter) return null;

  return (
    <div className={`flex flex-col gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm ${className}`}>
      {primaryFilter && (
        <div className="w-full flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          {primaryFilter}
        </div>
      )}

      {secondaryFilter && (
        <div className={`flex flex-wrap items-center gap-2 ${primaryFilter ? 'border-t border-slate-100 pt-3' : ''}`}>
          {secondaryFilter}
        </div>
      )}
    </div>
  );
};

export default PageFilters;
