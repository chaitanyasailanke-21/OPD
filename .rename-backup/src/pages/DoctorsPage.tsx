import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { DEMO_DOCTORS } from '../services/appointmentService';

export function DoctorsPage() {
  useEffect(() => { document.title = 'Find a Doctor — Arundhathi Hospital'; }, []);
  const [search, setSearch] = useState('');
  const [dept, setDept] = useState('');
  const depts = [...new Set(DEMO_DOCTORS.map(d => d.department))];
  const filtered = DEMO_DOCTORS.filter(d => {
    const matchSearch =
      !search ||
      d.name.toLowerCase().includes(search.toLowerCase()) ||
      d.department.toLowerCase().includes(search.toLowerCase());
    const matchDept = !dept || d.department === dept;
    return matchSearch && matchDept;
  });

  return (
    <main id="main-content" className="max-w-4xl mx-auto px-4 py-10 space-y-6">
      <h1 className="text-[28px] font-semibold text-[#12263F]">Find a Doctor</h1>

      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <label htmlFor="doctor-search" className="sr-only">Search doctors</label>
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5B6B7F]" aria-hidden="true" />
          <input
            id="doctor-search"
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by name or department..."
            className="w-full min-h-[44px] pl-9 pr-4 border border-[#CBD5E1] rounded-lg text-[#12263F] placeholder:text-[#5B6B7F] focus:outline-none focus:ring-2 focus:ring-[#0B5FA5]"
          />
        </div>
        <label htmlFor="dept-filter" className="sr-only">Filter by department</label>
        <select
          id="dept-filter"
          value={dept}
          onChange={e => setDept(e.target.value)}
          className="min-h-[44px] px-3 border border-[#CBD5E1] rounded-lg text-[#12263F] focus:outline-none focus:ring-2 focus:ring-[#0B5FA5]"
        >
          <option value="">All departments</option>
          {depts.map(d => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <p className="text-[#5B6B7F] py-8 text-center">No doctors match your search.</p>
      ) : (
        <ul className="divide-y divide-[#CBD5E1] border border-[#CBD5E1] rounded-lg bg-white">
          {filtered.map(doc => (
            <li key={doc.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-[#12263F]">{doc.name}</p>
                <p className="text-sm text-[#5B6B7F]">
                  {doc.department} · {doc.languages.join(', ')}
                </p>
              </div>
              <Link
                to="/app/appointments"
                className="flex-shrink-0 min-h-[44px] px-4 inline-flex items-center bg-[#0B5FA5] text-white text-sm rounded-lg hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5]"
              >
                Book appointment
              </Link>
            </li>
          ))}
        </ul>
      )}

      <p className="text-sm text-[#5B6B7F]">Decision support only. A clinician decides.</p>
    </main>
  );
}
