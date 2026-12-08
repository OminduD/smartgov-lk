import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { lazy, Suspense } from 'react';
import { AppStateProvider } from '@/src/features/store/AppStateContext';
import { I18nProvider } from '@/src/lib/i18n';
import ApplicationWorkflowPage from '@/src/pages/ApplicationWorkflowPage';
import AssistantPage from '@/src/pages/AssistantPage';
import CompareServicesPage from '@/src/pages/CompareServicesPage';
import DocumentsPage from '@/src/pages/DocumentsPage';
import LandingPage from '@/src/pages/LandingPage';
import ReportPage from '@/src/pages/ReportPage';
import ServiceDetailPage from '@/src/pages/ServiceDetailPage';
import ServicesPage from '@/src/pages/ServicesPage';
import SettingsPage from '@/src/pages/SettingsPage';

import { Shell } from '@/src/components/layout/Shell';

const DashboardPage = lazy(() => import('@/src/pages/DashboardPage'));
const StyleguidePage = lazy(() => import('@/src/pages/StyleguidePage'));

export default function App() {
  return (
    <I18nProvider>
      <AppStateProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/dashboard" element={<Suspense fallback={<main role="status" className="p-6">Loading dashboard…</main>}><DashboardPage /></Suspense>} />
            <Route path="/assistant" element={<AssistantPage />} />
            <Route path="/services" element={<ServicesPage />} />
            <Route path="/services/:id" element={<ServiceDetailPage />} />
            <Route path="/compare" element={<CompareServicesPage />} />
            <Route path="/applications/:id" element={<ApplicationWorkflowPage />} />
            <Route path="/documents" element={<DocumentsPage />} />
            <Route path="/reports/:id" element={<ReportPage />} />
            <Route path="/login" element={<Navigate to="/dashboard" replace />} />
            <Route path="/register" element={<Navigate to="/dashboard" replace />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route element={<Shell />}>
              {import.meta.env.DEV && (
                <Route path="/styleguide" element={<Suspense fallback={null}><StyleguidePage /></Suspense>} />
              )}
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
        <Toaster richColors position="bottom-right" />
      </AppStateProvider>
    </I18nProvider>
  );
}
