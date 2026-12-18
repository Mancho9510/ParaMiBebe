'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { normalizePersonName } from '@/lib/family-dedup';

export type CloudSelectBadgeTone = 'sky' | 'rose' | 'indigo' | 'emerald' | 'amber' | 'slate';

export interface CloudSelectOption {
  value: string;
  label: string;
  description?: string;
  badge?: string;
  badgeTone?: CloudSelectBadgeTone;
}

interface CloudSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: CloudSelectOption[];
  placeholder?: string;
  size?: 'md' | 'sm' | 'xs';
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyMessage?: string;
  className?: string;
  ariaLabel?: string;
  disabled?: boolean;
}

const BADGE_CLASSES: Record<CloudSelectBadgeTone, string> = {
  sky: 'bg-sky-50 border-sky-200 text-[#3d7fb4]',
  rose: 'bg-rose-50 border-rose-200 text-rose-700',
  indigo: 'bg-indigo-50 border-indigo-200 text-indigo-700',
  emerald: 'bg-emerald-50 border-emerald-200 text-emerald-700',
  amber: 'bg-amber-50 border-amber-200 text-amber-800',
  slate: 'bg-slate-100 border-slate-200 text-slate-700',
};

const SIZE_CLASSES: Record<'md' | 'sm' | 'xs', string> = {
  md: 'min-h-[48px] px-4 py-2.5 text-sm sm:text-base rounded-[16px]',
  sm: 'min-h-[42px] px-3.5 py-2 text-xs sm:text-sm rounded-[14px]',
  xs: 'min-h-[34px] px-3 py-1.5 text-xs rounded-full',
};

export const CloudSelect: React.FC<CloudSelectProps> = ({
  value,
  onChange,
  options,
  placeholder = 'Selecciona una opción…',
  size = 'md',
  searchable = false,
  searchPlaceholder = 'Buscar…',
  emptyMessage = 'Sin coincidencias',
  className = '',
  ariaLabel,
  disabled = false,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const listId = useId();

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value],
  );

  const filteredOptions = useMemo(() => {
    const q = normalizePersonName(query);
    if (!q) return options;
    return options.filter((opt) => {
      const haystack = normalizePersonName(
        `${opt.label} ${opt.description ?? ''} ${opt.badge ?? ''}`,
      );
      return haystack.includes(q);
    });
  }, [options, query]);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      const selectedIdx = filteredOptions.findIndex((o) => o.value === value);
      setHighlightedIndex(selectedIdx >= 0 ? selectedIdx : 0);
      if (searchable) {
        const frame = window.requestAnimationFrame(() => searchInputRef.current?.focus());
        return () => window.cancelAnimationFrame(frame);
      }
    } else {
      setQuery('');
    }
  }, [open, searchable, value, filteredOptions.length]);

  const handleSelect = (optionValue: string) => {
    onChange(optionValue);
    setOpen(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (disabled) return;
    if (!open) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        setOpen(true);
      }
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlightedIndex((prev) =>
        filteredOptions.length === 0 ? 0 : (prev + 1) % filteredOptions.length,
      );
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlightedIndex((prev) =>
        filteredOptions.length === 0
          ? 0
          : (prev - 1 + filteredOptions.length) % filteredOptions.length,
      );
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const target = filteredOptions[highlightedIndex];
      if (target) {
        handleSelect(target.value);
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={ariaLabel}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className={`cloud-select-trigger ${SIZE_CLASSES[size]}`}
      >
        <span className="flex items-center gap-2 min-w-0 flex-1">
          <span
            className={`truncate ${
              selectedOption ? 'text-[var(--ink-night)]' : 'text-[var(--input-placeholder)] font-medium'
            }`}
          >
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          {selectedOption?.badge && (
            <span
              className={`shrink-0 px-2 py-0.5 rounded-full border text-[10px] font-bold leading-none ${
                BADGE_CLASSES[selectedOption.badgeTone ?? 'sky']
              }`}
            >
              {selectedOption.badge}
            </span>
          )}
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-[var(--sky-primary)] transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          className="cloud-select-panel absolute left-0 top-full mt-1.5 z-50 w-full min-w-[210px] p-1.5"
          style={{ maxWidth: 'min(92vw, 420px)' }}
        >
          {searchable && (
            <div className="relative mb-1.5 px-0.5">
              <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setHighlightedIndex(0);
                }}
                onKeyDown={handleKeyDown}
                placeholder={searchPlaceholder}
                className="w-full min-h-[36px] pl-8 pr-8 py-1.5 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-xs font-semibold text-[var(--ink-night)] placeholder:text-[var(--input-placeholder)] focus:outline-none focus:border-[var(--sky-primary)]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-night)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          <ul
            id={listId}
            role="listbox"
            className="max-h-64 overflow-y-auto cloud-scroll space-y-0.5"
          >
            {filteredOptions.length === 0 ? (
              <li className="px-3 py-3 text-center text-xs font-medium text-[var(--ink-muted)]">
                {emptyMessage}
              </li>
            ) : (
              filteredOptions.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isHighlighted = idx === highlightedIndex;
                return (
                  <li key={opt.value} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      data-selected={isSelected}
                      data-highlighted={isHighlighted}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onClick={() => handleSelect(opt.value)}
                      className="cloud-select-option text-xs sm:text-sm"
                    >
                      <span className="min-w-0 flex-1 space-y-0.5">
                        <span className="flex items-center gap-2 min-w-0">
                          <span className="font-bold truncate">{opt.label}</span>
                          {opt.badge && (
                            <span
                              className={`shrink-0 px-1.5 py-0.5 rounded-full border text-[10px] font-bold leading-none ${
                                BADGE_CLASSES[opt.badgeTone ?? 'sky']
                              }`}
                            >
                              {opt.badge}
                            </span>
                          )}
                        </span>
                        {opt.description && (
                          <span className="block text-[11px] font-medium text-[var(--ink-muted)] truncate">
                            {opt.description}
                          </span>
                        )}
                      </span>
                      {isSelected && (
                        <Check className="w-4 h-4 shrink-0 text-[var(--sky-primary-deep)]" />
                      )}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
};
