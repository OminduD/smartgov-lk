import * as React from 'react';
import { Camera, FileText, Image as ImageIcon, Puzzle } from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Chip } from '@/src/components/ui/chip';
import { StatusPill } from '@/src/components/ui/status-pill';
import { ProgressRing } from '@/src/components/ui/progress-ring';
import { Sheet } from '@/src/components/ui/sheet';
import { Stepper } from '@/src/components/ui/stepper';
import { Tile } from '@/src/components/ui/tile';

/** Dev-only gallery of the design system (`/styleguide`). Uses the header theme toggle for dark mode. */
export default function StyleguidePage() {
  const [sheet, setSheet] = React.useState(false);
  const [chip, setChip] = React.useState('Passport');
  const [tile, setTile] = React.useState('photo');
  return (
    <div className="space-y-8">
      <h1 className="text-[32px] font-bold leading-tight">Styleguide</h1>

      <section className="space-y-3">
        <h2 className="text-2xl font-semibold">Colours</h2>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {['ink', 'paper', 'surface', 'primary', 'ok', 'warn', 'wrong', 'highlight'].map((c) => (
            <div key={c} className="rounded-xl bg-surface p-2 text-xs shadow-soft">
              <div className="h-10 rounded-lg ring-1 ring-line" style={{ background: `var(--color-${c})` }} />
              <p className="mt-1 font-medium">{c}</p>
            </div>
          ))}
        </div>
        <p className="text-sm">Type scale: <span className="text-[32px]">32</span> <span className="text-2xl">24</span> <span className="text-lg">18</span> <span className="text-base">16</span> <span className="text-sm">14</span> · <span className="font-hand text-lg">PERERA (example)</span> · <span lang="si">සිංහල</span> · <span lang="ta">தமிழ்</span></p>
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-semibold">Buttons</h2>
        <div className="flex flex-wrap gap-2">
          <Button>Let's correct them</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="soft">Soft</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="destructive">Delete</Button>
          <Button variant="link">Link</Button>
          <Button disabled>Disabled</Button>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-semibold">Chips & status</h2>
        <div className="flex flex-wrap gap-2">
          {['Passport', 'Birth certificate copy', 'NIC', 'Driving licence'].map((c) => (
            <Chip key={c} selected={chip === c} onClick={() => setChip(c)}>{c}</Chip>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusPill status="todo">To add</StatusPill>
          <StatusPill status="checking">Checking</StatusPill>
          <StatusPill status="ok">Looks right</StatusPill>
          <StatusPill status="wrong">2 problems</StatusPill>
          <StatusPill status="warn">Check this</StatusPill>
          <StatusPill status="optional">Optional</StatusPill>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-semibold">Progress</h2>
        <div className="flex flex-wrap items-center gap-4">
          <ProgressRing value={null} label="Ready" />
          <ProgressRing value={30} label="Ready" />
          <ProgressRing value={60} label="Ready" />
          <ProgressRing value={100} size={72} label="Ready" />
        </div>
        <Stepper steps={['Date of birth', 'Signature', 'Surname capitals']} current={1} />
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-semibold">Cards & tiles</h2>
        <Card>
          <CardHeader>
            <CardTitle>Passport helper</CardTitle>
            <CardDescription>First ordinary passport for adults applying in Sri Lanka.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="relative h-24 rounded-xl bg-surface-2">
              <div className="absolute top-4 left-6 h-10 w-40 rounded-md bg-highlight ring-2 ring-highlight-solid" />
              <span className="absolute top-6 left-9 font-hand text-lg">PERERA</span>
            </div>
          </CardContent>
        </Card>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Tile icon={<ImageIcon className="size-5" />} title="Photo" description="From your gallery" selected={tile === 'photo'} onClick={() => setTile('photo')} />
          <Tile icon={<FileText className="size-5" />} title="PDF" description="Up to 3 pages" selected={tile === 'pdf'} onClick={() => setTile('pdf')} />
          <Tile icon={<Camera className="size-5" />} title="Camera" description="Hold it steady" selected={tile === 'camera'} onClick={() => setTile('camera')} />
          <Tile icon={<Puzzle className="size-5" />} title="Extension" description="For online forms" disabled />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-semibold">Sheet</h2>
        <Button variant="outline" onClick={() => setSheet(true)}>Open sheet</Button>
        <Sheet open={sheet} onClose={() => setSheet(false)} title="Example sheet">
          <p className="text-sm text-ink-soft">Bottom sheet on mobile, side drawer on desktop. Press Escape to close.</p>
        </Sheet>
      </section>
    </div>
  );
}
