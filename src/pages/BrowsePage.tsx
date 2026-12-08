import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { supportedServices } from '@/src/data/services/registry';
import { useI18n } from '@/src/lib/i18n';
import { formCodeOf, serviceName } from '@/src/lib/services/display';

/** All helpers in a simple grid, for discovery. */
export default function BrowsePage() {
  const { t, language } = useI18n();
  return (
    <div>
      <h1 className="text-2xl font-bold">{t('browse.title')}</h1>
      <p className="mt-1 text-ink-soft">{t('browse.subtitle')}</p>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {supportedServices.map((service) => (
          <li key={service.id}>
            <Link
              to={`/helper/${service.id}`}
              className="flex h-full items-start justify-between gap-3 rounded-(--radius-card) bg-surface p-4 shadow-soft transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="min-w-0">
                <span className="block font-semibold">{serviceName(service, language)}</span>
                <span className="mt-1 block text-sm text-ink-soft line-clamp-2">{service.shortDescription}</span>
                {formCodeOf(service) && <span className="mt-2 inline-block rounded-md bg-surface-2 px-2 py-0.5 text-xs font-semibold text-ink-soft">{formCodeOf(service)}</span>}
              </span>
              <ChevronRight className="mt-0.5 size-5 shrink-0 text-ink-soft" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
