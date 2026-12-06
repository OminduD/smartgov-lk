import { Globe } from 'lucide-react';
import { useI18n } from '@/src/lib/i18n';
import { cn } from '@/src/lib/utils';
import type { SupportedLanguage } from '@/src/types';

export function LanguageSelector({ className }: { className?: string }) {
  const { language, setLanguage, t } = useI18n();

  return (
    <div className={cn('relative inline-flex items-center', className)}>
      <Globe
        className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-500 dark:text-slate-400"
        aria-hidden="true"
      />
      <select
        aria-label={t('common.language')}
        value={language}
        onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
        className="h-9 rounded-lg border border-slate-300 bg-white pl-8 pr-7 text-xs font-medium text-slate-800 transition-colors hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-blue-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
      >
        <option value="en">English</option>
        <option value="si">සිංහල</option>
        <option value="ta">தமிழ்</option>
      </select>
    </div>
  );
}
