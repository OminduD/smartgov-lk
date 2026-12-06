import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AppStateProvider } from '@/src/features/store/AppStateContext';
import { I18nProvider } from '@/src/lib/i18n';
import ApplicationWorkflowPage from '@/src/pages/ApplicationWorkflowPage';
import AssistantPage from '@/src/pages/AssistantPage';
import { LoginPage, RegisterPage } from '@/src/pages/AuthPages';
import DashboardPage from '@/src/pages/DashboardPage';
import DocumentsPage from '@/src/pages/DocumentsPage';
import LandingPage from '@/src/pages/LandingPage';
import ReportPage from '@/src/pages/ReportPage';
import ServiceDetailPage from '@/src/pages/ServiceDetailPage';
import ServicesPage from '@/src/pages/ServicesPage';
import SettingsPage from '@/src/pages/SettingsPage';

export default function App() {
  return (
    <I18nProvider>
      <AppStateProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/assistant" element={<AssistantPage />} />
            <Route path="/services" element={<ServicesPage />} />
            <Route path="/services/:id" element={<ServiceDetailPage />} />
            <Route path="/applications/:id" element={<ApplicationWorkflowPage />} />
            <Route path="/documents" element={<DocumentsPage />} />
            <Route path="/reports/:id" element={<ReportPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
        <Toaster richColors position="bottom-right" />
      </AppStateProvider>
    </I18nProvider>
  );
}
