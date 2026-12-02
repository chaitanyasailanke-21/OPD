import React, { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { DEMO_DEPARTMENTS } from '../data/demoData';
import { DEMO_DOCTORS } from '../services/appointmentService';

export function DepartmentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const dept = DEMO_DEPARTMENTS.find(d => d.id === id);
  const deptDoctors = DEMO_DOCTORS.filter(
    d => d.department.toLowerCase().replace(/ /g, '-') === id,
  );

  useEffect(() => {
    document.title = `${dept?.name ?? 'Department'} — Arundhathi Hospital`;
  }, [dept]);

  if (!dept) {
    return (
      <main id="main-content" className="max-w-4xl mx-auto px-4 py-10">
        <h1 className="text-[28px] font-semibold text-[#12263F]">Department not found</h1>
        <Link to="/departments" className="text-[#0B5FA5] hover:underline mt-4 block">
          Back to departments
        </Link>
      </main>
    );
  }

  return (
    <main id="main-content" className="max-w-4xl mx-auto px-4 py-10 space-y-8">
      <div>
        <Link to="/departments" className="text-sm text-[#0B5FA5] hover:underline">
          ← All departments
        </Link>
        <h1 className="text-[28px] font-semibold text-[#12263F] mt-2">{dept.name}</h1>
        <p className="text-[#5B6B7F] mt-1">{dept.description}</p>
      </div>

      <div>
        <h2 className="text-[20px] font-semibold text-[#12263F] mb-3">Services</h2>
        <ul className="list-disc pl-5 space-y-1 text-[#12263F]">
          {dept.services.map(s => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </div>

      {deptDoctors.length > 0 && (
        <div>
          <h2 className="text-[20px] font-semibold text-[#12263F] mb-3">Doctors (DEMO)</h2>
          <ul className="divide-y divide-[#CBD5E1] border border-[#CBD5E1] rounded-lg bg-white">
            {deptDoctors.map(doc => (
              <li key={doc.id} className="p-4 flex items-center justify-between">
                <div>
                  <p className="font-medium text-[#12263F]">{doc.name}</p>
                  <p className="text-sm text-[#5B6B7F]">{doc.languages.join(', ')}</p>
                </div>
                <Link
                  to="/app/appointments"
                  className="min-h-[44px] px-4 inline-flex items-center bg-[#0B5FA5] text-white text-sm rounded-lg hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5]"
                >
                  Book appointment
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Link
        to="/app/appointments"
        className="inline-flex items-center min-h-[44px] px-6 bg-[#0B5FA5] text-white rounded-lg hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] font-medium"
      >
        Book an appointment in {dept.name}
      </Link>

      <p className="text-sm text-[#5B6B7F]">Decision support only. A clinician decides.</p>
    </main>
  );
}
