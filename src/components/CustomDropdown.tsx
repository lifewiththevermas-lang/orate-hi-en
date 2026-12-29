import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface DropdownOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
}

interface CustomDropdownProps<T extends string = string> {
  label?: string;
  value: T;
  options: DropdownOption<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  className?: string;
}

export function CustomDropdown<T extends string = string>({
  label,
  value,
  options,
  onChange,
  placeholder = 'Select an option',
  className = '',
}: CustomDropdownProps<T>) {
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const toggleOpen = () => {
    if (!open && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const estimatedMenuHeight = Math.min(260, options.length * 52 + 12);
      setOpenUpward(spaceBelow < estimatedMenuHeight && rect.top > spaceBelow);
    }
    setOpen((prev) => !prev);
  };

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {label && (
        <span className="mb-1.5 block text-xs font-medium text-slate-400">
          {label}
        </span>
      )}
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={toggleOpen}
        className="flex min-h-[48px] w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#111827] px-3.5 py-2.5 text-left text-base text-slate-100 transition hover:border-teal-500/50 focus:border-teal-400 focus:outline-none"
      >
        <span className="truncate font-medium">
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
            open ? 'rotate-180 text-teal-400' : ''
          }`}
        />
      </button>

      {open && (
        <div
          id={listId}
          role="listbox"
          className={`absolute left-0 right-0 z-50 max-h-64 overflow-y-auto rounded-xl border border-white/15 bg-slate-900 p-1.5 shadow-2xl shadow-black/60 ${
            openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          }`}
        >
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`flex min-h-[48px] w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left transition ${
                  active
                    ? 'bg-teal-500/15 text-teal-200'
                    : 'text-slate-200 hover:bg-white/5'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{opt.label}</div>
                  {opt.description && (
                    <div className="truncate text-xs text-slate-400">
                      {opt.description}
                    </div>
                  )}
                </div>
                {active && <Check className="h-4 w-4 shrink-0 text-teal-400" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
