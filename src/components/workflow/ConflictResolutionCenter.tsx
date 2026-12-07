import { AlertTriangle, CheckCircle2, RefreshCw, Upload, XCircle } from 'lucide-react';
import { StatusIndicator } from '@/src/components/shared/StatusIndicator';
import { Button } from '@/src/components/ui/button';
import type { ReadinessReport, UploadedDocument } from '@/src/types';

export interface ConflictItem {
  id: string;
  issueType: 'missing_information' | 'unclear_document' | 'wrong_type_or_expired' | 'cross_document_conflict' | 'manual_review';
  title: string;
  affectedDocuments: Array<{ id: string; label: string; requirementId?: string; value?: string }>;
  conflictingField?: string;
  severity: 'error' | 'warning' | 'info';
  explanation: string;
  suggestedAction: string;
  resolutionStatus: 'unresolved' | 'review_needed' | 'resolved';
}

export function extractConflictItems(report: ReadinessReport, documents: UploadedDocument[]): ConflictItem[] {
  const docMap = new Map(documents.map((d) => [d.id, d]));
  const items: ConflictItem[] = [];

  for (const row of report.correctionRequired) {
    const doc = row.matchedDocumentId ? docMap.get(row.matchedDocumentId) : undefined;
    items.push({
      id: `doc-issue-${row.requirementId}`,
      issueType:
        row.status === 'unclear_document'
          ? 'unclear_document'
          : row.status === 'missing_information'
          ? 'missing_information'
          : 'wrong_type_or_expired',
      title: row.requirementTitle,
      affectedDocuments: [
        {
          id: row.matchedDocumentId || row.requirementId,
          label: doc?.fileName || row.requirementTitle,
          requirementId: row.requirementId,
        },
      ],
      conflictingField: row.missingFields.length > 0 ? row.missingFields.join(', ') : undefined,
      severity: row.status === 'requires_correction' ? 'error' : 'warning',
      explanation: row.notes,
      suggestedAction:
        row.missingFields.length > 0
          ? `Re-upload a clearer document showing: ${row.missingFields.join(', ')}.`
          : 'Replace this document with the matching, valid requirement file.',
      resolutionStatus: 'unresolved',
    });
  }

  for (const issue of report.consistencyIssues) {
    if (issue.status === 'confirmed_match') continue;
    items.push({
      id: `consistency-${issue.id}`,
      issueType: issue.status === 'potential_mismatch' ? 'cross_document_conflict' : 'manual_review',
      title: `${issue.fieldLabel} consistency`,
      affectedDocuments: issue.comparedDocuments.map((cmp) => ({
        id: cmp.documentId,
        label: cmp.documentName,
        requirementId: docMap.get(cmp.documentId)?.requirementId,
        value: cmp.extractedValue,
      })),
      conflictingField: issue.fieldLabel,
      severity: issue.severity,
      explanation: issue.explanation,
      suggestedAction: issue.recommendation,
      resolutionStatus: issue.status === 'potential_mismatch' ? 'unresolved' : 'review_needed',
    });
  }

  return items;
}

export function ConflictResolutionCenter({
  report,
  documents,
  onReplaceRequirement,
  onReassess,
  reassessing,
}: {
  report: ReadinessReport;
  documents: UploadedDocument[];
  onReplaceRequirement?: (requirementId: string) => void;
  onReassess?: () => void;
  reassessing?: boolean;
}) {
  const items = extractConflictItems(report, documents);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Document Conflict Resolution Center
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Review extracted conflicts, uncertain fields, and replace affected documents without altering original files.
          </p>
        </div>
        {onReassess && (
          <Button size="sm" variant="outline" disabled={reassessing} onClick={onReassess}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Recalculate Readiness
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
          <span>No document validation or cross-document consistency conflicts detected for the analyzed files.</span>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const Icon = item.severity === 'error' ? XCircle : AlertTriangle;
            return (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Icon
                      className={item.severity === 'error' ? 'h-4 w-4 text-red-600' : 'h-4 w-4 text-amber-600'}
                      aria-hidden="true"
                    />
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{item.title}</p>
                  </div>
                  <StatusIndicator
                    status={item.resolutionStatus === 'unresolved' ? 'requires_correction' : 'manual_review_required'}
                  />
                </div>

                {item.conflictingField && (
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    <span className="font-medium text-slate-800 dark:text-slate-200">Affected field(s):</span>{' '}
                    {item.conflictingField}
                  </p>
                )}

                <p className="text-xs text-slate-700 dark:text-slate-300">{item.explanation}</p>
                <p className="text-xs font-medium text-blue-800 dark:text-blue-300">
                  Next action: {item.suggestedAction}
                </p>

                <div className="flex flex-wrap gap-2 pt-1">
                  {item.affectedDocuments.map((doc) => (
                    <div
                      key={`${item.id}-${doc.id}`}
                      className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-950"
                    >
                      <span className="font-medium text-slate-800 dark:text-slate-200">{doc.label}</span>
                      {doc.value && (
                        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          ({doc.value})
                        </span>
                      )}
                      {onReplaceRequirement && doc.requirementId && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-6 px-2 text-[11px]"
                          onClick={() => onReplaceRequirement(doc.requirementId!)}
                        >
                          <Upload className="h-3 w-3" aria-hidden="true" />
                          Replace
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
