import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { DEMO_DEPARTMENTS } from '../data/demoData';

export function DepartmentsPage() {
  useEffect(() => { document.title = 'Departments — Government Hospital'; }, []);
  return (
    <main id="main-content" className="max-w-4xl mx-auto px-4 py-10">
      <h1 className="text-[28px] font-semibold text-[#12263F] mb-8">Departments</h1>
      <ul className="divide-y divide-[#CBD5E1] border border-[#CBD5E1] rounded-lg bg-white">
        {DEMO_DEPARTMENTS.map(dept => (
          <li key={dept.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-[18px] font-semibold text-[#12263F]">{dept.name}</h2>
              <p className="text-sm text-[#5B6B7F] mt-0.5">{dept.description}</p>
              <p className="text-xs text-[#5B6B7F] mt-1">{dept.doctorCount} doctors (DEMO)</p>
            </div>
            <Link
              to={`/departments/${dept.id}`}
              className="flex-shrink-0 min-h-[44px] px-4 inline-flex items-center border border-[#CBD5E1] rounded-lg text-[#0B5FA5] text-sm hover:bg-[#F7F9FC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5]"
            >
              View department
            </Link>
          </li>
        ))}
      </ul>
      <p className="text-sm text-[#5B6B7F] mt-6">Decision support only. A clinician decides.</p>
    </main>
  );
}
