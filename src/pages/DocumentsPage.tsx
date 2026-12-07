import { useEffect, useState } from 'react';
import { Eye, FileText, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { WorkspaceShell } from '@/src/components/layout/AppShell';
import { Link } from 'react-router-dom';
import { StatusIndicator } from '@/src/components/shared/StatusIndicator';
import { UnofficialNotice } from '@/src/components/shared/UnofficialNotice';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card';
import { useAppState } from '@/src/features/store/AppStateContext';
import { useI18n } from '@/src/lib/i18n';
import { formatBytes, formatDateShort } from '@/src/lib/utils';
import type { UploadedDocument } from '@/src/types';

export default function DocumentsPage() {
  const { t } = useI18n();
  const { documents, sessions, deleteDocument, clearAllDocuments } = useAppState();
  const [previewDoc, setPreviewDoc] = useState<UploadedDocument | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const filteredDocuments = statusFilter === 'all'
    ? documents
    : documents.filter((d) => d.status === statusFilter);

  useEffect(() => {
    if (!previewDoc) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPreviewDoc(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewDoc]);

  return (
    <WorkspaceShell
      title="Document Vault"
      breadcrumbs={[{ label: t('nav.dashboard'), to: '/dashboard' }, { label: t('nav.documents') }]}
    >
      <div className="space-y-6">
        <UnofficialNotice />

        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Privacy-Focused Document Wallet</CardTitle>
              <CardDescription>
                Documents are held only in memory for your active session and expire automatically on reload or after ~30 minutes on the server.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs text-slate-600 dark:text-slate-400">
              <p>
                No raw identity files are stored in browser localStorage. Use the service checklists below to analyze synthetic samples.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link to="/services" className="font-medium text-blue-700 underline dark:text-blue-300">
                  Browse service checklists
                </Link>
                {documents.length > 0 && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      clearAllDocuments();
                      setPreviewDoc(null);
                      toast.success('Cleared all session documents.');
                    }}
                  >
                    Clear all ({documents.length})
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Uploaded Documents ({filteredDocuments.length})</CardTitle>
                <CardDescription>
                  Sensitive NIC and registration IDs remain masked in summaries.
                </CardDescription>
              </div>
              <select
                aria-label="Filter documents by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="all">All statuses</option>
                <option value="requirement_satisfied">Satisfied</option>
                <option value="missing_information">Missing info</option>
                <option value="unclear_document">Unclear</option>
                <option value="requires_correction">Needs correction</option>
                <option value="manual_review_required">Manual review</option>
              </select>
            </CardHeader>
            <CardContent>
              {filteredDocuments.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500 dark:border-slate-800">
                  {documents.length === 0
                    ? 'No documents have been analyzed in this session.'
                    : 'No documents match the selected status filter.'}
                </div>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredDocuments.map((doc) => {
                    const associatedSession = sessions.find((s) => s.id === doc.sessionId);
                    return (
                    <div
                      key={doc.id}
                      className="flex flex-col justify-between gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <FileText className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                            {doc.documentType}
                          </p>
                          <p className="truncate text-xs text-slate-500 tabular-nums dark:text-slate-400">
                            {doc.fileName} · {formatBytes(doc.fileSizeBytes)} ·{' '}
                            {formatDateShort(doc.uploadedAt)}
                            {associatedSession ? ` · ${associatedSession.serviceName}` : ''}
                          </p>
                          <div className="mt-1">
                            <StatusIndicator status={doc.status} />
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setPreviewDoc(doc)}
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          Inspect
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Delete ${doc.fileName}`}
                          onClick={() => {
                            deleteDocument(doc.id);
                            if (previewDoc?.id === doc.id) setPreviewDoc(null);
                            toast.success(`Removed ${doc.fileName}`);
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                          {t('common.delete')}
                        </Button>
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Document Preview & Extracted Fields Modal */}
        {previewDoc && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Inspect ${previewDoc.documentType}`}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          >
            <Card className="w-full max-w-xl max-h-[90vh] overflow-y-auto">
              <CardHeader className="flex flex-row items-start justify-between gap-4">
                <div>
                  <CardTitle>{previewDoc.documentType}</CardTitle>
                  <CardDescription>
                    {previewDoc.fileName} · {previewDoc.analysis?.isSimulated ? 'Simulated Extraction Preview' : 'Synthetic Document Extraction Preview'}
                  </CardDescription>
                </div>
                <button
                  type="button"
                  aria-label="Close preview"
                  onClick={() => setPreviewDoc(null)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </CardHeader>
              <CardContent className="space-y-4">
                {previewDoc.previewUrl && (
                  <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
                    <img
                      src={previewDoc.previewUrl}
                      alt={previewDoc.fileName}
                      className="max-h-60 w-full object-contain bg-slate-100 dark:bg-slate-950"
                    />
                  </div>
                )}

                {previewDoc.analysis && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums dark:text-slate-400">
                      <span>Readability: {previewDoc.analysis.imageQuality}</span>
                      <span>Image quality: {previewDoc.analysis.imageQuality}</span>
                    </div>

                    <div className="rounded-lg border border-slate-200 divide-y divide-slate-100 dark:border-slate-800 dark:divide-slate-800">
                      {previewDoc.analysis.extractedFields.map((field) => (
                        <div key={field.key} className="flex items-center justify-between px-3 py-2 text-xs">
                          <span className="text-slate-500 dark:text-slate-400">{field.label}</span>
                          <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
                            {field.maskedValue || field.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex justify-end">
                  <Button onClick={() => setPreviewDoc(null)}>Close</Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </WorkspaceShell>
  );
}
