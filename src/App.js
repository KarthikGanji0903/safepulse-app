import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext.js';
import { LanguageProvider } from './context/LanguageContext.js';
import { AuthProvider } from './context/AuthContext.js';
import { EmergencyProvider } from './context/EmergencyContext.js';
import { MonitoringProvider } from './context/MonitoringContext.js';
import { AppLayout } from './layouts/AppLayout.js';
import { ProtectedRoute } from './components/ProtectedRoute.js';

// All 16 Required Pages
import { LandingPage } from './pages/LandingPage.js';
import { RegisterPage } from './pages/RegisterPage.js';
import { LoginPage } from './pages/LoginPage.js';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage.js';
import { DashboardPage } from './pages/DashboardPage.js';
import { FallMonitorPage } from './pages/FallMonitorPage.js';
import { VoiceMonitorPage } from './pages/VoiceMonitorPage.js';
import { ContactsPage } from './pages/ContactsPage.js';
import { LostPhonePage } from './pages/LostPhonePage.js';
import { IncidentsPage } from './pages/IncidentsPage.js';
import { IncidentDetailPage } from './pages/IncidentDetailPage.js';
import { AnalyticsPage } from './pages/AnalyticsPage.js';
import { SettingsPage } from './pages/SettingsPage.js';
import { AboutPage } from './pages/AboutPage.js';
import { NotFoundPage } from './pages/NotFoundPage.js';

export function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <EmergencyProvider>
            <MonitoringProvider>
            <BrowserRouter>
              <Routes>
                <Route element={<AppLayout />}>
                  {/* Public routes - Root navigates directly to Login */}
                  <Route path="/" element={<Navigate to="/login" replace />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/about" element={<AboutPage />} />

                  {/* Protected authenticated routes */}
                  <Route
                    path="/dashboard"
                    element={
                      <ProtectedRoute>
                        <DashboardPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/monitor/fall"
                    element={<FallMonitorPage />}
                  />
                  <Route
                    path="/monitor/voice"
                    element={<VoiceMonitorPage />}
                  />
                  <Route
                    path="/contacts"
                    element={
                      <ProtectedRoute>
                        <ContactsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/location"
                    element={<Navigate to="/dashboard" replace />}
                  />
                  <Route
                    path="/lost-phone"
                    element={
                      <ProtectedRoute>
                        <LostPhonePage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/incidents"
                    element={
                      <ProtectedRoute>
                        <IncidentsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/incidents/:id"
                    element={
                      <ProtectedRoute>
                        <IncidentDetailPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/analytics"
                    element={
                      <ProtectedRoute>
                        <AnalyticsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/settings"
                    element={
                      <ProtectedRoute>
                        <SettingsPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Catch-all 404 Route */}
                  <Route path="*" element={<NotFoundPage />} />
                </Route>
              </Routes>
            </BrowserRouter>
          </MonitoringProvider>
        </EmergencyProvider>
      </AuthProvider>
    </LanguageProvider>
  </ThemeProvider>
);
}

export default App;
