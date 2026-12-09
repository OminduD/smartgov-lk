export type SupportedLanguage = 'en' | 'si' | 'ta';

export type ServiceCategory =
  | 'travel_passport'
  | 'identity_civil'
  | 'transport_licensing'
  | 'police_clearance'
  | 'other_certificates'
  | 'welfare'
  | 'education';

export type ChecklistStatus =
  | 'not_uploaded'
  | 'pending_review'
  | 'requirement_satisfied'
  | 'missing_information'
  | 'unclear_document'
  | 'requires_correction'
  | 'manual_review_required';

export type ConsistencyStatus =
  | 'confirmed_match'
  | 'potential_mismatch'
  | 'missing_information'
  | 'uncertain_extraction'
  | 'manual_review_required';

export type ReadinessStatus =
  | 'ready_for_preparation'
  | 'partially_ready'
  | 'action_required'
  | 'manual_review_required';

export type VerificationStatus = 'verified_reference' | 'demonstration_data' | 'needs_confirmation';

export interface User {
  id: string;
  name: string;
  email: string;
  preferredLanguage: SupportedLanguage;
  authProvider: 'google' | 'email' | 'guest';
  consentGiven: boolean;
  consentTimestamp?: string;
  district?: string;
}

export interface SourceReference {
  id: string;
  title: string;
  department: string;
  url: string;
  retrievedAt: string;
  verificationStatus: VerificationStatus;
  section?: string;
  language: SupportedLanguage;
}

export interface EligibilityQuestion {
  id: string;
  prompt: string;
  promptSi?: string;
  promptTa?: string;
  type: 'single_choice' | 'boolean';
  options: Array<{
    value: string;
    label: string;
    labelSi?: string;
    labelTa?: string;
  }>;
  required: boolean;
  helpText?: string;
}

export interface ServiceRequirement {
  id: string;
  serviceId: string;
  documentType: string;
  title: string;
  description: string;
  mandatory: boolean;
  appliesWhen?: Record<string, string | boolean>;
  acceptedFormats: string[];
  requiredFields: string[];
  notes?: string;
  sourceIds?: string[];
  verificationStatus: VerificationStatus;
  /** Links to a reviewed form map in `src/data/forms/`, e.g. 'k35a'. */
  formId?: string;
  /** Short "where to get it"; falls back to `description`. */
  howToGet?: string;
}

export interface ServiceFAQ {
  question: string;
  answer: string;
  sourceId?: string;
}

export interface GovernmentService {
  readinessAvailable?: false;
  id: string;
  slug: string;
  name: string;
  nameSi: string;
  nameTa: string;
  category: ServiceCategory;
  department: string;
  shortDescription: string;
  description: string;
  eligibilitySummary: string[];
  procedureSteps: string[];
  feesNote: string;
  processingTimeNote: string;
  verificationStatus: VerificationStatus;
  lastReviewed: string;
  officialSources: SourceReference[];
  eligibilityQuestions: EligibilityQuestion[];
  requirements: ServiceRequirement[];
  faqs: ServiceFAQ[];
}

export interface ExtractedField {
  key: string;
  label: string;
  value: string;
  confidence: number;
  isSensitive?: boolean;
  maskedValue?: string;
  /** Where the value sits on the uploaded (normalised) image, 0–1000. Not sensitive. */
  box?: Box | null;
}

/** A form-map rule the filled form breaks, found in the same extraction call. */
export interface RuleViolation {
  formFieldId: string;
  rule: string;
  box: Box | null;
}

export interface DocumentAnalysis {
  documentId: string;
  detectedType: string;
  readabilityScore: number;
  imageQuality: 'clear' | 'acceptable' | 'unclear';
  extractedFields: ExtractedField[];
  missingFields: string[];
  ruleViolations?: RuleViolation[];
  /** 'full' when the requirement has an evidence profile, 'basic' in generic mode. */
  checkLevel?: 'full' | 'basic';
  /** Generic mode: is this plausibly the expected document? */
  plausible?: 'yes' | 'no' | 'unsure';
  expiryStatus: 'valid' | 'expiring_soon' | 'expired' | 'not_applicable';
  warnings: string[];
  analyzedAt: string;
  isSimulated: boolean;
}

export interface UploadedDocument {
  id: string;
  sessionId?: string;
  requirementId?: string;
  fileName: string;
  fileSizeBytes: number;
  mimeType: string;
  documentType: string;
  uploadedAt: string;
  previewUrl?: string;
  analysis?: DocumentAnalysis;
  status: ChecklistStatus;
  isDemoSample?: boolean;
}

export interface ValidationResult {
  requirementId: string;
  requirementTitle: string;
  mandatory: boolean;
  status: ChecklistStatus;
  matchedDocumentId?: string;
  notes: string;
  missingFields: string[];
}

export interface ConsistencyIssue {
  id: string;
  fieldKey: string;
  fieldLabel: string;
  status: ConsistencyStatus;
  severity: 'info' | 'warning' | 'error';
  comparedDocuments: Array<{
    documentId: string;
    documentName: string;
    extractedValue: string;
  }>;
  explanation: string;
  recommendation: string;
}

