import { onlineGuideSchema, type OnlineGuide } from './schema';

// Every researched online guide in this folder (src/data/online/<id>.json), validated on load.
const files = import.meta.glob('./*.json', { eager: true, import: 'default' }) as Record<string, unknown>;

export const onlineGuides: OnlineGuide[] = Object.entries(files)
  .flatMap(([path, data]) => {
    const parsed = onlineGuideSchema.safeParse(data);
    if (!parsed.success) console.warn(`Online guide ${path} is invalid`, parsed.error.issues.slice(0, 3));
    return parsed.success ? [parsed.data] : [];
  })
  .sort((a, b) => a.title.localeCompare(b.title));

export const onlineGuide = (id: string | undefined) => onlineGuides.find((g) => g.id === id);
export const onlineGuideFor = (serviceId: string | undefined) => onlineGuides.find((g) => serviceId && g.serviceIds.includes(serviceId));
