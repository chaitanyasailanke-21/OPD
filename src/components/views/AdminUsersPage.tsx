import React, { useState } from 'react';
import { CheckCircle2, ShieldCheck, Stethoscope, Users } from 'lucide-react';
import { STAFF_ROLES } from '../../config/roles';
import { useC5Data } from '../../context/C5DataContext';
import type { C5DoctorDoc } from '../../services/c5DomainLogic';
import type { UserRole } from '../../types';
import { EmptyState } from '../ui/EmptyState';
import { PageErrorAlert } from '../common/PageErrorAlert';

export const AdminUsersPage: React.FC = () => {
  const { c5Users, c5Doctors, adminUpdateUser, adminSaveDoctorPlaceholder } = useC5Data();

  const [editingUid, setEditingUid] = useState<string>(c5Users[0]?.uid || '');
  const selectedUser = c5Users.find(u => u.uid === editingUid) || c5Users[0];

  const [role, setRole] = useState<UserRole>(selectedUser?.role || 'Patient');
  const [linkedIdsText, setLinkedIdsText] = useState(
    selectedUser?.linkedPatientIds.join(', ') || '',
  );
  const [active, setActive] = useState<boolean>(selectedUser?.active ?? true);
  const [userMsg, setUserMsg] = useState<string | null>(null);

  // Doctor placeholder editor
  const [docId, setDocId] = useState<string>(c5Doctors[0]?.doctorId || '');
  const selectedDoc = c5Doctors.find(d => d.doctorId === docId) || c5Doctors[0];
  const [docName, setDocName] = useState(selectedDoc?.name || '');
  const [docDept, setDocDept] = useState(selectedDoc?.department || '');
  const [docScheduleText, setDocScheduleText] = useState(
    selectedDoc?.schedule.join(', ') || '0900, 0930, 1000',
  );
  const [docIsPlaceholder, setDocIsPlaceholder] = useState<boolean>(
    selectedDoc?.isPlaceholder ?? true,
  );
  const [docMsg, setDocMsg] = useState<string | null>(null);
  const [docError, setDocError] = useState<string | null>(null);

  const handleSelectUser = (uid: string) => {
    setEditingUid(uid);
    const u = c5Users.find(item => item.uid === uid);
    if (u) {
      setRole(u.role);
      setLinkedIdsText(u.linkedPatientIds.join(', '));
      setActive(u.active);
    }
    setUserMsg(null);
  };

  const handleSaveUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    const linkedPatientIds = linkedIdsText
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
    adminUpdateUser({
      uid: selectedUser.uid,
      role,
      linkedPatientIds,
      active,
    });
    setUserMsg(`Updated ${selectedUser.name}: role=${role}, active=${active}.`);
  };

  const handleSelectDoctor = (id: string) => {
    setDocId(id);
    const d = c5Doctors.find(item => item.doctorId === id);
    if (d) {
      setDocName(d.name);
      setDocDept(d.department);
      setDocScheduleText(d.schedule.join(', '));
      setDocIsPlaceholder(d.isPlaceholder);
    }
    setDocMsg(null);
    setDocError(null);
  };

  const handleSaveDoctor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoc) return;
    if (!docName.trim()) {
      setDocError('Doctor name cannot be empty. Enter the clinician full name before saving.');
      setDocMsg(null);
      return;
    }
    setDocError(null);
    const updated: C5DoctorDoc = {
      ...selectedDoc,
      name: docName.trim(),
      department: docDept.trim() || selectedDoc.department,
      schedule: docScheduleText
        .split(',')
        .map(s => s.trim())
        .filter(Boolean),
      isPlaceholder: docIsPlaceholder,
    };
    adminSaveDoctorPlaceholder(updated);
    setDocMsg(`Saved doctor record "${updated.name}".`);
  };

  return (
    <div className="space-y-6">
      <div className="bg-surface border border-border rounded-xl p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" aria-hidden="true" />
            <h1 className="text-base font-bold text-text">
              Admin — User Role Governance &amp; Doctor Roster
            </h1>
          </div>
          <p className="text-xs text-text-muted mt-0.5">
            Role is set strictly by an admin, never by the user. Replace placeholder doctor profiles before production launch.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-surface-muted border border-border text-xs font-semibold text-text min-h-[44px]">
          <ShieldCheck className="w-4 h-4 text-primary" />
          RBAC + Audit Enforced
        </span>
      </div>

      {/* User Role Manager */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 bg-surface border border-border rounded-xl p-4 shadow-xs space-y-3">
          <h2 className="text-sm font-bold text-text border-b border-border pb-2.5">
            Registered Users ({c5Users.length})
          </h2>
          {c5Users.length === 0 ? (
            <EmptyState
              icon={<Users className="w-7 h-7" />}
              title="No registered user profiles"
              description="User accounts and linked caregiver records will appear here once provisioned."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-text-muted">
                    <th className="py-2 pr-3">Name</th>
                    <th className="py-2 pr-3">Role</th>
                    <th className="py-2 pr-3">Linked Patients</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {c5Users.map(u => (
                    <tr
                      key={u.uid}
                      onClick={() => handleSelectUser(u.uid)}
                      className={`cursor-pointer transition-colors ${
                        u.uid === selectedUser?.uid
                          ? 'bg-primary/10'
                          : 'hover:bg-surface-muted'
                      }`}
                    >
                      <td className="py-2.5 pr-3">
                        <button
                          type="button"
                          onClick={() => handleSelectUser(u.uid)}
                          className="min-h-[44px] text-left cursor-pointer"
                        >
                          <div className="font-bold text-text">{u.name}</div>
                          <div className="text-xs font-mono text-text-muted">{u.email}</div>
                        </button>
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-primary">{u.role}</td>
                      <td className="py-2.5 pr-3 font-mono text-xs text-text-muted">
                        {u.linkedPatientIds.length > 0 ? u.linkedPatientIds.join(', ') : '—'}
                      </td>
                      <td className="py-2.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                            u.active
                              ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200'
                              : 'bg-surface-muted text-text-muted border border-border'
                          }`}
                        >
                          {u.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-surface border border-border rounded-xl p-4 shadow-xs space-y-3 text-xs">
          <h2 className="text-sm font-bold text-text border-b border-border pb-2.5">
            Edit User Permissions
          </h2>

          {!selectedUser ? (
            <EmptyState
              icon={<ShieldCheck className="w-7 h-7" />}
              title="Select a user to edit"
              description="Choose any user from the directory to configure role and patient links."
            />
          ) : (
            <form onSubmit={handleSaveUser} className="space-y-3">
              <div>
                <div className="font-bold text-text">{selectedUser.name}</div>
                <div className="text-text-muted font-mono">{selectedUser.uid}</div>
              </div>

              <div>
                <label htmlFor="admin-user-role" className="block font-semibold text-text mb-1">
                  Assigned Role
                </label>
                <select
                  id="admin-user-role"
                  value={role}
                  onChange={e => setRole(e.target.value as UserRole)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-background border border-border text-text"
                >
                  {STAFF_ROLES.map((r: import("../../types").UserRole) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="admin-linked-ids" className="block font-semibold text-text mb-1">
                  Linked Patient IDs (comma-separated, for Patient/Caregiver)
                </label>
                <input
                  id="admin-linked-ids"
                  type="text"
                  value={linkedIdsText}
                  onChange={e => setLinkedIdsText(e.target.value)}
                  placeholder="usr-demo-patient"
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-background border border-border text-text font-mono"
                />
              </div>

              <label className="flex items-center gap-2.5 min-h-[44px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={e => setActive(e.target.checked)}
                  className="w-4 h-4 accent-primary"
                />
                <span className="font-semibold text-text">Account Active</span>
              </label>

              {userMsg && (
                <p role="status" className="text-emerald-700 dark:text-emerald-300 font-medium flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  {userMsg}
                </p>
              )}

              <button
                type="submit"
                className="min-h-[44px] px-4 py-2 rounded-xl bg-primary text-primary-contrast font-semibold hover:bg-primary-hover transition-colors cursor-pointer"
              >
                Save Role &amp; Links
              </button>
            </form>
          )}
        </section>
      </div>

      {/* Doctor Placeholder Roster */}
      <section className="bg-surface border border-border rounded-xl p-4 shadow-xs space-y-4 text-xs">
        <div className="flex items-center gap-2 border-b border-border pb-2.5">
          <Stethoscope className="w-4 h-4 text-primary" />
          <h2 className="text-sm font-bold text-text">
            Doctors Collection (Seeded Placeholders for Hospital Replacement)
          </h2>
        </div>

        {c5Doctors.length === 0 ? (
          <EmptyState
            icon={<Stethoscope className="w-7 h-7" />}
            title="No doctor profiles loaded"
            description="Clinician schedule profiles will appear here when initialized."
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-2">
              {c5Doctors.map(d => (
                <button
                  key={d.doctorId}
                  type="button"
                  onClick={() => handleSelectDoctor(d.doctorId)}
                  className={`w-full min-h-[44px] text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                    d.doctorId === selectedDoc?.doctorId
                      ? 'bg-primary/10 border-primary'
                      : 'bg-surface-muted border-border hover:bg-background'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-text">{d.name}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                        d.isPlaceholder
                          ? 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200'
                          : 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200'
                      }`}
                    >
                      {d.isPlaceholder ? 'Placeholder' : 'Verified Roster'}
                    </span>
                  </div>
                  <div className="text-text-muted mt-0.5">
                    {d.department} · Coordinates ({d.lat}, {d.lng}) · Slots: {d.schedule.join(', ')}
                  </div>
                </button>
              ))}
            </div>

            <form onSubmit={handleSaveDoctor} className="p-4 rounded-xl bg-surface-muted border border-border space-y-3">
              <h3 className="font-bold text-text">Update / Replace Doctor Profile</h3>
              {docError && (
                <PageErrorAlert
                  message={docError}
                  onDismiss={() => setDocError(null)}
                />
              )}
              <div>
                <label htmlFor="admin-doc-name" className="block font-semibold text-text mb-1">
                  Doctor Name
                </label>
                <input
                  id="admin-doc-name"
                  type="text"
                  value={docName}
                  onChange={e => setDocName(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-surface border border-border text-text"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="admin-doc-dept" className="block font-semibold text-text mb-1">
                    Department
                  </label>
                  <input
                    id="admin-doc-dept"
                    type="text"
                    value={docDept}
                    onChange={e => setDocDept(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-surface border border-border text-text"
                  />
                </div>
                <div>
                  <label htmlFor="admin-doc-slots" className="block font-semibold text-text mb-1">
                    Schedule Slots (HHMM)
                  </label>
                  <input
                    id="admin-doc-slots"
                    type="text"
                    value={docScheduleText}
                    onChange={e => setDocScheduleText(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-surface border border-border text-text font-mono"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2.5 min-h-[44px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={docIsPlaceholder}
                  onChange={e => setDocIsPlaceholder(e.target.checked)}
                  className="w-4 h-4 accent-primary"
                />
                <span className="font-semibold text-text">Keep flagged as hospital placeholder</span>
              </label>
              {docMsg && (
                <p role="status" className="text-emerald-700 dark:text-emerald-300 font-medium">
                  {docMsg}
                </p>
              )}
              <button
                type="submit"
                className="min-h-[44px] px-4 py-2 rounded-xl bg-primary text-primary-contrast font-semibold hover:bg-primary-hover transition-colors cursor-pointer"
              >
                Save Doctor Profile
              </button>
            </form>
          </div>
        )}
      </section>
    </div>
  );
};

