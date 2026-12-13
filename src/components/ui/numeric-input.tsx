'use client';

import * as React from 'react';
import { Input } from '@/components/ui/input';

export interface NumericInputProps
  extends Omit<React.ComponentProps<'input'>, 'type' | 'value' | 'onChange'> {
  value: number;
  onValueChange: (value: number) => void;
  min?: number;
  max?: number;
  integer?: boolean;
}

/**
 * Input numérico controlado que permite borrar el contenido por completo
 * mientras se edita, sin forzar un "0" inmediato en cada tecla.
 */
export function NumericInput({
  value,
  onValueChange,
  min,
  max,
  integer = false,
  onFocus,
  onBlur,
  ...props
}: NumericInputProps) {
  const [focused, setFocused] = React.useState(false);
  const [text, setText] = React.useState(() => String(value));

  const clamp = (n: number) => {
    let result = integer ? Math.trunc(n) : n;
    if (typeof min === 'number') result = Math.max(min, result);
    if (typeof max === 'number') result = Math.min(max, result);
    return result;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setText(raw);

    if (raw.trim() === '' || raw === '-' || raw === '.' || raw === ',') {
      onValueChange(clamp(0));
      return;
    }

    const parsed = Number(raw.replace(',', '.'));
    if (Number.isFinite(parsed)) {
      onValueChange(clamp(parsed));
    }
  };

  return (
    <Input
      type='number'
      min={min}
      max={max}
      value={focused ? text : String(value)}
      onChange={handleChange}
      onFocus={(e) => {
        setFocused(true);
        setText(String(value));
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        setText(String(value));
        onBlur?.(e);
      }}
      {...props}
    />
  );
}
