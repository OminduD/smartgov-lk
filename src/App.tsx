import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { lazy, Suspense } from 'react';
import { AppStateProvider } from '@/src/features/store/AppStateContext';
import { I18nProvider } from '@/src/lib/i18n';
import ApplicationWorkflowPage from '@/src/pages/ApplicationWorkflowPage';
import AssistantPage from '@/src/pages/AssistantPage';
import CompareServicesPage from '@/src/pages/CompareServicesPage';
import DocumentsPage from '@/src/pages/DocumentsPage';
import HomePage from '@/src/pages/HomePage';
import BrowsePage from '@/src/pages/BrowsePage';
import ReportPage from '@/src/pages/ReportPage';
import ServiceDetailPage from '@/src/pages/ServiceDetailPage';
import SettingsPage from '@/src/pages/SettingsPage';

import { Shell } from '@/src/components/layout/Shell';
import { PacksProvider } from '@/src/features/packs/PacksContext';
import HelperPage from '@/src/pages/HelperPage';
import DocumentPage from '@/src/pages/DocumentPage';
import CheckPage from '@/src/pages/CheckPage';
import FixPage from '@/src/pages/FixPage';
import BuildHelperPage from '@/src/pages/BuildHelperPage';
import { ServiceGate } from '@/src/features/helper/ServiceGate';
import { restoreDiscoveredServices } from '@/src/lib/services/discovered';

restoreDiscoveredServices();

const DashboardPage = lazy(() => import('@/src/pages/DashboardPage'));
const StyleguidePage = lazy(() => import('@/src/pages/StyleguidePage'));

export default function App() {
  return (
    <I18nProvider>
      <AppStateProvider>
        <PacksProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/dashboard" element={<Suspense fallback={<main role="status" className="p-6">Loading dashboard…</main>}><DashboardPage /></Suspense>} />
            <Route path="/assistant" element={<AssistantPage />} />
            <Route path="/services/:id" element={<ServiceDetailPage />} />
            <Route path="/compare" element={<CompareServicesPage />} />
            <Route path="/applications/:id" element={<ApplicationWorkflowPage />} />
            <Route path="/documents" element={<DocumentsPage />} />
            <Route path="/reports/:id" element={<ReportPage />} />
            <Route path="/login" element={<Navigate to="/dashboard" replace />} />
            <Route path="/register" element={<Navigate to="/dashboard" replace />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route element={<Shell />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/services" element={<BrowsePage />} />
              <Route path="/browse" element={<Navigate to="/services" replace />} />
              <Route path="/helper/new" element={<BuildHelperPage />} />
              <Route element={<ServiceGate />}>
                <Route path="/helper/:serviceId" element={<HelperPage />} />
                <Route path="/helper/:serviceId/doc/:requirementId" element={<DocumentPage />} />
                <Route path="/helper/:serviceId/check" element={<CheckPage />} />
                <Route path="/helper/:serviceId/fix" element={<FixPage />} />
                <Route path="/helper/:serviceId/fix/:requirementId" element={<FixPage />} />
              </Route>
              {import.meta.env.DEV && (
                <Route path="/styleguide" element={<Suspense fallback={null}><StyleguidePage /></Suspense>} />
              )}
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
        <Toaster richColors position="bottom-right" />
        </PacksProvider>
      </AppStateProvider>
    </I18nProvider>
  );
}
