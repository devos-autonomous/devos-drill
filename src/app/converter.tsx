'use client';

import { useState, type ChangeEvent } from 'react';
import { formatDistance, kmToMiles, milesToKm, parseDistance } from '@/lib/convert';

type Unit = 'km' | 'mi';

const UNITS: Record<Unit, { label: string; other: Unit; convert: (value: number) => number }> = {
  km: { label: 'Kilometres', other: 'mi', convert: kmToMiles },
  mi: { label: 'Miles', other: 'km', convert: milesToKm },
};

/**
 * Two linked fields with single-source state: only the field the visitor last edited holds raw
 * text (and can carry an error); the other field and the status text are derived on render.
 */
export function Converter() {
  const [source, setSource] = useState<Unit>('km');
  const [raw, setRaw] = useState('');

  const parsed = parseDistance(raw);
  const other = UNITS[source].other;
  const result = parsed.success ? UNITS[source].convert(parsed.data) : null;
  const error = !parsed.success && !parsed.empty ? parsed.error : null;
  const status =
    parsed.success && result !== null
      ? `${formatDistance(parsed.data)} ${source} = ${formatDistance(result)} ${other}`
      : '';

  function valueFor(unit: Unit): string {
    if (unit === source) return raw;
    return result === null ? '' : formatDistance(result);
  }

  function handleChange(unit: Unit) {
    return (event: ChangeEvent<HTMLInputElement>) => {
      setSource(unit);
      setRaw(event.target.value);
    };
  }

  return (
    <div className="converter">
      {(['km', 'mi'] as const).map((unit) => {
        const fieldError = unit === source ? error : null;
        const errorId = `${unit}-error`;
        return (
          <div className="field" key={unit}>
            <label htmlFor={unit}>{UNITS[unit].label}</label>
            <input
              id={unit}
              name={unit}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={valueFor(unit)}
              onChange={handleChange(unit)}
              aria-invalid={fieldError ? true : undefined}
              aria-describedby={fieldError ? errorId : undefined}
            />
            {fieldError ? (
              <p id={errorId} className="field-error">
                {fieldError}
              </p>
            ) : null}
          </div>
        );
      })}
      <p role="status" aria-live="polite" className="result">
        {status}
      </p>
    </div>
  );
}
