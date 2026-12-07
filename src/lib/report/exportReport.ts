import type { ReadinessReport, SupportedLanguage } from '@/src/types';

const LABELS: Record<SupportedLanguage, {
  title: string;
  disclaimer: string;
  service: string;
  date: string;
  score: string;
  status: string;
  completed: string;
  missing: string;
  conflicts: string;
  actions: string;
  sources: string;
  none: string;
}> = {
  en: {
    title: 'CivicReady — Unofficial Application Preparation Report',
    disclaimer: 'IMPORTANT: This is an unofficial preparation summary. It does not guarantee eligibility or government approval. Official authentication and approval rest with the relevant Sri Lankan government department.',
    service: 'Service',
    date: 'Generated',
    score: 'Readiness Score',
    status: 'Preparation Status',
    completed: 'Completed Requirements',
    missing: 'Missing Requirements',
    conflicts: 'Cross-Document Consistency & Conflicts',
    actions: 'Recommended Next Actions',
    sources: 'Official Source References',
    none: 'None',
  },
  si: {
    title: 'CivicReady — නිල නොවන අයදුම්පත් සූදානම් කිරීමේ වාර්තාව',
    disclaimer: 'වැදගත්: මෙය නිල නොවන සූදානම් කිරීමේ සාරාංශයකි. මෙය රජයේ අනුමැතිය හෝ සුදුසුකම් සහතික නොකරයි. අවසන් තීරණය අදාළ රජයේ දෙපාර්තමේන්තුව සතුය.',
    service: 'සේවාව',
    date: 'නිකුත් කළ දිනය',
    score: 'සූදානම් ලකුණු',
    status: 'සූදානම් තත්ත්වය',
    completed: 'සපුරා ඇති අවශ්‍යතා',
    missing: 'අඩු අවශ්‍යතා',
    conflicts: 'ලේඛන ගැලපීම් සහ ගැටළු',
    actions: 'ඉදිරි ක්‍රියාමාර්ග',
    sources: 'නිල මූලාශ්‍ර',
    none: 'කිසිවක් නැත',
  },
  ta: {
    title: 'CivicReady — அதிகாரப்பூர்வமற்ற விண்ணப்ப தயாரிப்பு அறிக்கை',
    disclaimer: 'முக்கியம்: இது அதிகாரப்பூர்வமற்ற தயாரிப்புச் சுருக்கமாகும். இது அரசாங்க அனுமதியை உறுதிப்படுத்தாது. இறுதி முடிவு சம்பந்தப்பட்ட அரசாங்கத் துறையிடம் உள்ளது.',
    service: 'சேவை',
    date: 'உருவாக்கப்பட்ட தேதி',
    score: 'தயார்நிலை மதிப்பெண்',
    status: 'தயார்நிலை நிலை',
    completed: 'பூர்த்தி செய்யப்பட்ட தேவைகள்',
    missing: 'விடுபட்ட தேவைகள்',
    conflicts: 'ஆவண முரண்பாடுகள் மற்றும் ஒப்பீடு',
    actions: 'பரிந்துரைக்கப்பட்ட அடுத்த படிகள்',
    sources: 'அதிகாரப்பூர்வ ஆதாரங்கள்',
    none: 'ஏதுமில்லை',
  },
};

/**
 * Formats a privacy-safe Markdown preparation report in English, Sinhala, or Tamil.
 * Personal identifiers remain masked or excluded.
 */
export function formatReportMarkdown(report: ReadinessReport, language: SupportedLanguage = 'en'): string {
  const l = LABELS[language];
  const completed = report.validationResults.filter((r) => r.status === 'requirement_satisfied');
  const conflicts = report.consistencyIssues.filter(
    (c) => c.status === 'potential_mismatch' || c.status === 'manual_review_required'
  );

  const lines: string[] = [
    `# ${l.title}`,
    '',
    `> ${l.disclaimer}`,
    '',
    `- **${l.service}:** ${report.serviceName}`,
    `- **${l.date}:** ${report.generatedAt}`,
    `- **${l.score}:** ${report.overallScore}% (${report.mandatorySatisfied}/${report.mandatoryTotal})`,
    `- **${l.status}:** ${report.status}`,
    '',
    `## ${l.completed}`,
    ...(completed.length ? completed.map((r) => `- [x] ${r.requirementTitle}`) : [`- ${l.none}`]),
    '',
    `## ${l.missing}`,
    ...(report.missingRequirements.length
      ? report.missingRequirements.map((r) => `- [ ] ${r.requirementTitle} — ${r.notes}`)
      : [`- ${l.none}`]),
    '',
    `## ${l.conflicts}`,
    ...(conflicts.length
      ? conflicts.map((c) => `- **${c.fieldLabel}** (${c.status}): ${c.explanation} — *${c.recommendation}*`)
      : [`- ${l.none}`]),
    '',
    `## ${l.actions}`,
    ...report.actionPlan.map((a, idx) => `${idx + 1}. **${a.title}** (${a.priority}): ${a.description}`),
    '',
    `## ${l.sources}`,
    ...report.officialSources.map((s) => `- [${s.title}](${s.url}) (${s.department})`),
    '',
  ];

  return lines.join('\n');
}

/**
 * Builds a sanitized JSON export object that strips any raw extracted values.
 */
export function sanitizeReportForExport(report: ReadinessReport): ReadinessReport {
  return {
    ...report,
    consistencyIssues: report.consistencyIssues.map((issue) => ({
      ...issue,
      comparedDocuments: issue.comparedDocuments.map((doc) => ({
        ...doc,
        extractedValue: doc.extractedValue === 'Expired' ? 'Expired' : 'Masked',
      })),
    })),
  };
}
