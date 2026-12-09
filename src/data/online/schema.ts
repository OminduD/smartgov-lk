import { z } from 'zod';

/**
 * An online government application: only facts we can point to (the portal's name and address, and the
 * official pages about it). What each screen asks is never written here. The live guide reads it from the
 * page the person has open, through the CivicReady extension, and Civic AI explains each field.
 */
const text = z.string().trim().min(1);

export const onlineGuideSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  /** Services whose helper links to this portal. */
  serviceIds: z.array(z.string()).min(1),
  title: text,
  portal: z.object({ name: text, url: z.string().url() }),
  sources: z.array(z.object({ title: text, url: z.string().url() })).min(1),
});

export type OnlineGuide = z.infer<typeof onlineGuideSchema>;
