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
    >
      <div className="space-y-6 max-w-3xl">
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
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Preferred Language
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Applies to navigation, labels, and assistant responses.
                </p>
              </div>
              <LanguageSelector />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4 dark:border-slate-800">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Theme Preference
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Switch between light civic slate and dark mode.
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-lg border border-slate-200 p-1 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    theme === 'light'
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Light
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    theme === 'dark'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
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
                  <label htmlFor="settings-name" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Display Name
                  </label>
                  <Input
                    id="settings-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="settings-district" className="text-xs font-medium text-slate-700 dark:text-slate-300">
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
            <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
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
