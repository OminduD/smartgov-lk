import { MessageSquare, Trash2 } from 'lucide-react';
import type { ChatConversation } from '@/src/types';
import { useI18n } from '@/src/lib/i18n';
import { cn } from '@/src/lib/utils';
import { findService } from '@/src/data/services/registry';
import { serviceName } from '@/src/lib/services/display';

/** Past Civic AI chats on this device, newest first. */
export function RecentChats({ conversations, activeId, onOpen, onDelete, disabled }: {
  conversations: ChatConversation[];
  activeId?: string;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
  disabled?: boolean;
}) {
  const { t, language } = useI18n();
  const chats = conversations
    .filter((c) => c.messages.length > 0)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const when = (iso: string) => {
    const d = new Date(iso);
    const today = new Date().toDateString() === d.toDateString();
    return d.toLocaleString(language === 'en' ? 'en-GB' : language, today ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short' });
  };

  if (!chats.length) return <p className="px-2 py-3 text-sm text-ink-soft">{t('recent.empty')}</p>;
  return (
    <ul className="space-y-1">
      {chats.map((c) => (
        <li key={c.id} className="group relative">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onOpen(c.id)}
            aria-current={c.id === activeId ? 'true' : undefined}
            className={cn(
              'flex w-full items-start gap-2 rounded-xl px-2.5 py-2 pr-9 text-left text-sm cursor-pointer disabled:opacity-50',
              c.id === activeId ? 'bg-primary-tint text-primary' : 'hover:bg-surface-2',
            )}
          >
            <MessageSquare className="mt-0.5 size-4 shrink-0 opacity-70" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{c.title === 'New Citizen Inquiry' ? t('recent.untitled') : c.title}</span>
              <span className="block text-xs text-ink-soft">{(c.serviceId && findService(c.serviceId) ? serviceName(findService(c.serviceId)!.service, language) : t('chatType.general'))} · {when(c.updatedAt)}</span>
            </span>
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onDelete(c.id)}
            aria-label={t('recent.delete')}
            title={t('recent.delete')}
            className="absolute top-2 right-1.5 grid size-7 place-items-center rounded-full text-ink-soft opacity-0 hover:bg-wrong-tint hover:text-wrong focus-visible:opacity-100 group-hover:opacity-100 cursor-pointer"
          >
            <Trash2 className="size-3.5" aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
}
