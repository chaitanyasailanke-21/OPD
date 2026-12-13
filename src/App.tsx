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

// Public pages
import { LandingPage } from './pages/LandingPage';
import {
  TermsPage,
  PrivacyPage,
  DisclaimerPage,
} from './pages/StaticPages';
import { StaffLoginPage } from './pages/StaffLoginPage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { FAQsPage } from './pages/FAQsPage';

// System pages
import { NotFoundPage } from './pages/system/NotFoundPage';
import { ForbiddenPage } from './pages/system/ForbiddenPage';
import { OfflinePage } from './pages/system/OfflinePage';

// Role portals (Patient, Caregiver, Health Worker)

// Staff views
import { OverviewPage }         from './components/views/OverviewPage';
import { PatientsPage }         from './components/views/PatientsPage';
import { TriagePage }           from './components/views/TriagePage';
import { BedBoardPage }         from './components/views/BedBoardPage';
import { QueuesPage }           from './components/views/QueuesPage';
import { AlertsPage }           from './components/views/AlertsPage';
import { AnalyticsPage }        from './components/views/AnalyticsPage';
import { AuditLogPage }         from './components/views/AuditLogPage';
import { SettingsPage }         from './components/views/SettingsPage';
import { RulesPage }            from './components/views/RulesPage';
import { WaitingDisplayPage }   from './components/views/WaitingDisplayPage';
import { AmbulancesPage }       from './pages/AmbulancesPage';
import { TriageAssistantPage }  from './components/views/TriageAssistantPage';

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
                      <Route path="terms"               element={<TermsPage />} />
                      <Route path="privacy"             element={<PrivacyPage />} />
                      <Route path="disclaimer"          element={<DisclaimerPage />} />
                      <Route path="about"               element={<AboutPage />} />
                      <Route path="contact"             element={<ContactPage />} />
                      <Route path="faqs"                element={<FAQsPage />} />
                    </Route>

                    {/* ── Standalone (no layout) ─────────────────────── */}
                    <Route path="staff/login" element={<StaffLoginPage />} />
                    <Route path="display"     element={<WaitingDisplayPage />} />
                    <Route path="403"         element={<ForbiddenPage />} />
                    <Route path="offline"     element={<OfflinePage />} />

                    {/* ── Staff portal (ProtectedRoute + StaffLayout) ─── */}
                    <Route
                      path="staff"
                      element={
                        <ProtectedRoute>
                          <StaffLayout />
                        </ProtectedRoute>
                      }
                    >
                      <Route path="ambulances"              element={<AmbulancesPage />} />
                      <Route path="patients"            element={<PatientsPage />} />
                      <Route path="triage"              element={<TriagePage />} />
                      <Route path="bed-board"           element={<BedBoardPage />} />
                      <Route path="queues"              element={<QueuesPage />} />
                      <Route path="alerts"              element={<AlertsPage />} />
                      <Route path="analytics"           element={<AnalyticsPage />} />
                      <Route path="audit-log"           element={<AuditLogPage />} />
                      <Route path="settings"            element={<SettingsPage />} />
                      <Route path="rules"               element={<RulesPage />} />
                    </Route>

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
