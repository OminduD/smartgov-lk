import { Link, useParams } from 'react-router-dom';
import { Download, ExternalLink, FileText, Printer } from 'lucide-react';
import { WorkspaceShell } from '@/src/components/layout/AppShell';
import { StatusIndicator } from '@/src/components/shared/StatusIndicator';
import { UnofficialNotice } from '@/src/components/shared/UnofficialNotice';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Progress } from '@/src/components/ui/primitives';
import { useAppState } from '@/src/features/store/AppStateContext';
import { findService } from '@/src/data/services/registry';
import { useI18n } from '@/src/lib/i18n';
import { formatReportMarkdown, sanitizeReportForExport } from '@/src/lib/report/exportReport';
import { formatDateShort } from '@/src/lib/utils';

export default function ReportPage() {
  const { id } = useParams<{ id: string }>();
  const { t, language } = useI18n();
  const { reports } = useAppState();
  const report = reports.find((r) => r.id === id);
  const definition = findService(report?.serviceId);

  const downloadBlob = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    if (!report) return;
    downloadBlob(
      JSON.stringify(sanitizeReportForExport(report), null, 2),
      `${report.id}-readiness-report.json`,
      'application/json'
    );
  };

  const handleExportMarkdown = () => {
    if (!report) return;
    downloadBlob(
      formatReportMarkdown(report, language),
      `${report.id}-preparation-summary.md`,
      'text/markdown;charset=utf-8'
    );
  };

  if (!report) {
    return (
      <WorkspaceShell title="Readiness Report">
        <Card className="p-8 text-center">
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            No readiness assessment report found.
          </p>
          <div className="mt-4">
            <Link to="/dashboard">
              <Button>Return to Dashboard</Button>
            </Link>
          </div>
        </Card>
      </WorkspaceShell>
    );
  }

  return (
    <WorkspaceShell
      title={`${report.serviceName} — Readiness Report`}
      breadcrumbs={[
        { label: 'Dashboard', to: '/dashboard' },
        { label: 'Readiness Report' },
      ]}
      actions={
        <div className="flex flex-wrap items-center gap-2 no-print">
          <Button size="sm" variant="outline" onClick={handleExportMarkdown}>
            <FileText className="h-4 w-4" aria-hidden="true" />
            Download Summary (.md)
          </Button>
          <Button size="sm" variant="outline" onClick={handleExportJson}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Export JSON
          </Button>
          <Button size="sm" variant="default" onClick={() => window.print()}>
            <Printer className="h-4 w-4" aria-hidden="true" />
            Print Report
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        <UnofficialNotice
          title={t('common.unofficialReport')}
          description="This report measures synthetic evidence against CivicReady’s preparation checklist. The government determines authenticity, eligibility and approval."
        />

        {/* Score Overview */}
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Generated {formatDateShort(report.generatedAt)} · {t('common.unofficialReport')}
                </p>
                <CardTitle className="mt-1 text-xl">{report.serviceName}</CardTitle>
                <CardDescription>
                  Explainable mandatory requirement score: {report.mandatorySatisfied} of{' '}
                  {report.mandatoryTotal} mandatory requirements satisfied.
                </CardDescription>
              </div>
              <StatusIndicator status={report.status} />
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Overall Preparation Readiness
              </span>
              <span className="font-display text-3xl font-bold tabular-nums text-neutral-900 dark:text-white">
                {report.overallScore}%
              </span>
            </div>
            <Progress value={report.overallScore} label="Overall readiness score" />

            <ul className="space-y-1 pt-2 text-xs text-neutral-600 dark:text-neutral-400">
              {report.recommendations.map((rec) => (
                <li key={rec}>• {rec}</li>
              ))}
            </ul>
          </CardContent>
        </Card>

        {/* Requirement Breakdown Table */}
        <Card>
          <CardHeader>
            <CardTitle>Requirement Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-xs text-neutral-500 dark:text-neutral-400">
                    <th className="py-2.5 pr-4 font-medium">Requirement</th>
                    <th className="py-2.5 pr-4 font-medium">Type</th>
                    <th className="py-2.5 pr-4 font-medium">Status</th>
                    <th className="py-2.5 font-medium">Notes</th>
                  </tr>
                </thead>
                <tbody className="[&>tr:nth-child(odd)]:bg-white/65 dark:[&>tr:nth-child(odd)]:bg-neutral-800/45">
                  {report.validationResults.map((row) => (
                    <tr key={row.requirementId}>
                      <td className="py-3 pr-4 font-medium text-neutral-900 dark:text-neutral-100">
                        {row.requirementTitle}
                      </td>
                      <td className="py-3 pr-4 text-xs text-neutral-600 dark:text-neutral-400">
                        {definition?.service.requirements.find((item) => item.id === row.requirementId)?.appliesWhen
                          ? 'Conditional, applies' : row.mandatory ? 'Mandatory' : 'Optional'}
                      </td>
                      <td className="py-3 pr-4">
                        <StatusIndicator status={row.status} />
                      </td>
                      <td className="py-3 text-xs text-neutral-600 dark:text-neutral-400">
                        {row.notes}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!!report.unresolvedConditions?.length && (
              <div className="mt-4 text-sm">
                <p className="font-medium">Unresolved checklist questions</p>
                <ul className="list-disc pl-5">
                  {report.unresolvedConditions.map((id) => (
                    <li key={id}>{definition?.service.eligibilityQuestions.find((question) => question.id === id)?.prompt ?? id}</li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Cross-Document Consistency */}
        <Card>
          <CardHeader>
            <CardTitle>Cross-Document Consistency Findings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {report.consistencyIssues.length === 0 ? (
              <p className="text-sm text-neutral-500">
                Upload at least two analyzed documents to enable cross-document comparison.
              </p>
            ) : (
              report.consistencyIssues.map((issue) => (
                <div key={issue.id} className="space-y-1.5 rounded-lg bg-white/80 p-3.5 dark:bg-neutral-800/75">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium text-neutral-900 dark:text-neutral-100">
                      {issue.fieldLabel}
                    </p>
                    <StatusIndicator status={issue.status} />
                  </div>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400">{issue.explanation}</p>
                  <p className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                    Recommendation: {issue.recommendation}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Prioritized Action Plan & Official Sources */}
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Next Steps Action Plan</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {report.actionPlan.map((act, idx) => (
                <div key={act.id} className="flex items-start gap-3 rounded-lg bg-white/80 p-3.5 dark:bg-neutral-800/75">
                  <span className="font-mono text-xs font-semibold text-brand-700 pt-0.5 dark:text-brand-400">
                    0{idx + 1}.
                  </span>
                  <div>
                    <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                      {act.title} <span className="text-xs text-neutral-500">· {act.priority} priority</span>
                    </p>
                    <p className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">
                      {act.description}
                    </p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Official Source References</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {report.officialSources.map((src) => (
                <div key={src.id} className="rounded-lg bg-white/85 p-3 text-xs dark:bg-neutral-800/80">
                  <p className="font-medium text-neutral-900 dark:text-neutral-100">{src.title}</p>
                  <p className="mt-0.5 text-neutral-500 dark:text-neutral-400">
                    {src.department} · Retrieved {src.retrievedAt}
                  </p>
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1.5 inline-flex items-center gap-1 font-medium text-brand-700 hover:underline dark:text-brand-400"
                  >
                    Open official source
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                  <p className="hidden [overflow-wrap:anywhere] print:block">{src.url}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
        {definition && <Card>
          <CardHeader><CardTitle>Official application instructions</CardTitle></CardHeader>
          <CardContent>
            <ol className="list-decimal space-y-2 pl-5 text-sm">
              {definition.steps.map((step) => <li key={step.text}>{step.text}{' '}
                <a href={step.source.url} target="_blank" rel="noreferrer" className="text-brand-700 underline dark:text-brand-300">{step.source.title}</a>
              </li>)}
            </ol>
          </CardContent>
        </Card>}
      </div>
    </WorkspaceShell>
  );
}
