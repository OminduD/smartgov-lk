import React, { useState } from 'react';
import { toast } from 'sonner';
import { WorkspaceShell } from '@/src/components/layout/AppShell';
import { LanguageSelector } from '@/src/components/shared/LanguageSelector';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Input } from '@/src/components/ui/primitives';
import { useAppState } from '@/src/features/store/AppStateContext';
import { useI18n } from '@/src/lib/i18n';

export default function SettingsPage() {
  const { t } = useI18n();
  const {
    user,
    theme,
    setTheme,
    updateUser,
    documents,
    reminderPreferences,
    updateReminderPreferences,
    clearAllDocuments,
    resetDemoData,
  } = useAppState();

  const [name, setName] = useState(user.name);
  const [district, setDistrict] = useState(user.district || 'Colombo');

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateUser({ name: name.trim() || 'Citizen User', district: district.trim() || 'Colombo' });
    toast.success('Profile preferences updated.');
  };

  return (
    <WorkspaceShell
      title={t('nav.settings')}
      breadcrumbs={[{ label: t('nav.dashboard'), to: '/dashboard' }, { label: t('nav.settings') }]}
      contentWidthClass="max-w-3xl mx-auto"
    >
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Language & Appearance</CardTitle>
            <CardDescription>
              Choose your preferred interface language and light or dark display mode.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                  Preferred Language
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Applies to navigation, labels, and assistant responses.
                </p>
              </div>
              <LanguageSelector />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <div>
                <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                  Theme Preference
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Choose an ivory or charcoal background.
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-lg bg-white/90 p-1 dark:bg-neutral-800">
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    theme === 'light'
                      ? 'bg-brand-700 text-white'
                      : 'text-neutral-600 dark:text-neutral-300'
                  }`}
                >
                  Light
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    theme === 'dark'
                      ? 'bg-brand-600 text-white'
                      : 'text-neutral-600 dark:text-neutral-300'
                  }`}
                >
                  Dark
                </button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Profile Settings</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="settings-name" className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                    Display Name
                  </label>
                  <Input
                    id="settings-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="settings-district" className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                    District
                  </label>
                  <Input
                    id="settings-district"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                  />
                </div>
              </div>
              <Button type="submit" size="sm">
                Save Profile
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>In-App Reminder Preferences</CardTitle>
            <CardDescription>
              Choose which preparation reminders appear on your Citizen Dashboard (in-app only).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            {([
              ['missingDocuments', 'Missing mandatory document alerts'],
              ['validationIssues', 'Validation and cross-document conflict alerts'],
              ['incompletePreparation', 'Incomplete preparation reminders'],
              ['deadlines', 'Personal preparation deadline reminders'],
              ['documentExpiry', 'Document validity / expiration warnings'],
            ] as const).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={reminderPreferences[key]}
                  onChange={(e) => updateReminderPreferences({ [key]: e.target.checked })}
                />
                <span>{label}</span>
              </label>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Privacy & Document Controls</CardTitle>
            <CardDescription>
              Clear temporary synthetic evidence and start a fresh guest session.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-3 pt-2">
              <Button
                variant="destructive"
                size="sm"
                disabled={documents.length === 0}
                onClick={() => {
                  clearAllDocuments();
                  toast.success('All uploaded documents deleted.');
                }}
              >
                Delete All Uploaded Documents ({documents.length})
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  resetDemoData();
                  toast.success('Guest session cleared.');
                }}
              >
                Reset Guest Session
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </WorkspaceShell>
  );
}