export interface ActionItem {
  id: string;
  priority: 'high' | 'medium' | 'low';
  category: 'obtain' | 'correct' | 'replace' | 'confirm' | 'next_step';
  title: string;
  description: string;
  departmentOrResource?: string;
  relatedRequirementId?: string;
}

export interface ReadinessReport {
  id: string;
  sessionId: string;
  serviceId: string;
  serviceName: string;
  generatedAt: string;
  overallScore: number;
  status: ReadinessStatus;
  mandatoryTotal: number;
  mandatorySatisfied: number;
  optionalTotal: number;
  optionalSatisfied: number;
  validationResults: ValidationResult[];
  missingRequirements: ValidationResult[];
  pendingRequirements?: ValidationResult[];
  unresolvedConditions?: string[];
  correctionRequired: ValidationResult[];
  consistencyIssues: ConsistencyIssue[];
  recommendations: string[];
  actionPlan: ActionItem[];
  officialSources: SourceReference[];
  isUnofficialAssessment: true;
  isDemoData: boolean;
}

export interface ApplicationSession {
  id: string;
  userId: string;
  serviceId: string;
  serviceName: string;
  currentStep: number;
  completedSteps: number[];
  eligibilityAnswers: Record<string, string | boolean>;
  documentIds: string[];
  latestReportId?: string;
  status: 'in_progress' | 'assessed' | 'archived';
  updatedAt: string;
  createdAt: string;
}

export interface StructuredAssistantCard {
  type: 'service_overview' | 'checklist' | 'readiness_summary' | 'clarification';
  serviceId?: string;
  title: string;
  subtitle?: string;
  items?: Array<{
    label: string;
    detail?: string;
    status?: string;
    mandatory?: boolean;
  }>;
  followUpOptions?: Array<{
    label: string;
    prompt: string;
  }>;
  primaryAction?: {
    label: string;
    route: string;
  };
}

export interface ChatImageContext {
  attachmentKind?: 'image' | 'document';
  isDocument?: boolean;
  detectedServiceId?: string;
  documentType: string;
  readability: 'clear' | 'partial' | 'unreadable';
  summary: string;
  spokenGreeting?: string;
  visibleDetails: string[];
  missingOrUnclear: string[];
  searchKeywords: string[];
}

export interface ChatImageAttachment {
  fileName: string;
  context: ChatImageContext;
  previewUrl?: string;
  extractionMs?: number;
}

export interface LiveBundledAudio {
  audioBase64: string;
  mimeType: string;
  firstChunkText: string;
  remainingText?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  topic?: string;
  content: string;
  closingNote?: string;
  timestamp: string;
  language: SupportedLanguage;
  detectedServiceId?: string;
  attachedImage?: {
    fileName: string;
    attachmentKind?: 'image' | 'document';
    previewUrl?: string;
    hideDefaultPrompt?: boolean;
  };
  thoughts?: string[];
  structuredCard?: StructuredAssistantCard;
  sources?: SourceReference[];
  claims?: { text: string; sourceIds: string[] }[];
  liveAudio?: LiveBundledAudio;
  /** Civic AI's answer to a pasted or uploaded screenshot of a form. The filled sample is kept on this tab only. */
  screenshot?: { guide: import('@/src/lib/media/filledSample').ScreenshotGuide; sampleUrl?: string };
}

export interface ChatConversation {
  id: string;
  title: string;
  serviceId?: string;
  activeImage?: ChatImageAttachment;
  language: SupportedLanguage;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface KnowledgeChunk {
  id: string;
  serviceId: string;
  sourceTitle: string;
  officialUrl: string;
  department: string;
  serviceCategory: ServiceCategory;
  language: SupportedLanguage;
  publicationDate?: string;
  retrievalDate: string;
  documentIdentifier: string;
  pageNumber?: number;
  verificationStatus: VerificationStatus;
  content: string;
  keywords: string[];
}

/** [ymin, xmin, ymax, xmax] on a 0–1000 scale relative to the (normalised) image — Gemini's convention. */
export type Box = [ymin: number, xmin: number, ymax: number, xmax: number];

export type ProblemKind =
  | 'missing_document' | 'wrong_type' | 'unreadable' | 'missing_field'
  | 'mismatch' | 'form_rule' | 'expired' | 'letter';

/** One line of "what we checked" on a document. */
export interface DocumentCheck {
  id: string;
  requirementId: string;
  status: 'ok' | 'warn' | 'wrong';
  label: string;
}

export interface Problem {
  /** Stable: `${kind}:${requirementId}:${fieldKey ?? ''}` */
  id: string;
  kind: ProblemKind;
  severity: 'wrong' | 'warn';
  /** In the user's language. */
  title: string;
  explanation: string;
  fixSteps: string[];
  /** Documents involved. */
  requirementIds: string[];
  fieldKey?: string;
  /** For form_rule: the field id in the form map. */
  formFieldId?: string;
  /** Where to crop; may be empty. `documentId` is the pack document's requirement id. */
  boxes: Array<{ documentId: string; box: Box }>;
  status: 'open' | 'fixed' | 'acknowledged';
}
