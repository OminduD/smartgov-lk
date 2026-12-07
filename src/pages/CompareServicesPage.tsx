import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { PublicFooter, PublicHeader } from '@/src/components/layout/AppShell';
import { UnofficialNotice } from '@/src/components/shared/UnofficialNotice';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/src/components/ui/card';
import { supportedServices } from '@/src/data/services/registry';
import { useI18n } from '@/src/lib/i18n';
import { buildServiceComparison } from '@/src/lib/services/compare';

export default function CompareServicesPage() {
  const { language } = useI18n();
  const [selectedIds, setSelectedIds] = useState<string[]>(() => supportedServices.map((s) => s.id));

  const toggleService = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((item) => item !== id)
          : prev
        : [...prev, id]
    );
  };

  const selectedServices = supportedServices.filter((s) => selectedIds.includes(s.id));
  const rows = buildServiceComparison(selectedServices, language);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <PublicHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-10 sm:px-6">
        <Link
          to="/services"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Services
        </Link>

        <div className="space-y-2">
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Compare Citizen Services
          </h1>
          <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            Side-by-side comparison using verified guide records. Unavailable fee or timing details are shown as not specified rather than estimated.
          </p>
        </div>

        <UnofficialNotice />

        <div className="flex flex-wrap gap-2">
          {supportedServices.map((service) => {
            const active = selectedIds.includes(service.id);
            const label = language === 'si' ? service.nameSi : language === 'ta' ? service.nameTa : service.name;
            return (
              <Button
                key={service.id}
                size="sm"
                variant={active ? 'default' : 'outline'}
                onClick={() => toggleService(service.id)}
              >
                {label}
              </Button>
            );
          })}
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Comparison Matrix ({rows.length} services)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800">
                    <th className="py-3 pr-4 font-semibold text-slate-500 dark:text-slate-400">Attribute</th>
                    {rows.map((row) => (
                      <th key={row.serviceId} className="py-3 pr-4 font-semibold text-slate-900 dark:text-white">
                        <Link to={`/services/${row.serviceId}`} className="hover:underline text-blue-700 dark:text-blue-400">
                          {row.name}
                        </Link>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  <tr>
                    <td className="py-3 pr-4 font-medium">Department</td>
                    {rows.map((r) => <td key={r.serviceId} className="py-3 pr-4">{r.department}</td>)}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium">Purpose</td>
                    {rows.map((r) => <td key={r.serviceId} className="py-3 pr-4">{r.purpose}</td>)}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium">Required Documents</td>
                    {rows.map((r) => (
                      <td key={r.serviceId} className="py-3 pr-4 align-top">
                        <ul className="list-disc pl-4 space-y-1">
                          {r.requiredDocuments.map((doc) => <li key={doc}>{doc}</li>)}
                        </ul>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium">Eligibility Highlights</td>
                    {rows.map((r) => (
                      <td key={r.serviceId} className="py-3 pr-4 align-top">
                        <ul className="list-disc pl-4 space-y-1">
                          {r.eligibilityHighlights.map((el) => <li key={el}>{el}</li>)}
                        </ul>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium">Preparation Steps</td>
                    {rows.map((r) => <td key={r.serviceId} className="py-3 pr-4 tabular-nums">{r.stepCount} verified steps</td>)}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium">Fees Guidance</td>
                    {rows.map((r) => <td key={r.serviceId} className="py-3 pr-4">{r.feesNote}</td>)}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium">Processing Guidance</td>
                    {rows.map((r) => <td key={r.serviceId} className="py-3 pr-4">{r.processingTimeNote}</td>)}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium">Official Sources</td>
                    {rows.map((r) => (
                      <td key={r.serviceId} className="py-3 pr-4 align-top space-y-1">
                        {r.officialSources.map((src) => (
                          <a
                            key={src.url}
                            href={src.url}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center gap-1 text-xs text-blue-700 underline dark:text-blue-400"
                          >
                            <span>{src.title}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                          </a>
                        ))}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </main>

      <PublicFooter />
    </div>
  );
}
