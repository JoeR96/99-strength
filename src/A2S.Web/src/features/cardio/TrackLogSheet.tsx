/**
 * Logs a session against a cardio track in two taps: the minutes are filled in from the prescription, and
 * tapping Easy, Solid or Brutal (RPE 4 / 7 / 9) saves. Everything else (level, floors, heart rate, a pain
 * flag) is optional and tucked under "More details".
 */

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NumberStepper } from '@/components/ui/number-stepper';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Sheet } from '@/components/ui/sheet';
import { CardioModality, EffortRating, IntensityUnit, PainFlag, intensityLabel, type CardioTrackDto, type LogTrackSessionRequest } from '@/types/cardioTracks';
import { optionalNumber } from './trackText';

export interface TrackLogSheetProps {
  track: CardioTrackDto;
  onClose: () => void;
  onSubmit: (track: CardioTrackDto, request: LogTrackSessionRequest) => void;
  saving?: boolean;
  /** Starts with the optional fields open (stories). */
  initiallyExpanded?: boolean;
}

const efforts = [
  { value: EffortRating.Easy, label: 'Easy', hint: 'could chat' },
  { value: EffortRating.Solid, label: 'Solid', hint: 'hard but steady' },
  { value: EffortRating.Brutal, label: 'Brutal', hint: 'all out' },
] as const;

const pains = [
  { value: String(PainFlag.None), label: 'No pain' },
  { value: String(PainFlag.Niggle), label: 'Niggle' },
  { value: String(PainFlag.Stop), label: 'Had to stop' },
];

function newClientKey(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
}

export function TrackLogSheet({ track, onClose, onSubmit, saving = false, initiallyExpanded = false }: TrackLogSheetProps) {
  const { prescription } = track;
  const prescribed = Math.max(1, Math.round(prescription.minutes));
  // With a warm-up/cool-down, minutes are the whole session and the work block is logged beside it.
  const segmented = !!(prescription.warmUp || prescription.coolDown);
  const unit = prescription.intensityUnit;

  const [expanded, setExpanded] = useState(initiallyExpanded);
  const [minutes, setMinutes] = useState(prescribed);
  const [workMinutes, setWorkMinutes] = useState('');
  const [cutShort, setCutShort] = useState(false);
  const [intensity, setIntensity] = useState('');
  const [floors, setFloors] = useState('');
  const [avgHr, setAvgHr] = useState('');
  const [zoneMinutes, setZoneMinutes] = useState('');
  const [rpe, setRpe] = useState('');
  const [pain, setPain] = useState<PainFlag>(PainFlag.None);
  const [painArea, setPainArea] = useState('');
  const [error, setError] = useState<string | null>(null);
  // One key per opened sheet, so a retried submit (offline, double tap) is recorded once.
  const [clientKey] = useState(newClientKey);

  const save = (effort: EffortRating) => {
    const rpeValue = optionalNumber(rpe);
    if (rpeValue !== null && (rpeValue < 1 || rpeValue > 10)) {
      setError('RPE is 1 to 10');
      return;
    }
    const zone = optionalNumber(zoneMinutes);
    if (zone !== null && (zone < 0 || zone > minutes)) {
      setError('Zone 4–5 minutes cannot be more than the session');
      return;
    }
    setError(null);
    const level = optionalNumber(intensity);
    const missed = Math.max(0, prescribed - minutes);
    onSubmit(track, {
      completedAsPrescribed: missed === 0 && !cutShort && pain !== PainFlag.Stop,
      clientKey,
      log: {
        durationSeconds: minutes * 60,
        avgHeartRate: optionalNumber(avgHr),
        rpe: rpeValue,
        distanceMeters: null,
        notes: null,
        highIntensityMinutes: zone === null ? null : Math.round(zone),
        effort,
        intensityUnit: level === null || unit === IntensityUnit.None ? null : unit,
        intensityValue: unit === IntensityUnit.None ? null : level,
        floors: optionalNumber(floors),
        workMinutes: segmented ? optionalNumber(workMinutes) ?? Math.max(0, prescription.workMinutes - missed) : null,
        pain,
        painArea: pain === PainFlag.None || painArea.trim() === '' ? null : painArea.trim(),
      },
    });
  };

  const field = (id: string, label: string, value: string, onChange: (v: string) => void, placeholder: string, mode: 'numeric' | 'decimal' = 'numeric') => (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} inputMode={mode} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="mt-1 h-12" />
    </div>
  );

  return (
    <Sheet title={`Log ${track.name}`} description={prescription.text ?? prescription.title} onClose={onClose} testId="log-track">
      <NumberStepper label="minutes" value={minutes} onChange={setMinutes} min={1} max={300} unit="min" className="py-2" />

      {expanded && (
        <div className="grid grid-cols-2 gap-3">
          {segmented && field('track-work-minutes', 'Hard minutes', workMinutes, setWorkMinutes, String(prescription.workMinutes), 'decimal')}
          {unit !== IntensityUnit.None && field('track-intensity', intensityLabel[unit], intensity, setIntensity, prescription.intensity?.toString() ?? '', 'decimal')}
          {track.modality === CardioModality.StairClimber && field('track-floors', 'Floors', floors, setFloors, '35')}
          {field('track-hr', 'Average heart rate', avgHr, setAvgHr, 'From your watch')}
          {field('track-zone', 'Zone 4–5 minutes', zoneMinutes, setZoneMinutes, 'From WHOOP')}
          {field('track-rpe', 'Exact RPE', rpe, setRpe, '1–10')}
          <SegmentedControl className="col-span-2" label="Pain" options={pains} value={String(pain)} onChange={(v) => setPain(Number(v) as PainFlag)} />
          {pain !== PainFlag.None && <div className="col-span-2">{field('track-pain-area', 'Where?', painArea, setPainArea, 'Left knee')}</div>}
          <label className="col-span-2 flex min-h-11 items-center gap-3">
            <input type="checkbox" className="size-5 accent-primary" checked={cutShort} onChange={(e) => setCutShort(e.target.checked)} />
            I didn't do it as planned
          </label>
        </div>
      )}
      <Button type="button" variant="ghost" className="h-11 w-full" aria-expanded={expanded} onClick={() => setExpanded((v) => !v)}>
        {expanded ? 'Fewer details' : 'More details'}
      </Button>

      {error && (
        <p className="px-1 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      <fieldset disabled={saving}>
        <legend className="mb-2 px-1 text-sm text-muted-foreground">{saving ? 'Saving…' : 'How did it feel? Tap to save.'}</legend>
        <div className="grid grid-cols-3 gap-2">
          {efforts.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => save(option.value)}
              className="flex min-h-20 flex-col items-center justify-center rounded-xl bg-foreground/[0.07] px-1 py-3 text-center transition-[background-color,scale] hover:bg-foreground/[0.12] active:scale-[0.97] disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="text-lg font-semibold">{option.label}</span>
              <span className="text-xs text-muted-foreground">{option.hint}</span>
            </button>
          ))}
        </div>
      </fieldset>
    </Sheet>
  );
}
