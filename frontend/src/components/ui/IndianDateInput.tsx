import React, { useEffect, useRef, useState } from 'react';
import { Calendar } from 'lucide-react';

interface IndianDateInputProps {
  value: string;
  onChange: (isoDate: string) => void;
  required?: boolean;
  disabled?: boolean;
  title?: string;
  placeholder?: string;
  className?: string;
  min?: string;
  max?: string;
}

export function isoToIndianDate(iso?: string | null): string {
  if (!iso) return '';
  const m = String(iso).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return '';
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export function parseIndianDateInput(text: string): string | null {
  const m = text.trim().match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
  if (!m) return null;
  const dd = Number(m[1]);
  const mm = Number(m[2]);
  const yyyy = Number(m[3]);
  if (yyyy < 1900 || yyyy > 2100 || mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;
  const check = new Date(Date.UTC(yyyy, mm - 1, dd));
  if (
    check.getUTCFullYear() !== yyyy ||
    check.getUTCMonth() !== mm - 1 ||
    check.getUTCDate() !== dd
  ) {
    return null;
  }
  return `${String(yyyy).padStart(4, '0')}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
}

export function IndianDateInput({
  value,
  onChange,
  required = false,
  disabled = false,
  title,
  placeholder = 'DD/MM/YYYY',
  className = 'w-full rounded-xl border border-[#D3D1C7] bg-[#F1EFE8] px-4 py-3 text-base',
  min,
  max,
}: IndianDateInputProps) {
  const [text, setText] = useState<string>(() => isoToIndianDate(value));
  const textRef = useRef<HTMLInputElement>(null);
  const pickerRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setText(isoToIndianDate(value));
    textRef.current?.setCustomValidity('');
  }, [value]);

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    let formatted = raw.replace(/[^\d/-]/g, '');

    if (raw.length > text.length && !raw.includes('-') && /^\d+$/.test(raw.replace(/\//g, ''))) {
      const digits = raw.replace(/\D/g, '').slice(0, 8);
      if (digits.length > 4) {
        formatted = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
      } else if (digits.length > 2) {
        formatted = `${digits.slice(0, 2)}/${digits.slice(2)}`;
      } else {
        formatted = digits;
      }
    } else {
      formatted = formatted.slice(0, 10);
    }

    setText(formatted);

    if (formatted.trim() === '') {
      e.target.setCustomValidity('');
      onChange('');
      return;
    }

    const parsed = parseIndianDateInput(formatted);
    if (parsed) {
      if (min && parsed < min) {
        e.target.setCustomValidity(`Date must be on or after ${isoToIndianDate(min)}`);
        return;
      }
      if (max && parsed > max) {
        e.target.setCustomValidity(`Date must be on or before ${isoToIndianDate(max)}`);
        return;
      }
      e.target.setCustomValidity('');
      onChange(parsed);
    } else {
      e.target.setCustomValidity('Enter a valid Indian date (DD/MM/YYYY)');
    }
  };

  const openCalendar = () => {
    if (disabled || !pickerRef.current) return;
    try {
      if ('showPicker' in pickerRef.current && typeof pickerRef.current.showPicker === 'function') {
        pickerRef.current.showPicker();
        return;
      }
    } catch {
      // Fallback below
    }
    pickerRef.current.focus();
    pickerRef.current.click();
  };

  return (
    <div className="relative w-full">
      <input
        ref={textRef}
        type="text"
        inputMode="numeric"
        value={text}
        onChange={handleTextChange}
        required={required}
        disabled={disabled}
        title={title ? `${title} (DD/MM/YYYY)` : 'DD/MM/YYYY'}
        placeholder={placeholder}
        maxLength={10}
        className={`${className} pr-10`}
      />
      <button
        type="button"
        onClick={openCalendar}
        disabled={disabled}
        tabIndex={-1}
        aria-label="Open calendar"
        title="Pick date from calendar"
        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5F5E5A] hover:text-[#D85A30] p-1"
      >
        <Calendar size={16} />
      </button>
      <input
        ref={pickerRef}
        type="date"
        lang="en-IN"
        tabIndex={-1}
        aria-hidden="true"
        disabled={disabled}
        min={min}
        max={max}
        value={value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : ''}
        onChange={(e) => {
          textRef.current?.setCustomValidity('');
          onChange(e.target.value);
        }}
        className="sr-only pointer-events-none"
      />
    </div>
  );
}

export default IndianDateInput;
