/**
 * ConditionSuggestions — V8 OPD condition suggestion typeahead.
 * Loads from public/conditions.json (DEMO REFERENCE — not diagnostic).
 * Advisory only. A clinician confirms any condition.
 */
import React, { useState, useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';

interface Condition {
  id: string;
  name: string;
  category: string;
  urgency: 'critical' | 'urgent' | 'moderate' | 'routine';
  icd10: string;
}

const URGENCY_COLOR: Record<string, string> = {
  critical: '#D32F2F',
  urgent:   '#F57C00',
  moderate: '#FBC02D',
  routine:  '#388E3C',
};

interface Props {
  onSelect?: (c: Condition) => void;
  placeholder?: string;
}

export const ConditionSuggestions: React.FC<Props> = ({ onSelect, placeholder = 'Search conditions…' }) => {
  const [conditions, setConditions] = useState<Condition[]>([]);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Condition | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch('/conditions.json').then(r => r.json()).then(setConditions).catch(() => {});
  }, []);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const filtered = query.length >= 2
    ? conditions.filter(c => c.name.toLowerCase().includes(query.toLowerCase()) || c.category.toLowerCase().includes(query.toLowerCase())).slice(0, 8)
    : [];

  function pick(c: Condition) {
    setSelected(c);
    setQuery(c.name);
    setOpen(false);
    onSelect?.(c);
  }

  function clear() {
    setSelected(null);
    setQuery('');
  }

  return (
    <div ref={ref} className="relative">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={e => { setQuery(e.target.value); setOpen(true); setSelected(null); }}
          onFocus={() => query.length >= 2 && setOpen(true)}
          placeholder={placeholder}
          aria-label="Search conditions"
          aria-autocomplete="list"
          aria-expanded={open && filtered.length > 0}
          className="w-full min-h-[44px] border border-slate-300 dark:border-slate-600 rounded-lg pl-9 pr-9 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B5FA5]"
        />
        {query && (
          <button onClick={clear} aria-label="Clear" className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] rounded">
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {open && filtered.length > 0 && (
        <ul role="listbox" aria-label="Condition suggestions" className="absolute z-50 w-full mt-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg max-h-56 overflow-y-auto">
          {filtered.map(c => (
            <li key={c.id} role="option" aria-selected={selected?.id === c.id}>
              <button
                type="button"
                onClick={() => pick(c)}
                className="w-full text-left px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center justify-between gap-2 focus-visible:outline-none focus-visible:bg-slate-50 dark:focus-visible:bg-slate-700"
              >
                <div>
                  <p className="text-sm text-slate-900 dark:text-slate-100">{c.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{c.category} · {c.icd10}</p>
                </div>
                <span className="text-xs font-semibold capitalize px-2 py-0.5 rounded-full text-white shrink-0" style={{ background: URGENCY_COLOR[c.urgency] ?? '#8A94A0' }}>
                  {c.urgency}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="text-xs text-slate-400 mt-1">DEMO REFERENCE only — not diagnostic. A clinician confirms all conditions.</p>
    </div>
  );
};