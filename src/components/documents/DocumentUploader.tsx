import React, { useRef, useState } from 'react';
import { Camera, FileText, Loader2, ShieldCheck, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/button';
import { Progress } from '@/src/components/ui/primitives';
import { mockApiClient } from '@/src/lib/api/mockApiClient';
import { validateUploadFile } from '@/src/lib/security/masking';
import { cn, formatBytes } from '@/src/lib/utils';
import type { UploadedDocument } from '@/src/types';

export function DocumentUploader({
  sessionId,
  requirementId,
  defaultDocumentType,
  consentGiven,
  onConsentChange,
  onDocumentAnalyzed,
  compact = false,
}: {
  sessionId?: string;
  requirementId?: string;
  defaultDocumentType: string;
  consentGiven: boolean;
  onConsentChange: (consent: boolean) => void;
  onDocumentAnalyzed: (doc: UploadedDocument) => void;
  compact?: boolean;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [selectedDocType, setSelectedDocType] = useState(defaultDocumentType);

  const processFile = async (file: File) => {
    if (!consentGiven) {
      toast.error('Please confirm document preparation consent before running analysis.');
      return;
    }

    const check = validateUploadFile({ name: file.name, size: file.size, type: file.type });
    if (!check.valid) {
      toast.error(check.error || 'Invalid file');
      return;
    }

    setUploading(true);
    setProgress(25);

    const docId = `doc-${Date.now()}`;
    const previewUrl =
      file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined;

    await new Promise((r) => setTimeout(r, 220));
    setProgress(65);

    const res = await mockApiClient.analyzeDocument({
      documentId: docId,
      fileName: file.name,
      documentType: selectedDocType || defaultDocumentType,
    });

    setProgress(100);
    setUploading(false);

    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }

    const uploaded: UploadedDocument = {
      id: docId,
      sessionId,
      requirementId,
      fileName: file.name,
      fileSizeBytes: file.size,
      mimeType: file.type || 'application/octet-stream',
      documentType: res.data.analysis.detectedType,
      uploadedAt: new Date().toISOString(),
      previewUrl,
      analysis: res.data.analysis,
      status: res.data.suggestedStatus,
      isDemoSample: false,
    };

    onDocumentAnalyzed(uploaded);
    toast.success(`Analyzed ${file.name} (simulated check)`);
    setProgress(0);
  };

  const handleLoadSyntheticSample = async (variant: 'clear' | 'unclear') => {
    if (!consentGiven) {
      toast.error('Please confirm document preparation consent before running analysis.');
      return;
    }
    setUploading(true);
    setProgress(50);
    const docId = `doc-sample-${Date.now()}`;
    const fileName =
      variant === 'unclear'
        ? `synthetic_unclear_${selectedDocType.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.jpg`
        : `synthetic_${selectedDocType.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.pdf`;

    const res = await mockApiClient.analyzeDocument({
      documentId: docId,
      fileName,
      documentType: selectedDocType || defaultDocumentType,
      simulateUnclear: variant === 'unclear',
    });

    setUploading(false);
    setProgress(0);

    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }

    onDocumentAnalyzed({
      id: docId,
      sessionId,
      requirementId,
      fileName,
      fileSizeBytes: 248320,
      mimeType: variant === 'unclear' ? 'image/jpeg' : 'application/pdf',
      documentType: res.data.analysis.detectedType,
      uploadedAt: new Date().toISOString(),
      analysis: res.data.analysis,
      status: res.data.suggestedStatus,
      isDemoSample: true,
    });
    toast.success(`Loaded synthetic sample for ${selectedDocType}`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300">
        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={consentGiven}
            onChange={(e) => onConsentChange(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
          />
          <span>
            <strong className="font-medium text-slate-900 dark:text-slate-100">
              Citizen preparation consent:
            </strong>{' '}
            I understand Phase 1 performs simulated extraction in the browser using synthetic or
            non-sensitive test files, and does not constitute official document verification.
          </span>
        </label>
      </div>

      {!compact && (
        <div className="space-y-1.5">
          <label
            htmlFor={`doc-type-${requirementId || 'vault'}`}
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Document category
          </label>
          <select
            id={`doc-type-${requirementId || 'vault'}`}
            value={selectedDocType}
            onChange={(e) => setSelectedDocType(e.target.value)}
            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="Passport Application Form (K35A)">Passport Application Form (K35A)</option>
            <option value="Birth Certificate">Birth Certificate</option>
            <option value="National Identity Card (NIC)">National Identity Card (NIC)</option>
            <option value="Authorized Photo Studio Receipt">Authorized Photo Studio Receipt</option>
            <option value="Grama Niladhari Residence Confirmation">Grama Niladhari Residence Confirmation</option>
            <option value="Existing Passport">Existing Passport</option>
            <option value="NTMI Medical Certificate">NTMI Medical Certificate</option>
            <option value="Existing Driving Licence">Existing Driving Licence</option>
          </select>
        </div>
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) void processFile(file);
        }}
        className={cn(
          'flex flex-col items-center justify-center rounded-xl border border-dashed px-6 text-center transition-colors',
          compact ? 'py-5' : 'py-8',
          dragging
            ? 'border-blue-700 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/30'
            : 'border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900'
        )}
      >
        <Upload className="mb-2 h-6 w-6 text-slate-400" aria-hidden="true" />
        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
          Drop PDF, JPG, JPEG, or PNG here
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Maximum {formatBytes(10 * 1024 * 1024)} · Simulated analysis only
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void processFile(file);
              e.target.value = '';
            }}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void processFile(file);
              e.target.value = '';
            }}
          />

          <Button
            size="sm"
            variant="outline"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Choose file
          </Button>

          <Button
            size="sm"
            variant="outline"
            disabled={uploading}
            onClick={() => cameraInputRef.current?.click()}
          >
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
            Camera capture
          </Button>

          <Button
            size="sm"
            variant="secondary"
            disabled={uploading}
            onClick={() => void handleLoadSyntheticSample('clear')}
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Load synthetic sample
          </Button>
        </div>

        {uploading && (
          <div className="mt-4 w-full max-w-xs space-y-1.5">
            <div className="flex items-center justify-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <span>Extracting key fields...</span>
            </div>
            <Progress value={progress} label="Document analysis progress" />
          </div>
        )}
      </div>
    </div>
  );
}
