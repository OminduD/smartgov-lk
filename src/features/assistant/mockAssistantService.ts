import { MOCK_SERVICES } from '@/src/data/mock/services';
import { queryKnowledgeBaseSync } from '@/src/lib/rag/mockRagEngine';
import { sanitizeUserText } from '@/src/lib/security/masking';
import type {
  ChatMessage,
  GovernmentService,
  StructuredAssistantCard,
  SupportedLanguage,
} from '@/src/types';

function detectIntentService(text: string): GovernmentService | undefined {
  const lower = text.toLowerCase();
  if (
    lower.includes('renew') &&
    lower.includes('passport')
  ) {
    return MOCK_SERVICES.find((s) => s.id === 'passport-renewal');
  }
  if (
    lower.includes('passport') ||
    lower.includes('විදේශ ගමන්') ||
    lower.includes('கடவுச்சீட்டு')
  ) {
    return MOCK_SERVICES.find((s) => s.id === 'passport-new');
  }
  if (
    lower.includes('nic') ||
    lower.includes('identity card') ||
    lower.includes('lost my id') ||
    lower.includes('හැඳුනුම්පත') ||
    lower.includes('அடையாள அட்டை')
  ) {
    return MOCK_SERVICES.find((s) => s.id === 'nic-application');
  }
  if (
    lower.includes('driving') ||
    lower.includes('licence') ||
    lower.includes('license') ||
    lower.includes('රියදුරු') ||
    lower.includes('சாரதி')
  ) {
    return MOCK_SERVICES.find((s) => s.id === 'driving-licence');
  }
  if (
    lower.includes('birth') ||
    lower.includes('උප්පැන්න') ||
    lower.includes('பிறப்பு')
  ) {
    return MOCK_SERVICES.find((s) => s.id === 'birth-certificate');
  }
  if (
    lower.includes('marriage') ||
    lower.includes('විවාහ') ||
    lower.includes('திருமண')
  ) {
    return MOCK_SERVICES.find((s) => s.id === 'marriage-certificate');
  }
  if (
    lower.includes('police') ||
    lower.includes('clearance') ||
    lower.includes('පොලිස්') ||
    lower.includes('காவல்துறை')
  ) {
    return MOCK_SERVICES.find((s) => s.id === 'police-clearance');
  }
  if (lower.includes('grama') || lower.includes('residence')) {
    return MOCK_SERVICES.find((s) => s.id === 'grama-niladhari-residence');
  }
  return undefined;
}

