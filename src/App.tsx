/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * App.tsx — root router.
 *
 * Route table:
 *   /                      LandingPage          (PublicLayout)
 *   /about                 AboutPage            (PublicLayout)
 *   /departments           DepartmentsPage      (PublicLayout)
 *   /departments/:id       DepartmentDetailPage (PublicLayout)
 *   /doctors               DoctorsPage          (PublicLayout)
 *   /contact               ContactPage          (PublicLayout)
 *   /faqs                  FAQsPage             (PublicLayout)
 *   /sitemap               SitemapPage          (PublicLayout)
 *   /cookies               CookiePolicyPage     (PublicLayout)
 *   /accessibility         AccessibilityPage    (PublicLayout)
 *   /grievance             GrievancePage        (PublicLayout)
 *   /patient-rights        PatientRightsPage    (PublicLayout)
 *   /emergency             EmergencyPage        (standalone — owns full-screen layout)
 *   /track/:code           TrackPage            (PublicLayout)
 *   /staff/login           StaffLoginPage       (standalone)
 *   /display               WaitingDisplayPage   (standalone, full-screen kiosk)
 *   /terms                 TermsPage            (PublicLayout)
 *   /privacy               PrivacyPage          (PublicLayout)
 *   /disclaimer            DisclaimerPage       (PublicLayout)
 *   /403                   ForbiddenPage        (standalone)
 *   /offline               OfflinePage          (standalone)
 *   /maintenance           MaintenancePage      (standalone)
 *   /app/appointments      AppointmentsPage     (ProtectedRoute)
 *   /app/careplan          CarePlanPage         (ProtectedRoute)
 *   /app/medsafety         MedSafetyPage        (ProtectedRoute)
 *   /app/medicines         MedicinesPage        (ProtectedRoute)
 *   /staff                 OverviewPage         (StaffLayout)
 *   /staff/patients        PatientsPage         (StaffLayout)
 *   /staff/triage          TriagePage           (StaffLayout)
 *   /staff/bed-board       BedBoardPage         (StaffLayout)
 *   /staff/bed-finder      BedFinderPage        (StaffLayout)
 *   /staff/partner-hospitals  PartnerHospitalsPage (StaffLayout)
 *   /staff/queues          QueuesPage           (StaffLayout)
 *   /staff/lab-workflow    LabWorkflowPage      (StaffLayout)
 *   /staff/transfers       TransfersPage        (StaffLayout)
 *   /staff/alerts          AlertsPage           (StaffLayout)
 *   /staff/analytics       AnalyticsPage        (StaffLayout)
 *   /staff/audit-log       AuditLogPage         (StaffLayout)
 *   /staff/settings        SettingsPage         (StaffLayout)
 *   *                      NotFoundPage
 */

import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { HospitalProvider } from './context/HospitalContext';
import { ThemeProvider } from './context/ThemeContext';
import { LanguageProvider } from './context/LanguageContext';
import { C5DataProvider } from './context/C5DataContext';
import { IntroGate } from './components/brand/Intro';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { ProtectedRoute } from './components/auth/ProtectedRoute';

// Layouts
import { PublicLayout }    from './layouts/PublicLayout';
import { StaffLayout }     from './layouts/StaffLayout';
import { PortalLayout }    from './layouts/PortalLayout';

// Public pages
import { LandingPage } from './pages/LandingPage';
import {
  TermsPage,
  PrivacyPage,
  DisclaimerPage,
  TrackPage,
} from './pages/StaticPages';
import { StaffLoginPage } from './pages/StaffLoginPage';
import { EmergencyPage } from './pages/EmergencyPage';
import { AboutPage } from './pages/AboutPage';
import { DepartmentsPage } from './pages/DepartmentsPage';
import { DepartmentDetailPage } from './pages/DepartmentDetailPage';
import { DoctorsPage } from './pages/DoctorsPage';
import { ContactPage } from './pages/ContactPage';
import { FAQsPage } from './pages/FAQsPage';
import { SitemapPage } from './pages/SitemapPage';

// Legal pages
import { CookiePolicyPage } from './pages/legal/CookiePolicyPage';
import { AccessibilityPage } from './pages/legal/AccessibilityPage';
import { GrievancePage } from './pages/legal/GrievancePage';
import { PatientRightsPage } from './pages/legal/PatientRightsPage';

// System pages
import { NotFoundPage } from './pages/system/NotFoundPage';
import { ForbiddenPage } from './pages/system/ForbiddenPage';
import { OfflinePage } from './pages/system/OfflinePage';
import { MaintenancePage } from './pages/system/MaintenancePage';

// App pages
import { AppointmentsPage } from './pages/AppointmentsPage';
import { CarePlanPage } from './modules/careplan/CarePlanPage';
import { MedSafetyPage } from './modules/medsafety/MedSafetyPage';
import { MedicinesPage } from './modules/adherence/MedicinesPage';

// Role portals (Patient, Caregiver, Health Worker)
import { PatientPortalPage }      from './pages/portals/PatientPortalPage';
import { CaregiverPortalPage }    from './pages/portals/CaregiverPortalPage';
import { HealthWorkerPortalPage } from './pages/portals/HealthWorkerPortalPage';

