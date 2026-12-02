import React from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';

const Pagination = ({ totalCount, limit, page, setPage, setLimit, itemName = 'items' }) => {
  if (totalCount === 0) return null;
  const totalPages = Math.ceil(totalCount / limit) || 1;
  const startRange = (page - 1) * limit + 1;
  const endRange = Math.min(page * limit, totalCount);

  return (
    <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-600">
      <p>
        Showing <span className="font-bold text-slate-900">{startRange} - {endRange}</span> of{' '}
        <span className="font-bold text-slate-900">{totalCount}</span> {itemName}
      </p>

      <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto justify-center">
        <button
          type="button"
          onClick={() => setPage(1)}
          disabled={page === 1}
          className="w-8 h-8 flex items-center justify-center border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors disabled:opacity-30 disabled:pointer-events-none text-slate-600"
          title="First Page"
        >
          <ChevronsLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setPage(p => Math.max(1, p - 1))}
          disabled={page === 1}
          className="w-8 h-8 flex items-center justify-center border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors disabled:opacity-30 disabled:pointer-events-none text-slate-600"
          title="Previous Page"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
          let pNum = page > 3 ? page - 2 + i : i + 1;
          if (pNum > totalPages) return null;
          return (
            <button
              type="button"
              key={pNum}
              onClick={() => setPage(pNum)}
              className={`w-8 h-8 flex items-center justify-center rounded-lg text-xs font-bold transition-colors ${
                page === pNum
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'border border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {pNum}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setPage(p => Math.min(totalPages, p + 1))}
          disabled={page === totalPages}
          className="w-8 h-8 flex items-center justify-center border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors disabled:opacity-30 disabled:pointer-events-none text-slate-600"
          title="Next Page"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setPage(totalPages)}
          disabled={page === totalPages}
          className="w-8 h-8 flex items-center justify-center border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors disabled:opacity-30 disabled:pointer-events-none text-slate-600"
          title="Last Page"
        >
          <ChevronsRight className="w-4 h-4" />
        </button>
      </div>

      <div className="flex items-center gap-2">
        <span className="text-slate-500 font-medium hidden sm:inline">Per Page:</span>
        <select
          value={limit}
          onChange={(e) => {
            if (setLimit) setLimit(Number(e.target.value));
            setPage(1);
          }}
          className="h-8 bg-white border border-slate-200 rounded-lg px-2 text-xs text-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-indigo-500"
        >
          <option value={10}>10</option>
          <option value={20}>20</option>
          <option value={30}>30</option>
          <option value={50}>50</option>
          <option value={100}>100</option>
        </select>
      </div>
    </div>
  );
};

export default Pagination;
