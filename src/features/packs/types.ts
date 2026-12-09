import type { UserPage } from '@/src/data/forms/transform';
import type { DocumentCheck } from '@/src/types';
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
  /** Answers to a form guide's "Do you…?" questions, keyed by ask id (shared across fields). */
  formAnswers?: Record<string, string>;
  /** The user's own copies of form pages ("This page is different from mine"), keyed by form id then page index. */
  formPages?: Record<string, Record<number, UserPage & { blobKey: string }>>;
  createdAt: string;
  updatedAt: string;
  documents: PackDocument[];
  problems: Problem[];
  letters: Letter[];
  /** AI-drafted guides for forms we have not mapped, made from the user's own blank copy, keyed by requirement id. */
  draftForms?: Record<string, DraftForm>;
  /** Line-by-line results of the last check (what passed as well as what failed). */
  checks?: DocumentCheck[];
  lastScore?: number;
  lastAssessedAt?: string;
}

export function currentVersion(doc: PackDocument | undefined): PackVersion | undefined {
  return doc?.versions.find((v) => v.id === doc.currentVersionId) ?? doc?.versions.at(-1);
}

export interface DraftField {
  id: string; number?: string; officialLabel: string; label: string;
  kind: 'text' | 'full_name' | 'nic' | 'date' | 'signature' | 'checkbox' | 'phone' | 'address' | 'number' | 'place';
  required: 'always' | 'conditional' | 'optional'; box: [number, number, number, number]; whatToWrite: string; rules: string[]; example: string;
}
export interface DraftForm {
  title: string;
  pages: Array<{ blobKey: string; width: number; height: number; fields: DraftField[] }>;
}
