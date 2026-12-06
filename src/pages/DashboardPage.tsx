import { Link } from 'react-router-dom';
import { ArrowRight, FileCheck2, FolderOpen, MessageSquare } from 'lucide-react';
import { WorkspaceShell } from '@/src/components/layout/AppShell';
import { ReadinessBarChart } from '@/src/components/readiness/ReadinessChart';
import { StatusIndicator } from '@/src/components/shared/StatusIndicator';
import { UnofficialNotice } from '@/src/components/shared/UnofficialNotice';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Progress } from '@/src/components/ui/primitives';
import { MOCK_SERVICES } from '@/src/data/mock/services';
import { useAppState } from '@/src/features/store/AppStateContext';
import { useI18n } from '@/src/lib/i18n';
import { maskIdNumber } from '@/src/lib/security/masking';
import { formatDateShort } from '@/src/lib/utils';

export default function DashboardPage() {
  const { t } = useI18n();
  const { user, sessions, documents, reports } = useAppState();

  const chartData = sessions.map((session) => {
    const report = reports.find((r) => r.id === session.latestReportId);
    const shortNameMap: Record<string, string> = {
      'passport-new': 'Passport',
      'passport-renewal': 'Passport Renewal',
      'nic-application': 'NIC',
      'birth-certificate': 'Birth Cert.',
      'marriage-certificate': 'Marriage Cert.',
      'driving-licence': 'Driving Licence',
      'police-clearance': 'Police Clearance',
      'grama-niladhari-residence': 'GN Residence',
    };
    return {
      name: shortNameMap[session.serviceId] || session.serviceName.slice(0, 14),
      score: report ? report.overallScore : Math.round((session.completedSteps.length / 7) * 100),
    };
  });

  const latestReport = reports[0];

  return (
    <WorkspaceShell
      title={t('dashboard.title')}
      breadcrumbs={[{ label: t('nav.home'), to: '/' }, { label: t('nav.dashboard') }]}
      actions={
        <Link to="/assistant">
          <Button size="sm">
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
            {t('dashboard.openAssistant')}
          </Button>
        </Link>
      }
    >
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
          <div className="space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Welcome back, {user.name} · {user.district || 'Sri Lanka'}
            </p>
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
              {t('dashboard.subtitle')}
            </h2>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Link to="/applications/app-passport-demo">
              <Button variant="default" size="sm">
                <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                {t('dashboard.continuePrep')}
              </Button>
            </Link>
            <Link to="/documents">
              <Button variant="outline" size="sm">
                <FolderOpen className="h-4 w-4" aria-hidden="true" />
                {t('nav.documents')}
              </Button>
            </Link>
          </div>
        </div>

        <UnofficialNotice />

        {/* Active Sessions & Readiness Overview */}
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>{t('dashboard.activeSessions')}</CardTitle>
              <CardDescription>
                Resume any preparation session where you left off.
              </CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-slate-200 dark:divide-slate-800">
              {sessions.length === 0 ? (
                <div className="py-6 text-center text-sm text-slate-500">
                  No active preparation sessions yet. Explore services to begin.
                </div>
              ) : (
                sessions.map((session) => {
                  const report = reports.find((r) => r.id === session.latestReportId);
                  const pct = report
                    ? report.overallScore
                    : Math.round((session.completedSteps.length / 7) * 100);
                  return (
                    <div key={session.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-medium text-slate-900 dark:text-slate-100">
                            {session.serviceName}
                          </p>
                          <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                            Step {session.currentStep} of 7 · Updated {formatDateShort(session.updatedAt)}
                          </p>
                        </div>
                        {report ? (
                          <StatusIndicator status={report.status} />
                        ) : (
                          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                            In progress
                          </span>
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-xs text-slate-600 tabular-nums dark:text-slate-400">
                          <span>{report ? 'Mandatory requirement readiness' : 'Workflow steps completed'}</span>
                          <span className="font-semibold text-slate-900 dark:text-white">{pct}%</span>
                        </div>
                        <Progress value={pct} label={`${session.serviceName} readiness`} />
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Link to={`/applications/${session.id}`}>
                          <Button size="sm" variant="outline">
                            {t('dashboard.continuePrep')}
                          </Button>
                        </Link>
                        {report && (
                          <Link to={`/reports/${report.id}`}>
                            <Button size="sm" variant="ghost">
                              {t('dashboard.viewReport')}
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>{t('dashboard.readinessSummary')}</CardTitle>
              <CardDescription>
                Percentage of mandatory requirements satisfied per active service.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ReadinessBarChart data={chartData} />
            </CardContent>
          </Card>
        </div>

        {/* Pending Actions & Masked Uploaded Document Summaries */}
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle>{t('dashboard.pendingActions')}</CardTitle>
              <CardDescription>
                Prioritized preparation tasks from your latest readiness check.
              </CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-slate-200 dark:divide-slate-800">
              {!latestReport || latestReport.actionPlan.length === 0 ? (
                <p className="text-sm text-slate-500">No pending actions at this time.</p>
              ) : (
                latestReport.actionPlan.map((action) => (
                  <div key={action.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {action.title}
                      </p>
                      <span className="text-xs font-medium capitalize text-slate-500 dark:text-slate-400">
                        {action.priority} priority
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {action.description}
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle>{t('dashboard.recentDocuments')}</CardTitle>
              <CardDescription>
                Sensitive NIC and registration numbers are masked on dashboard summaries.
              </CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-slate-200 dark:divide-slate-800">
              {documents.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No documents uploaded yet. Open Document Vault to add files.
                </p>
              ) : (
                documents.slice(0, 5).map((doc) => {
                  const idField = doc.analysis?.extractedFields.find(
                    (f) => f.key === 'identificationNumber' || f.key === 'documentNumber'
                  );
                  const maskedRef = idField ? maskIdNumber(idField.value) : null;

                  return (
                    <div key={doc.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                          {doc.documentType}
                        </p>
                        <p className="truncate text-xs text-slate-500 tabular-nums dark:text-slate-400">
                          {doc.fileName}
                          {maskedRef ? ` · ID ${maskedRef}` : ''}
                        </p>
                      </div>
                      <StatusIndicator status={doc.status} className="shrink-0" />
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>

        {/* Recommended Services */}
        <Card>
          <CardHeader>
            <CardTitle>{t('dashboard.recommendedServices')}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            {MOCK_SERVICES.slice(0, 3).map((srv) => (
              <Link
                key={srv.id}
                to={`/services/${srv.id}`}
                className="rounded-xl border border-slate-200 p-4 transition-colors hover:border-blue-700 dark:border-slate-800 dark:hover:border-blue-500"
              >
                <p className="text-xs text-slate-500 dark:text-slate-400">{srv.department}</p>
                <p className="mt-1 font-medium text-slate-900 dark:text-slate-100">{srv.name}</p>
                <p className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400">
                  {t('common.viewDetails')}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </p>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>
    </WorkspaceShell>
  );
}
