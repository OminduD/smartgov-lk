import { Briefcase, Camera, FileSignature, FileText, Gem, IdCard, Mail, Receipt, ScrollText } from 'lucide-react';
import type { ServiceRequirement } from '@/src/types';

/** A recognisable icon per document kind (the label always accompanies it). */
export function RequirementIcon({ requirement, className = 'size-5' }: { requirement: ServiceRequirement; className?: string }) {
  const text = `${requirement.documentType} ${requirement.title}`.toLowerCase();
  const Icon = requirement.formId || /\bform\b|application/.test(text) ? FileSignature
    : /photo|studio|icao/.test(text) ? Camera
    : /identity card|\bnic\b|passport|licen[cs]e/.test(text) ? IdCard
    : /marriage/.test(text) ? Gem
    : /profession|employment|salary|income/.test(text) ? Briefcase
    : /receipt|payment|fee/.test(text) ? Receipt
    : /envelope|letter/.test(text) ? Mail
    : /certificate|record|report/.test(text) ? ScrollText
    : FileText;
  return <Icon className={className} aria-hidden />;
}
