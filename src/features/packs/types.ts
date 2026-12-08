import type { ChecklistStatus, Problem } from '@/src/types';

export interface PackVersion {
  id: string;
  /** Key of the normalised JPEG in the `blobs` store. */
  blobKey: string;
  mime: string;
  pageCount: number;
  /** Size of the stitched image; crops need it. */
  width: number;
  height: number;
  addedAt: string;
  /** Id the server returned for this upload (`/api/documents/analyze`). */
  evidenceId?: string;
  status: ChecklistStatus;
  checkedAt?: string;
  /** "Full check" (an evidence profile exists) or "Basic check" (generic mode). */
  checkLevel?: 'full' | 'basic';
}

export interface PackDocument {
  id: string;
  requirementId: string;
  versions: PackVersion[];
  currentVersionId: string;
}

export interface Letter {
  id: string;
  blobKey: string;
  addedAt: string;
  summary: string;
  deadline?: string;
  nextSteps: string[];
  problemIds: string[];
}

export interface Pack {
  /** uuid; also the server sessionId. */
  id: string;
  serviceId: string;
  answers: Record<string, string>;
  createdAt: string;
  updatedAt: string;
  documents: PackDocument[];
  problems: Problem[];
  letters: Letter[];
  lastScore?: number;
  lastAssessedAt?: string;
}

export function currentVersion(doc: PackDocument | undefined): PackVersion | undefined {
  return doc?.versions.find((v) => v.id === doc.currentVersionId) ?? doc?.versions.at(-1);
}
