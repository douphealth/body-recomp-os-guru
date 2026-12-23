import { useEffect, useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import type { Sex } from '@/lib/safety';

export const CM_PER_IN = 2.54;
export const KG_PER_LB = 0.45359237;

const labelClass = 'text-xs text-muted-foreground uppercase tracking-wider';

/** Keeps the value in metric; shows it in the chosen unit. Changing the unit converts the number. */
export function NumberField({
  label,
  value,
  onChange,
  factor = 1,
  id,
  error,
}: {
  label: string;
  value: number;
  onChange: (metric: number) => void;
  factor?: number;
  id?: string;
  error?: string;
}) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const show = (v: number) => (Number.isFinite(v) ? String(Math.round((v / factor) * 10) / 10) : '');
  const [text, setText] = useState(() => show(value));
  // Only the unit rewrites the text; typing must not be reformatted.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setText(show(value)), [factor]);
  return (
    <div>
      <label htmlFor={fieldId} className={labelClass}>
        {label}
      </label>
      <Input
        id={fieldId}
        type="number"
        inputMode="decimal"
        step="any"
        value={text}
        aria-invalid={!!error}
        aria-describedby={error ? fieldId + '-error' : undefined}
        onChange={(e) => {
          setText(e.target.value);
          onChange(e.target.value.trim() === '' ? NaN : Number(e.target.value) * factor);
        }}
        className="mt-1.5 h-12 text-lg font-semibold bg-secondary/30 border-border/50"
      />
      {error && (
        <p id={fieldId + '-error'} className="text-sm text-red-300 mt-1">
          {error}
        </p>
      )}
    </div>
  );
}

export function UnitToggle({
  metric,
  onChange,
  labels = ['Metric (cm, kg)', 'US (in, lb)'],
}: {
  metric: boolean;
  onChange: (metric: boolean) => void;
  labels?: [string, string];
}) {
  return (
    <div className="flex gap-2" role="group" aria-label="Units">
      {[true, false].map((m) => (
        <Button
          key={String(m)}
          type="button"
          size="sm"
          aria-pressed={metric === m}
          variant={metric === m ? 'default' : 'outline'}
          onClick={() => onChange(m)}
          className={metric === m ? 'gradient-red border-0' : 'border-border/50'}
        >
          {m ? labels[0] : labels[1]}
        </Button>
      ))}
    </div>
  );
}

export function SexField({ value, onChange }: { value: Sex; onChange: (sex: Sex) => void }) {
  return (
    <div>
      <span className={labelClass}>Sex</span>
      <RadioGroup value={value} onValueChange={(v) => onChange(v as Sex)} aria-label="Sex used in the formula" className="flex gap-2 mt-1.5">
        {(['male', 'female'] as const).map((s) => (
          <label
            key={s}
            className={`flex-1 flex items-center justify-center h-12 rounded-lg border cursor-pointer transition-all text-sm font-medium focus-within:ring-2 focus-within:ring-primary ${value === s ? 'border-primary bg-primary/10 text-primary' : 'border-border/50 bg-secondary/30'}`}
          >
            <RadioGroupItem value={s} aria-label={s === 'male' ? 'Male' : 'Female'} className="sr-only" />
            {s === 'male' ? 'Male' : 'Female'}
          </label>
        ))}
      </RadioGroup>
    </div>
  );
}

const KEY = 'fitness-adult-check';

/** Asked once per browser session. Only the "yes" is kept, on this device; no health details. */
export function useAdultCheck() {
  const [ok, setOk] = useState(() => {
    try {
      return sessionStorage.getItem(KEY) === 'yes';
    } catch {
      return false;
    }
  });
  const change = (next: boolean) => {
    setOk(next);
    try {
      if (next) sessionStorage.setItem(KEY, 'yes');
      else sessionStorage.removeItem(KEY);
    } catch {
      /* storage is optional */
    }
  };
  return [ok, change] as const;
}

export const ADULT_CHECK_MESSAGE =
  'Please confirm the statement above first. If it is not true for you, these numbers could be wrong or harmful; a doctor, midwife or dietitian can help.';

export function AdultCheck({ checked, onChange }: { checked: boolean; onChange: (next: boolean) => void }) {
  return (
    <label className="flex gap-3 items-start text-sm leading-relaxed rounded-xl border border-border bg-secondary/30 p-4 cursor-pointer">
      <input type="checkbox" className="mt-0.5 h-6 w-6 shrink-0 accent-primary" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>I am 18 or over. I am not pregnant or breastfeeding, and I do not have, and have not had, an eating disorder.</span>
    </label>
  );
}

export function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-sm leading-relaxed rounded-xl border border-amber-400/50 bg-amber-400/10 p-4 text-foreground">
      {message}
    </p>
  );
}

export function SafetyNotes({ notes }: { notes: string[] }) {
  if (!notes.length) return null;
  return (
    <div role="note" className="rounded-xl border border-amber-400/50 bg-amber-400/10 p-4 space-y-2 text-sm leading-relaxed text-foreground">
      <p className="font-semibold">Please read this first</p>
      {notes.map((n) => (
        <p key={n}>{n}</p>
      ))}
    </div>
  );
}
