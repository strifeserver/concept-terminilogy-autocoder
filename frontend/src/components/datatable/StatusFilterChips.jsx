import React from 'react';

/**
 * Status and Facet filter chips adapted from StrFigs StatusFilterChips.
 */
const StatusFilterChips = ({
  options = [],
  selected = '',
  onSelect = () => {},
  label = 'Filter By:',
  className = ''
}) => {
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      {label && (
        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider shrink-0 mr-1">
          {label}
        </span>
      )}
      {options.map((opt) => {
        const value = typeof opt === 'string' ? opt : opt.value;
        const display = typeof opt === 'string' ? opt : opt.label;
        const count = typeof opt === 'object' ? opt.count : undefined;
        const isSelected = selected === value;

        return (
          <button
            type="button"
            key={value}
            onClick={() => onSelect(value)}
            className={`h-7 px-3 rounded-full text-xs font-bold transition-all flex items-center space-x-1.5 ${
              isSelected
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200/60'
            }`}
          >
            <span>{display}</span>
            {count !== undefined && (
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                  isSelected ? 'bg-indigo-700/60 text-white' : 'bg-slate-200 text-slate-600'
                }`}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

export default StatusFilterChips;
