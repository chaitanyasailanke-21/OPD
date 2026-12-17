/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * App.tsx — root router.
 *
 * Public landing/about/faqs/contact/legal pages; staff login/display/403/offline;
 * authenticated staff routes under /staff; catch-all NotFoundPage.
 */

import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { HospitalProvider } from './context/HospitalContext';
import { ThemeProvider } from './context/ThemeContext';
import { LanguageProvider } from './context/LanguageContext';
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
import { PreArrivalPage, PreArrivalStatusPage } from './pages/PreArrivalPage';
import { DriverPage } from './pages/DriverPage';
import { AmbulancesPage } from './pages/AmbulancesPage';
import { PatientDetailPage } from './pages/PatientDetailPage';
import { BedSetupPage } from './components/views/BedSetupPage';

// System pages
import { NotFoundPage } from './pages/system/NotFoundPage';
import { ForbiddenPage } from './pages/system/ForbiddenPage';
import { OfflinePage } from './pages/system/OfflinePage';

// Staff views
import { PatientsPage }         from './components/views/PatientsPage';
import { TriagePage }           from './components/views/TriagePage';
import { RealtimeBedBoardPage } from './components/views/RealtimeBedBoardPage';
import { RealtimeQueuePage }    from './components/views/RealtimeQueuePage';
import { AlertsPage }           from './components/views/AlertsPage';
import { AnalyticsPage }        from './components/views/AnalyticsPage';
import { AuditLogPage }         from './components/views/AuditLogPage';
import { SettingsPage }         from './components/views/SettingsPage';
import { Section8RulesPage }    from './components/views/Section8RulesPage';
import { MetricsPage }          from './components/views/MetricsPage';
import { H1ReplayPanel }        from './components/views/H1ReplayPanel';
import { ArrivalLogsPage }      from './components/views/ArrivalLogsPage';
import { TransfersPage }        from './components/views/TransfersPage';
import { WaitingDisplayPage }   from './components/views/WaitingDisplayPage';

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <HospitalProvider>
            <LanguageProvider>
                <BrowserRouter>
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
                      <Route path="arriving"             element={<PreArrivalPage />} />
                      <Route path="arriving/status/:code" element={<PreArrivalStatusPage />} />
                    </Route>

                    {/* ── Standalone (no layout) ─────────────────────── */}
                    <Route path="staff/login" element={<StaffLoginPage />} />
                    <Route path="display"     element={<WaitingDisplayPage />} />
                    <Route path="403"         element={<ForbiddenPage />} />
                    <Route path="offline"     element={<OfflinePage />} />
                    <Route path="driver/:token" element={<DriverPage />} />

                    {/* ── Staff portal (ProtectedRoute + StaffLayout) ─── */}
                    <Route
                      path="staff"
                      element={
                        <ProtectedRoute>
                          <StaffLayout />
                        </ProtectedRoute>
                      }
                    >
                      <Route index element={<Navigate to="triage" replace />} />
                      <Route path="patients"            element={<PatientsPage />} />
                      <Route path="logs"                element={<ArrivalLogsPage />} />
                      <Route path="transfers"           element={<TransfersPage />} />
                      <Route path="patients/:id"         element={<PatientDetailPage />} />
                      <Route path="triage"              element={<TriagePage />} />
                      <Route path="replay"              element={<H1ReplayPanel />} />
                      <Route path="bed-board"           element={<RealtimeBedBoardPage />} />
                      <Route path="queues"              element={<RealtimeQueuePage />} />
                      <Route path="alerts"              element={<AlertsPage />} />
                      <Route path="ambulances"          element={<AmbulancesPage />} />
                      <Route path="analytics"           element={<AnalyticsPage />} />
                      <Route path="audit-log"           element={<AuditLogPage />} />
                      <Route path="settings"            element={<SettingsPage />} />
                      <Route path="bed-setup"           element={<BedSetupPage />} />
                      <Route path="rules"               element={<Section8RulesPage />} />
                      <Route path="metrics"             element={<MetricsPage />} />
                    </Route>

                    {/* ── Catch-all ──────────────────────────────────── */}
                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
              </BrowserRouter>
            </LanguageProvider>
          </HospitalProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
