import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bell, CalendarPlus, CheckCircle2, FileCheck2, FolderOpen, MessageSquare, Trash2, X } from 'lucide-react';
import { WorkspaceShell } from '@/src/components/layout/AppShell';
import { ReadinessBarChart } from '@/src/components/readiness/ReadinessChart';
import { StatusIndicator } from '@/src/components/shared/StatusIndicator';
import { UnofficialNotice } from '@/src/components/shared/UnofficialNotice';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Input, Progress } from '@/src/components/ui/primitives';
import { supportedServices } from '@/src/data/services/registry';
import { useAppState } from '@/src/features/store/AppStateContext';
import { computeDashboardSummary } from '@/src/lib/dashboard/summary';
import { useI18n } from '@/src/lib/i18n';
import { buildSmartReminders } from '@/src/lib/notifications/reminders';
import { maskIdNumber } from '@/src/lib/security/masking';
import { formatDateShort } from '@/src/lib/utils';

const TRACK_LABELS: Record<string, string> = {
  not_started: 'Not started',
  in_progress: 'In progress',
  documents_required: 'Documents required',
  issues_detected: 'Issues detected',
  ready_for_review: 'Ready for review',
  preparation_completed: 'Preparation completed',
};

export default function DashboardPage() {
  const { t, language } = useI18n();
  const {
    user,
    sessions,
    documents,
    reports,
    savedServiceIds,
    deadlines,
    dismissedReminderIds,
    reminderPreferences,
    addDeadline,
    toggleDeadlineComplete,
    removeDeadline,
    dismissReminder,
  } = useAppState();
  const [deadlineTitle, setDeadlineTitle] = useState('');
  const [deadlineDate, setDeadlineDate] = useState('');

  const summary = computeDashboardSummary({
    sessions,
    services: supportedServices,
    documents,
    reports,
  });

  const reminders = buildSmartReminders({
    sessions,
    documents,
    reports,
    deadlines,
    dismissedIds: dismissedReminderIds,
    preferences: reminderPreferences,
  });

  const savedServices = supportedServices.filter((s) => savedServiceIds.includes(s.id));

  const chartData = summary.trackedSessions.map((item) => ({
    name: item.serviceName.slice(0, 16),
    score: item.progressPercent,
  }));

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
        <div className="flex flex-col justify-between gap-4 rounded-xl bg-brand-50/75 p-6 sm:flex-row sm:items-center dark:bg-brand-950/35">
          <div className="space-y-1">
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Welcome back, {user.name} · {user.district || 'Sri Lanka'}
            </p>
            <h2 className="font-display text-xl font-semibold text-neutral-900 dark:text-white">
              {t('dashboard.subtitle')}
            </h2>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Link to="/services/passport-new">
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

        {/* Real-state Summary Metrics */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="p-4">
            <p className="text-xs text-neutral-500 dark:text-neutral-400">Active Preparations</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-neutral-900 dark:text-white">
              {summary.activeSessionCount}
            </p>
            <p className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
              {summary.completedSessionCount} completed
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-neutral-500 dark:text-neutral-400">Average Readiness</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-neutral-900 dark:text-white">
              {summary.averageReadinessScore}%
            </p>
            <p className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
              Across tracked sessions
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-neutral-500 dark:text-neutral-400">Missing Mandatory Items</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-amber-700 dark:text-amber-400">
              {summary.totalMissingMandatory}
            </p>
            <p className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
              {summary.totalIssuesDetected} issue(s) flagged
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-neutral-500 dark:text-neutral-400">Saved Guides &amp; Docs</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-neutral-900 dark:text-white">
              {savedServices.length} / {summary.analyzedDocumentCount}
            </p>
            <p className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
              Saved services / analyzed files
            </p>
          </Card>
        </div>

        {/* Smart In-App Reminders */}
        {reminders.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-brand-700 dark:text-brand-400" aria-hidden="true" />
                <CardTitle className="text-base">In-App Preparation Reminders ({reminders.length})</CardTitle>
              </div>
              <CardDescription>
                Generated from your current preparation state and personal deadlines (in-app only).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {reminders.map((rem) => (
                <div
                  key={rem.id}
                  className="flex items-start justify-between gap-3 rounded-lg bg-white/85 p-3 text-xs dark:bg-neutral-800/80"
                >
                  <div className="space-y-0.5">
                    <Link to={rem.route} className="font-semibold text-neutral-900 hover:underline dark:text-white">
                      {rem.title}
                    </Link>
                    <p className="text-neutral-600 dark:text-neutral-400">{rem.description}</p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Dismiss ${rem.title}`}
                    onClick={() => dismissReminder(rem.id)}
                    className="rounded p-1 text-neutral-400 hover:bg-neutral-200 hover:text-neutral-700 dark:hover:bg-neutral-800 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Active Sessions & Readiness Overview */}
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>{t('dashboard.activeSessions')}</CardTitle>
              <CardDescription>
                Resume any preparation session where you left off.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {sessions.length === 0 ? (
                <div className="py-6 text-center text-sm text-neutral-500">
                  No active preparation sessions yet. Explore services to begin.
                </div>
              ) : (
                sessions.map((session) => {
                  const report = reports.find((r) => r.id === session.latestReportId);
                  const tracked = summary.trackedSessions.find((item) => item.sessionId === session.id);
                  const pct = tracked?.progressPercent ?? 0;
                  return (
                    <div key={session.id} className="space-y-3 rounded-lg bg-white/80 p-3.5 dark:bg-neutral-800/75">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-medium text-neutral-900 dark:text-neutral-100">
                            {session.serviceName}
                          </p>
                          <p className="text-xs text-neutral-500 tabular-nums dark:text-neutral-400">
                            Step {session.currentStep} of 7 · Updated {formatDateShort(session.updatedAt)}
                          </p>
                        </div>
                        {report ? (
                          <StatusIndicator status={report.status} />
                        ) : (
                          <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-medium text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                            {TRACK_LABELS[tracked?.status ?? 'in_progress']} (Local)
                          </span>
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-xs text-neutral-600 tabular-nums dark:text-neutral-400">
                          <span>{report ? 'Mandatory requirement readiness' : 'Workflow steps completed'}</span>
                          <span className="font-semibold text-neutral-900 dark:text-white">{pct}%</span>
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
            <CardContent className="space-y-2.5">
              {!latestReport || latestReport.actionPlan.length === 0 ? (
                <p className="text-sm text-neutral-500">No pending actions at this time.</p>
              ) : (
                latestReport.actionPlan.map((action) => (
                  <div key={action.id} className="rounded-lg bg-white/80 p-3 dark:bg-neutral-800/75">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                        {action.title}
                      </p>
                      <span className="text-xs font-medium capitalize text-neutral-500 dark:text-neutral-400">
                        {action.priority} priority
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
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
            <CardContent className="space-y-2.5">
              {documents.length === 0 ? (
                <p className="text-sm text-neutral-500">
                  No documents uploaded yet. Open Document Vault to add files.
                </p>
              ) : (
                documents.slice(0, 5).map((doc) => {
                  const idField = doc.analysis?.extractedFields.find(
                    (f) => f.key === 'identificationNumber' || f.key === 'documentNumber'
                  );
                  const maskedRef = idField ? maskIdNumber(idField.value) : null;

                  return (
                    <div key={doc.id} className="flex items-center justify-between gap-4 rounded-lg bg-white/80 p-3 dark:bg-neutral-800/75">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-neutral-900 dark:text-neutral-100">
                          {doc.documentType}
                        </p>
                        <p className="truncate text-xs text-neutral-500 tabular-nums dark:text-neutral-400">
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

        {/* Personal Deadlines & Saved Services */}
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle className="text-base">Personal Preparation Deadlines</CardTitle>
              <CardDescription>
                Set target dates for your office visit or document collection.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!deadlineTitle.trim() || !deadlineDate) return;
                  addDeadline({ title: deadlineTitle, dueDate: deadlineDate });
                  setDeadlineTitle('');
                  setDeadlineDate('');
                }}
                className="flex flex-wrap gap-2"
              >
                <Input
                  aria-label="Deadline title"
                  value={deadlineTitle}
                  onChange={(e) => setDeadlineTitle(e.target.value)}
                  placeholder="e.g. Collect Birth Certificate"
                  className="min-w-[160px] flex-1"
                />
                <Input
                  aria-label="Target date"
                  type="date"
                  value={deadlineDate}
                  onChange={(e) => setDeadlineDate(e.target.value)}
                  className="w-40"
                />
                <Button type="submit" size="sm" disabled={!deadlineTitle.trim() || !deadlineDate}>
                  <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                  Add
                </Button>
              </form>

              {deadlines.length === 0 ? (
                <p className="text-xs text-neutral-500">No personal deadlines set yet.</p>
              ) : (
                <div className="space-y-2">
                  {deadlines.map((d) => (
                    <div key={d.id} className="flex items-center justify-between gap-2 rounded-lg bg-white/80 px-3 py-2.5 text-xs dark:bg-neutral-800/75">
                      <button
                        type="button"
                        onClick={() => toggleDeadlineComplete(d.id)}
                        className="flex items-center gap-2 text-left cursor-pointer"
                      >
                        <CheckCircle2
                          className={d.completed ? 'h-4 w-4 text-emerald-600' : 'h-4 w-4 text-neutral-300'}
                          aria-hidden="true"
                        />
                        <span className={d.completed ? 'line-through text-neutral-400' : 'font-medium text-neutral-900 dark:text-neutral-100'}>
                          {d.title}
                        </span>
                      </button>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-neutral-500">{d.dueDate}</span>
                        <button
                          type="button"
                          aria-label={`Delete deadline ${d.title}`}
                          onClick={() => removeDeadline(d.id)}
                          className="rounded p-1 text-neutral-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle className="text-base">Saved Services ({savedServices.length})</CardTitle>
              <CardDescription>
                Quick access to guides you bookmarked in Service Explorer.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {savedServices.length === 0 ? (
                <p className="text-xs text-neutral-500">
                  No saved services yet. Bookmark a guide from Services to see it here.
                </p>
              ) : (
                savedServices.map((srv) => (
                  <Link
                    key={srv.id}
                    to={`/services/${srv.id}`}
                    className="flex items-center justify-between rounded-lg bg-white/85 p-3 text-xs transition-colors hover:bg-white dark:bg-neutral-800/80 dark:hover:bg-neutral-800"
                  >
                    <div>
                      <p className="font-medium text-neutral-900 dark:text-neutral-100">
                        {language === 'si' ? srv.nameSi : language === 'ta' ? srv.nameTa : srv.name}
                      </p>
                      <p className="text-neutral-500 dark:text-neutral-400">{srv.department}</p>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-neutral-400" aria-hidden="true" />
                  </Link>
                ))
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
            {supportedServices.map((srv) => (
              <Link
                key={srv.id}
                to={`/services/${srv.id}`}
                className="rounded-xl bg-white/85 p-4 transition-colors hover:bg-white dark:bg-neutral-800/80 dark:hover:bg-neutral-800"
              >
                <p className="text-xs text-neutral-500 dark:text-neutral-400">{srv.department}</p>
                <p className="mt-1 font-medium text-neutral-900 dark:text-neutral-100">
                  {language === 'si' ? srv.nameSi : language === 'ta' ? srv.nameTa : srv.name}
                </p>
                <p className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand-700 dark:text-brand-400">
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