// Staff views
import { OverviewPage }         from './components/views/OverviewPage';
import { PatientsPage }         from './components/views/PatientsPage';
import { TriagePage }           from './components/views/TriagePage';
import { DoctorConsolePage }    from './components/views/DoctorConsolePage';
import { CareCoordinatorPage }  from './components/views/CareCoordinatorPage';
import { BedBoardPage }         from './components/views/BedBoardPage';
import { BedFinderPage }        from './components/views/BedFinderPage';
import { PartnerHospitalsPage } from './components/views/PartnerHospitalsPage';
import { QueuesPage }           from './components/views/QueuesPage';
import { LabWorkflowPage }      from './components/views/LabWorkflowPage';
import { TransfersPage }        from './components/views/TransfersPage';
import { AlertsPage }           from './components/views/AlertsPage';
import { AnalyticsPage }        from './components/views/AnalyticsPage';
import { AdminUsersPage }       from './components/views/AdminUsersPage';
import { ModelMonitorPage }     from './components/views/ModelMonitorPage';
import { AuditLogPage }         from './components/views/AuditLogPage';
import { SettingsPage }         from './components/views/SettingsPage';
import { RulesPage }            from './components/views/RulesPage';
import { WaitingDisplayPage }   from './components/views/WaitingDisplayPage';

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <C5DataProvider>
            <HospitalProvider>
              <LanguageProvider>
                <BrowserRouter>
                  <IntroGate>
                  <Routes>
                    {/* ── Public routes ──────────────────────────────── */}
                    <Route element={<PublicLayout />}>
                      <Route index                      element={<LandingPage />} />
                      <Route path="track/:code"         element={<TrackPage />} />
                      <Route path="terms"               element={<TermsPage />} />
                      <Route path="privacy"             element={<PrivacyPage />} />
                      <Route path="disclaimer"          element={<DisclaimerPage />} />
                      <Route path="about"               element={<AboutPage />} />
                      <Route path="departments"         element={<DepartmentsPage />} />
                      <Route path="departments/:id"     element={<DepartmentDetailPage />} />
                      <Route path="doctors"             element={<DoctorsPage />} />
                      <Route path="contact"             element={<ContactPage />} />
                      <Route path="faqs"                element={<FAQsPage />} />
                      <Route path="sitemap"             element={<SitemapPage />} />
                      <Route path="cookies"             element={<CookiePolicyPage />} />
                      <Route path="accessibility"       element={<AccessibilityPage />} />
                      <Route path="grievance"           element={<GrievancePage />} />
                      <Route path="patient-rights"      element={<PatientRightsPage />} />
                    </Route>

                    {/* ── Emergency — standalone (owns its own full-screen layout) ── */}
                    <Route path="emergency" element={<EmergencyPage />} />

                    {/* ── Standalone (no layout) ─────────────────────── */}
                    <Route path="staff/login" element={<StaffLoginPage />} />
                    <Route path="display"     element={<WaitingDisplayPage />} />
                    <Route path="403"         element={<ForbiddenPage />} />
                    <Route path="offline"     element={<OfflinePage />} />
                    <Route path="maintenance" element={<MaintenancePage />} />

                    {/* ── Scoped Role Portals (Patient, Caregiver, ASHA/ANM) ── */}
                    <Route
                      path="portal"
                      element={
                        <ProtectedRoute>
                          <PortalLayout />
                        </ProtectedRoute>
                      }
                    >
                      <Route path="patient"       element={<PatientPortalPage />} />
                      <Route path="caregiver"     element={<CaregiverPortalPage />} />
                      <Route path="health-worker" element={<HealthWorkerPortalPage />} />
                    </Route>

                    {/* ── Staff portal (ProtectedRoute + StaffLayout) ─── */}
                    <Route
                      path="staff"
                      element={
                        <ProtectedRoute>
                          <StaffLayout />
                        </ProtectedRoute>
                      }
                    >
                      <Route index                      element={<OverviewPage />} />
                      <Route path="patients"            element={<PatientsPage />} />
                      <Route path="triage"              element={<TriagePage />} />
                      <Route path="doctor"              element={<DoctorConsolePage />} />
                      <Route path="care-coordinator"    element={<CareCoordinatorPage />} />
                      <Route path="bed-board"           element={<BedBoardPage />} />
                      <Route path="bed-finder"          element={<BedFinderPage />} />
                      <Route path="partner-hospitals"   element={<PartnerHospitalsPage />} />
                      <Route path="queues"              element={<QueuesPage />} />
                      <Route path="lab-workflow"        element={<LabWorkflowPage />} />
                      <Route path="transfers"           element={<TransfersPage />} />
                      <Route path="alerts"              element={<AlertsPage />} />
                      <Route path="analytics"           element={<AnalyticsPage />} />
                      <Route path="admin-users"         element={<AdminUsersPage />} />
                      <Route path="model-monitor"       element={<ModelMonitorPage />} />
                      <Route path="audit-log"           element={<AuditLogPage />} />
                      <Route path="settings"            element={<SettingsPage />} />
                      <Route path="rules"               element={<RulesPage />} />
                    </Route>

                    {/* ── App routes (authenticated, no staff layout) ── */}
                    <Route path="app/appointments" element={<ProtectedRoute><AppointmentsPage /></ProtectedRoute>} />
                    <Route path="app/careplan"     element={<ProtectedRoute><CarePlanPage /></ProtectedRoute>} />
                    <Route path="app/medsafety"    element={<ProtectedRoute><MedSafetyPage /></ProtectedRoute>} />
                    <Route path="app/medicines"    element={<ProtectedRoute><MedicinesPage /></ProtectedRoute>} />

                    {/* ── Catch-all ──────────────────────────────────── */}
                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                </IntroGate>
              </BrowserRouter>
              </LanguageProvider>
            </HospitalProvider>
          </C5DataProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