export function generateAssistantResponse(params: {
  userInput: string;
  language: SupportedLanguage;
  activeServiceId?: string;
}): ChatMessage {
  const cleaned = sanitizeUserText(params.userInput);
  const lower = cleaned.toLowerCase();
  const detectedService =
    detectIntentService(cleaned) ??
    (params.activeServiceId
      ? MOCK_SERVICES.find((s) => s.id === params.activeServiceId)
      : undefined);

  const rag = queryKnowledgeBaseSync({
    query: cleaned,
    language: params.language,
    serviceId: detectedService?.id,
  });

  // Check if user wants readiness check specifically
  if (lower.includes('ready') || lower.includes('readiness') || lower.includes('check my documents')) {
    const targetService = detectedService ?? MOCK_SERVICES[0];
    const replyText =
      params.language === 'si'
        ? `ඔබේ ${targetService.nameSi} සඳහා ලේඛන සූදානම පරීක්ෂා කිරීමට, මඟපෙන්වන සූදානම් කිරීමේ පියවර වෙත යා හැක. මෙහිදී අපගේ ආදර්ශන විශ්ලේෂණය මඟින් අඩුපාඩු සහ නම් නොගැලපීම් හඳුනා ගනී.`
        : params.language === 'ta'
        ? `உங்கள் ${targetService.nameTa} ஆவண தயார்நிலையை சரிபார்க்க, வழிகாட்டப்பட்ட சரிபார்ப்பு செயல்முறையைத் தொடங்கலாம். மாதிரி பகுப்பாய்வு விடுபட்ட ஆவணங்கள் மற்றும் முரண்பாடுகளைக் கண்டறியும்.`
        : `You can verify your documents for ${targetService.name} using our guided 7-step Document Readiness Check. It extracts key fields, detects missing mandatory requirements, and flags any name or date variations before you visit the office.`;

    return {
      id: `msg-${Date.now()}`,
      role: 'assistant',
      content: replyText,
      timestamp: new Date().toISOString(),
      language: params.language,
      detectedServiceId: targetService.id,
      structuredCard: {
        type: 'readiness_summary',
        serviceId: targetService.id,
        title: `${targetService.name} — Document Readiness Check`,
        subtitle: 'Guided verification & cross-document check (Demonstration)',
        items: targetService.requirements.slice(0, 4).map((r) => ({
          label: r.title,
          detail: r.mandatory ? 'Mandatory' : 'Optional',
          mandatory: r.mandatory,
        })),
        primaryAction: {
          label: 'Open Guided Readiness Workflow',
          route: targetService.id === 'passport-new' ? '/applications/app-passport-demo' : `/services/${targetService.id}`,
        },
      },
      sources: rag.sources.length > 0 ? rag.sources : targetService.officialSources,
    };
  }

  // Specific Passport follow-up branch (adult / first-time / minor / renewal)
  if (
    detectedService?.id === 'passport-new' &&
    (lower.includes('first-time') || lower.includes('adult') || lower.includes('minor') || lower.includes('16'))
  ) {
    const isMinor = lower.includes('minor') || lower.includes('under 16');
    const checklistItems = detectedService.requirements
      .filter((r) => {
        if (!r.appliesWhen) return true;
        if (isMinor) return r.appliesWhen.applicantAgeGroup === 'minor';
        return r.appliesWhen.applicantAgeGroup === 'adult';
      })
      .map((r) => ({
        label: r.title,
        detail: r.description,
        mandatory: r.mandatory,
      }));

    const content = isMinor
      ? 'For a **minor (under 16)** first-time passport application, both parents’ consent and identification copies are required alongside the **Birth Certificate** and **Form K35A**.\n\n- Complete **Form K35A** with parent/guardian details\n- Bring the **original Birth Certificate** and parental consent documents\n- Use the personalized checklist below to track every item'
      : 'For an **adult (16+)** first-time ordinary passport application, prepare your documents ahead of time so your visit goes smoothly:\n\n- **Form K35A** completed accurately\n- **Original Birth Certificate** and valid **NIC**\n- **Authorized studio photo slip** and residence confirmation\n\n> Check the tailored demonstration checklist below to verify your readiness.';

    return {
      id: `msg-${Date.now()}`,
      role: 'assistant',
      content,
      timestamp: new Date().toISOString(),
      language: params.language,
      detectedServiceId: 'passport-new',
      structuredCard: {
        type: 'checklist',
        serviceId: 'passport-new',
        title: isMinor
          ? 'Personalized Checklist: Minor First-Time Passport'
          : 'Personalized Checklist: Adult First-Time Passport',
        subtitle: 'Demonstration guidance — confirm final requirements on immigration.gov.lk',
        items: checklistItems,
        primaryAction: {
          label: 'Start Document Readiness Check',
          route: '/applications/app-passport-demo',
        },
      },
      sources: detectedService.officialSources,
    };
  }

  // General service identified
  if (detectedService) {
    const isPassport = detectedService.id === 'passport-new';
    const serviceDisplayName =
      params.language === 'si'
        ? detectedService.nameSi
        : params.language === 'ta'
        ? detectedService.nameTa
        : detectedService.name;

    const clarificationCard: StructuredAssistantCard = isPassport
      ? {
          type: 'clarification',
          serviceId: detectedService.id,
          title: `${serviceDisplayName} — Clarify Your Situation`,
          subtitle: 'Select your scenario to generate a personalized document checklist.',
          followUpOptions: [
            {
              label: 'First-time Adult (16+)',
              prompt: 'This is a first-time passport application for an adult aged 16 or older.',
            },
            {
              label: 'Minor (Under 16)',
              prompt: 'This passport application is for a minor under 16 years.',
            },
            {
              label: 'Passport Renewal',
              prompt: 'I need to renew an existing passport.',
            },
          ],
          primaryAction: {
            label: 'Start Document Readiness Check',
            route: '/applications/app-passport-demo',
          },
        }
      : {
          type: 'checklist',
          serviceId: detectedService.id,
          title: `${serviceDisplayName} — Required Documents`,
          subtitle: `${detectedService.department} (Demonstration Reference)`,
          items: detectedService.requirements.map((r) => ({
            label: r.title,
            detail: r.description,
            mandatory: r.mandatory,
          })),
          primaryAction: {
            label: 'View Service & Start Check',
            route: `/services/${detectedService.id}`,
          },
        };

    const replyPrefix =
      params.language === 'si'
        ? `ඔබ විමසූ සේවාව **${serviceDisplayName}** (${detectedService.department}) ලෙස හඳුනාගන්නා ලදී.\n\n${detectedService.shortDescription}`
        : params.language === 'ta'
        ? `நீங்கள் கேட்ட சேவை **${serviceDisplayName}** (${detectedService.department}) என அடையாளம் காணப்பட்டது.\n\n${detectedService.shortDescription}`
        : `I found guidance for **${serviceDisplayName}** under the ${detectedService.department}.\n\n${detectedService.shortDescription}\n\n${
            isPassport
              ? '- Let me know whether this is a **first-time application** or **renewal**, and whether the applicant is an **adult** or **minor**.\n- You can also pick one of the quick options below to continue.'
              : '- Review the required documents below or open the **guided readiness check** to verify your paperwork.'
          }`;

    return {
      id: `msg-${Date.now()}`,
      role: 'assistant',
      content: replyPrefix,
      timestamp: new Date().toISOString(),
      language: params.language,
      detectedServiceId: detectedService.id,
      structuredCard: clarificationCard,
      sources: rag.sources.length > 0 ? rag.sources : detectedService.officialSources,
    };
  }

  // Fallback when query doesn't match a known service
  return {
    id: `msg-${Date.now()}`,
    role: 'assistant',
    content:
      params.language === 'si'
        ? 'කරුණාකර ඔබට අවශ්‍ය රජයේ සේවාව සඳහන් කරන්න — උදාහරණයක් ලෙස විදේශ ගමන් බලපත්‍රය, ජාතික හැඳුනුම්පත (NIC), උප්පැන්න සහතිකය, රියදුරු බලපත්‍රය හෝ පොලිස් නිෂ්කාශන සහතිකය.'
        : params.language === 'ta'
        ? 'உங்களுக்குத் தேவையான அரசாங்க சேவையைக் குறிப்பிடவும் — எடுத்துக்காட்டாக கடவுச்சீட்டு, தேசிய அடையாள அட்டை (NIC), பிறப்புச் சான்றிதழ், சாரதி அனுமதிப்பத்திரம் அல்லது காவல்துறை அனுமதிச் சான்றிதழ்.'
        : 'I could not match a specific government service yet. Could you tell me which service you are preparing for—such as a Passport, National Identity Card (NIC), Birth Certificate, Driving Licence, or Police Clearance Certificate?',
    timestamp: new Date().toISOString(),
    language: params.language,
    structuredCard: {
      type: 'service_overview',
      title: 'Common Citizen Services',
      subtitle: 'Pick a topic to see required documents and guidance.',
      followUpOptions: [
        { label: 'Get a Passport', prompt: 'I need to get a passport. How do I do that?' },
        { label: 'Lost NIC Replacement', prompt: 'What should I do if I lose my National Identity Card?' },
        { label: 'Renew Driving Licence', prompt: 'What documents are required to renew my driving licence?' },
        { label: 'Birth Certificate Copy', prompt: 'How can I obtain a birth certificate?' },
      ],
    },
  };
}
