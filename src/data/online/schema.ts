import { z } from 'zod';

/**
 * A step-by-step guide to an online government application (§ online guides): one entry per screen of the
 * official portal, one card per field. Labels are written exactly as the portal shows them, so the person can
 * match them; examples are fictional. Researched from official user guides and handbooks; `reviewed` stays
 * false until a person has walked through the live portal.
 */
export const onlineFieldKinds = ['text', 'textarea', 'select', 'radio', 'checkbox', 'date', 'number', 'email', 'tel', 'password', 'otp', 'file'] as const;
export const onlineFormats = ['nic', 'phone', 'email', 'date', 'postal', 'index'] as const;

const text = z.string().trim().min(1);

export const onlineFieldSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  /** Exactly as printed on the portal (English UI). */
  label: text,
  kind: z.enum(onlineFieldKinds),
  required: z.boolean().optional(),
  /** Choices as the portal lists them (select / radio). */
  options: z.array(text).optional(),
  whatToEnter: text,
  /** Fictional value shown in the practice screen. Never a real person's data. */
  example: z.string().optional(),
  rules: z.array(text).optional(),
  mistakes: z.array(text).optional(),
  /** Checked on the device in the practice screen (and by the extension on the real site). */
  format: z.enum(onlineFormats).optional(),
});

export const onlineStepSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  /** Short title for the stepper, e.g. "Personal details". */
  title: text,
  /** The heading the portal shows on this screen (or the tab / section name). */
  screen: text,
  intro: text,
  fields: z.array(onlineFieldSchema),
  /** What to press to move on, e.g. "Click Save & Next". */
  actions: z.array(text).optional(),
  tips: z.array(text).optional(),
});

export const onlineGuideSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  /** Services whose helper shows this guide. */
  serviceIds: z.array(z.string()).min(1),
  title: text,
  portal: z.object({ name: text, url: z.string().url() }),
  /** Date the sources were read (YYYY-MM-DD). */
  verifiedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sources: z.array(z.object({ title: text, url: z.string().url() })).min(1),
  /** Things to have ready before starting. */
  before: z.array(text),
  steps: z.array(onlineStepSchema).min(1),
  /** After submitting: print, sign, hand in, track. */
  after: z.array(text),
  reviewed: z.boolean(),
});

export type OnlineField = z.infer<typeof onlineFieldSchema>;
export type OnlineStep = z.infer<typeof onlineStepSchema>;
export type OnlineGuide = z.infer<typeof onlineGuideSchema>;
