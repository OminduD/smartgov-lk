import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { WorkspaceShell } from '@/src/components/layout/AppShell';
import { DocumentUploader } from '@/src/components/documents/DocumentUploader';
import { StatusIndicator } from '@/src/components/shared/StatusIndicator';
import { UnofficialNotice } from '@/src/components/shared/UnofficialNotice';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Progress } from '@/src/components/ui/primitives';
import { findService } from '@/src/data/services/registry';
import { useI18n } from '@/src/lib/i18n';
import { useAppState } from '@/src/features/store/AppStateContext';
import { filterApplicableRequirements } from '@/src/lib/validation/readinessEngine';
import { cn } from '@/src/lib/utils';

const WORKFLOW_STEPS = [
  { step: 1, title: 'Requirements' },
  { step: 2, title: 'Eligibility' },
  { step: 3, title: 'Checklist' },
  { step: 4, title: 'Upload' },
  { step: 5, title: 'Analysis' },
  { step: 6, title: 'Readiness' },
  { step: 7, title: 'Action Plan' },
];

export default function ApplicationWorkflowPage() {
  const { id } = useParams<{ id: string }>();
  return <ApplicationWorkflow key={id} id={id} />;
}

function ApplicationWorkflow({ id }: { id?: string }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const {
    sessions,
    documents,
    reports,
    updateSession,
    addDocument,
    deleteDocument,
    runSessionAssessment,
  } = useAppState();

  const session = sessions.find((s) => s.id === id);
  const service = findService(session?.serviceId)?.service;
  const [uploading, setUploading] = useState(false);
  const [assessing, setAssessing] = useState(false);

  const [activeStep, setActiveStep] = useState<number>(session?.currentStep || 1);
  const [selectedReqIdForUpload, setSelectedReqIdForUpload] = useState<string>(
    service?.requirements[0]?.id || ''
  );

  const sessionDocs = useMemo(
    () =>
      documents.filter(
        (d) => d.sessionId === session?.id || session?.documentIds.includes(d.id)
      ),
    [documents, session]
  );

  const applicableRequirements = useMemo(
    () =>
      filterApplicableRequirements(
        service?.requirements ?? [],
        session?.eligibilityAnswers || {}
      ),
    [service?.requirements, session?.eligibilityAnswers]
  );

  const latestReport = reports.find((r) => r.id === session?.latestReportId);

  if (!session || !service) {
    return (
      <WorkspaceShell title="Application Not Found">
        <Card className="p-8 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            This preparation session does not exist.
          </p>
          <div className="mt-4">
            <Link to="/services">
              <Button>Browse Services</Button>
            </Link>
          </div>
        </Card>
      </WorkspaceShell>
    );
  }

  const goToStep = (nextStep: number) => {
    if (uploading || assessing) return;
    if (nextStep >= 4 && service.eligibilityQuestions.some((question) => !session.eligibilityAnswers[question.id])) {
      toast.error('Answer the checklist questions before uploading evidence.');
      setActiveStep(2);
      return;
    }
    if (nextStep >= 3 && session.eligibilityAnswers.scopeConfirmed === 'no') {
      toast.error('Consult the department’s official guidance for your situation.');
      return;
    }
    const completed = Array.from(new Set([...session.completedSteps, activeStep]));
    setActiveStep(nextStep);
    updateSession(session.id, {
      currentStep: nextStep,
      completedSteps: completed,
    });
  };

  const handleAnswerChange = (questionId: string, value: string) => {
    updateSession(session.id, {
      eligibilityAnswers: {
        ...session.eligibilityAnswers,
        [questionId]: value,
      },
    });
  };

  const handleRunAssessmentAndNext = async () => {
    if (assessing || uploading) return;
    setAssessing(true);
    try {
      const report = await runSessionAssessment(session.id);
      if (report) {
        toast.success(`Readiness check complete: ${report.overallScore}% mandatory items satisfied.`);
        goToStep(6);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to assess documents.');
    } finally {
      setAssessing(false);
    }
  };

  const selectedRequirement =
    applicableRequirements.find((r) => r.id === selectedReqIdForUpload) ??
    applicableRequirements[0];

  return (
    <WorkspaceShell
      title={service.name}
      breadcrumbs={[
        { label: 'Dashboard', to: '/dashboard' },
        { label: service.name },
      ]}
      actions={
        latestReport ? (
          <Link to={`/reports/${latestReport.id}`}>
            <Button size="sm" variant="outline">
              Open Printable Report
            </Button>
          </Link>
        ) : undefined
      }
    >
      <div className="space-y-6">
        <UnofficialNotice />

        {/* Step Progress Bar */}
        <Card className="p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between text-xs text-slate-600 tabular-nums dark:text-slate-400">
            <span className="font-medium text-slate-900 dark:text-slate-100">
              Step {activeStep} of 7: {WORKFLOW_STEPS[activeStep - 1]?.title}
            </span>
            <span>{Math.round((activeStep / 7) * 100)}% workflow progress</span>
          </div>
          <Progress value={Math.round((activeStep / 7) * 100)} label="Preparation workflow steps" />

          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {WORKFLOW_STEPS.map((item) => {
              const isCurrent = item.step === activeStep;
              const isDone = session.completedSteps.includes(item.step) || item.step < activeStep;
              return (
                <button
                  key={item.step}
                  type="button"
                  aria-label={item.title}
                  aria-current={isCurrent ? 'step' : undefined}
                  disabled={uploading || assessing}
                  onClick={() => goToStep(item.step)}
                  className={cn(
                    'flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors cursor-pointer',
                    isCurrent
                      ? 'border-blue-700 bg-blue-50 font-semibold text-blue-700 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                      : isDone
                      ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
                      : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-white dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400'
                  )}
                >
                  <span className="font-mono text-[11px]">{item.step}.</span>
                  <span className="truncate">{t(`workflow.step${item.step}`)}</span>
                </button>
              );
            })}
          </div>
        </Card>

        {/* STEP 1 */}
        {activeStep === 1 && (
          <Card>
            <CardHeader>
              <CardTitle>Step 1: Identify service requirements</CardTitle>
              <CardDescription>
                {service.department} · In-person preparation guide
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <p className="leading-relaxed text-slate-700 dark:text-slate-300">
                {service.description}
              </p>
              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                <p className="font-medium text-slate-900 dark:text-slate-100">
                  General eligibility criteria
                </p>
                <ul className="mt-2 space-y-1.5 text-slate-600 dark:text-slate-400">
                  {service.eligibilitySummary.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex justify-end">
                <Button onClick={() => goToStep(2)}>
                  Continue to Eligibility Questions
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* STEP 2 */}
        {activeStep === 2 && (
          <Card>
            <CardHeader>
              <CardTitle>Step 2: Answer relevant eligibility questions</CardTitle>
              <CardDescription>
                Your answers tailor the required document checklist in Step 3.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {service.eligibilityQuestions.length === 0 ? (
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  No conditional eligibility questions are needed for this service.
                </p>
              ) : (
                service.eligibilityQuestions.map((q) => (
                  <fieldset key={q.id} className="space-y-2.5">
                    <legend className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {q.prompt}
                    </legend>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {q.options.map((opt) => {
                        const selected = session.eligibilityAnswers[q.id] === opt.value;
                        return (
                          <label
                            key={opt.value}
                            className={cn(
                              'flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 text-sm transition-colors',
                              selected
                                ? 'border-blue-700 bg-blue-50/60 text-blue-900 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-100'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                            )}
                          >
                            <input
                              type="radio"
                              name={q.id}
                              value={opt.value}
                              checked={selected}
                              onChange={() => handleAnswerChange(q.id, opt.value)}
                              className="h-4 w-4 text-blue-700"
                            />
                            <span>{opt.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                ))
              )}

              <div className="flex justify-between pt-2">
                <Button variant="outline" onClick={() => goToStep(1)}>
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Back
                </Button>
                <Button onClick={() => goToStep(3)}>
                  Generate Personalized Checklist
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* STEP 3 */}
        {activeStep === 3 && (
          <Card>
            <CardHeader>
              <CardTitle>Step 3: Review personalized checklist</CardTitle>
              <CardDescription>
                {applicableRequirements.length} applicable requirements based on your answers.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {applicableRequirements.map((req) => {
                  const matched = sessionDocs.find(
                    (d) => d.requirementId === req.id
                  );
                  return (
                    <div
                      key={req.id}
                      className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {req.title}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          {req.description} · Accepted: {req.acceptedFormats.join(', ')}
                        </p>
                        {service.officialSources.filter((source) => req.sourceIds?.includes(source.id)).map((source) =>
                          <a key={source.id} href={source.url} target="_blank" rel="noreferrer" className="text-xs text-blue-700 underline dark:text-blue-300">{source.title}</a>
                        )}
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <StatusIndicator status={matched?.status || 'not_uploaded'} />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelectedReqIdForUpload(req.id);
                            goToStep(4);
                          }}
                        >
                          {matched ? 'Replace' : 'Upload'}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-between pt-2">
                <Button variant="outline" onClick={() => goToStep(2)}>
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Back
                </Button>
                <Button onClick={() => goToStep(4)}>
                  Proceed to Document Upload
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* STEP 4 */}
        {activeStep === 4 && (
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle>Step 4: Upload documents</CardTitle>
                <CardDescription>
                  Select a checklist item and analyze a fictional document with Gemini.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="target-requirement-select"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Target checklist item
                  </label>
                  <select
                    id="target-requirement-select"
                    value={selectedRequirement?.id || ''}
                    disabled={uploading}
                    onChange={(e) => setSelectedReqIdForUpload(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {applicableRequirements.map((req) => (
                      <option key={req.id} value={req.id}>
                        {req.title} ({req.mandatory ? 'Mandatory' : 'Optional'})
                      </option>
                    ))}
                  </select>
                </div>

                {selectedRequirement && <DocumentUploader
                  key={selectedRequirement.id}
                  sessionId={session.id}
                  serviceId={service.id}
                  requirementId={selectedRequirement.id}
                  onBusyChange={setUploading}
                  onDocumentAnalyzed={addDocument}
                />}


                <div className="flex justify-between pt-2">
                  <Button variant="outline" onClick={() => goToStep(3)}>
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Back
                  </Button>
                  <Button onClick={() => goToStep(5)}>
                    Review Analysis Results
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle className="text-base">Checklist Status ({sessionDocs.length} uploaded)</CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-slate-200 dark:divide-slate-800">
                {applicableRequirements.map((req) => {
                  const matched = sessionDocs.find(
                    (d) => d.requirementId === req.id || d.documentType === req.documentType
                  );
                  return (
                    <div key={req.id} className="flex items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-slate-900 dark:text-slate-100">
                          {req.title}
                        </p>
                        {matched && (
                          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {matched.fileName}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <StatusIndicator status={matched?.status || 'not_uploaded'} />
                        {matched && (
                          <button
                            type="button"
                            aria-label={`Delete ${matched.fileName}`}
                            onClick={() => deleteDocument(matched.id)}
                            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600 dark:hover:bg-slate-800"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </div>
        )}

        {/* STEP 5 */}
        {activeStep === 5 && (
          <Card>
            <CardHeader>
              <CardTitle>Step 5: Gemini document analysis</CardTitle>
              <CardDescription>
                Inspect which fields were present, the readability classification and any warnings.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {sessionDocs.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
                  No documents analyzed yet. Return to Step 4 to analyze a synthetic document.
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {sessionDocs.map((doc) => (
                    <div
                      key={doc.id}
                      className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {doc.documentType}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {doc.fileName} · Synthetic evidence
                          </p>
                        </div>
                        <StatusIndicator status={doc.status} />
                      </div>

                      {doc.analysis && (
                        <>
                          <div className="flex items-center gap-4 text-xs text-slate-600 tabular-nums dark:text-slate-400">
                            <span>Readability: {doc.analysis.imageQuality}</span>
                            <span>Quality: {doc.analysis.imageQuality}</span>
                          </div>
                          <dl className="grid grid-cols-1 gap-1.5 border-t border-slate-100 pt-2.5 text-xs dark:border-slate-800">
                            {doc.analysis.extractedFields.map((field) => (
                              <div key={field.key} className="flex justify-between gap-2">
                                <dt className="text-slate-500 dark:text-slate-400">{field.label}</dt>
                                <dd className="font-mono font-medium text-slate-900 dark:text-slate-100">
                                  {field.maskedValue || field.value}
                                </dd>
                              </div>
                            ))}
                          </dl>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-between pt-2">
                <Button variant="outline" onClick={() => goToStep(4)}>
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Back
                </Button>
                <Button disabled={assessing || uploading} onClick={handleRunAssessmentAndNext}>
                  <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                  Calculate Readiness Results
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* STEP 6 */}
        {activeStep === 6 && (
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle>Step 6: Document Readiness & Consistency Results</CardTitle>
                  <CardDescription>
                    Unofficial preparation score based on applicable mandatory requirements.
                  </CardDescription>
                </div>
                {latestReport && <StatusIndicator status={latestReport.status} />}
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {!latestReport ? (
                <div className="space-y-3 text-center py-6">
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Assessment has not been calculated yet.
                  </p>
                  <Button onClick={handleRunAssessmentAndNext}>Run Readiness Assessment</Button>
                </div>
              ) : (
                <>
                  <div className="grid gap-4 border-b border-slate-200 pb-6 sm:grid-cols-3 dark:border-slate-800">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Readiness Score</p>
                      <p className="mt-1 font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                        {latestReport.overallScore}%
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Mandatory Satisfied</p>
                      <p className="mt-1 font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                        {latestReport.mandatorySatisfied} / {latestReport.mandatoryTotal}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Missing Mandatory</p>
                      <p className="mt-1 font-display text-3xl font-bold tabular-nums text-red-700 dark:text-red-400">
                        {latestReport.missingRequirements.length}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Cross-Document Consistency Check
                    </h3>
                    <div className="divide-y divide-slate-200 dark:divide-slate-800">
                      {latestReport.consistencyIssues.map((issue) => (
                        <div key={issue.id} className="space-y-1.5 py-3.5 first:pt-1 last:pb-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                              {issue.fieldLabel}
                            </p>
                            <StatusIndicator status={issue.status} />
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-400">
                            {issue.explanation}
                          </p>
                          <div className="flex flex-wrap gap-3 pt-1 text-xs text-slate-500 dark:text-slate-400">
                            {issue.comparedDocuments.map((cmp) => (
                              <span key={cmp.documentId}>
                                {cmp.documentName}:{' '}
                                <strong className="font-mono text-slate-800 dark:text-slate-200">
                                  {cmp.extractedValue}
                                </strong>
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              <div className="flex justify-between pt-2">
                <Button variant="outline" onClick={() => goToStep(5)}>
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Back
                </Button>
                <Button onClick={() => goToStep(7)}>
                  View Personalized Action Plan
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* STEP 7 */}
        {activeStep === 7 && (
          <Card>
            <CardHeader>
              <CardTitle>Step 7: Personalized Action Plan</CardTitle>
              <CardDescription>
                Clear next steps before visiting {service.department}.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!latestReport ? (
                <Button onClick={handleRunAssessmentAndNext}>Generate Action Plan</Button>
              ) : (
                <>
                  <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                    {latestReport.actionPlan.map((act, idx) => (
                      <div key={act.id} className="flex items-start gap-3 p-4">
                        <span className="font-mono text-xs font-semibold text-blue-700 pt-0.5 dark:text-blue-400">
                          0{idx + 1}.
                        </span>
                        <div className="space-y-1">
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            {act.title}
                          </p>
                          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                            {act.description}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap justify-between gap-3 pt-2">
                    <Button variant="outline" onClick={() => goToStep(6)}>
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      Back
                    </Button>
                    <Button onClick={() => navigate(`/reports/${latestReport.id}`)}>
                      View Full Printable Report
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </WorkspaceShell>
  );
}
