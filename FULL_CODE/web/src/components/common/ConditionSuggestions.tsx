/**
 * ConditionSuggestions — V8 OPD condition suggestion typeahead.
 * Loads the bundled reference catalog; suggestions are not diagnoses.
 * Advisory only. A clinician confirms any condition.
 */
import React, { useState, useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';
import catalog from '../../data/conditions_catalog.json';

export interface Condition {
  id: string;
  name: string;
  category: string;
  aliases: string[];
  typicalSymptoms: string[];
  redFlags: string[];
  minLevelHint: number;
}

interface Props {
  onSelect?: (c: Condition) => void;
  placeholder?: string;
}

export const ConditionSuggestions: React.FC<Props> = ({ onSelect, placeholder = 'Search conditions…' }) => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Condition | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = normalizedQuery.length >= 2
    ? (catalog as Condition[]).filter(c => c.name.toLowerCase().includes(normalizedQuery)
      || c.category.toLowerCase().includes(normalizedQuery)
      || c.aliases.some(alias => alias.toLowerCase().includes(normalizedQuery))
      || c.typicalSymptoms.some(symptom => symptom.toLowerCase().includes(normalizedQuery))
      || c.redFlags.some(flag => flag.toLowerCase().includes(normalizedQuery))).slice(0, 8)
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
          className="w-full min-h-[44px] border border-slate-300 dark:border-slate-600 rounded-lg pl-9 pr-9 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#14532D]"
        />
        {query && (
          <button onClick={clear} aria-label="Clear" className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] rounded">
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
                  <p className="text-xs text-slate-500 dark:text-slate-400">{c.category} · catalog hint Level {c.minLevelHint}</p>
                </div>
                <span className="text-xs font-medium px-2 py-0.5 rounded-full border border-slate-300 text-slate-700 dark:border-slate-600 dark:text-slate-200 shrink-0">
                  Reference
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Reference catalog only. Selecting a condition may raise urgency and never lowers it; a clinician decides.</p>
    </div>
  );
};
